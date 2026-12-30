import { makeId, makeNumberedId } from '@/lib/id';
import { toPaise } from '@/lib/orders';
import { supabase } from '@/lib/supabase';
import { requireUser } from './auth';
import { getProfilesById } from './profiles';
import { readAll, unwrap, unwrapOr } from './query';

/**
 * Stock lives in several tables:
 *   product_variants.stock_quantity  the count the shop shows
 *   warehouse_stock                  the count in each storeroom
 *   inventory_transactions           every movement
 *   product_batches                  what was bought, its cost and expiry
 *   inventory_ledger                 the costed history behind the purchase reports
 *   accounting_ledger                purchase values for accounting
 *
 * A database trigger applies each inserted movement to warehouse_stock, then sets the shop's
 * count to the total of the storerooms. So a movement is the ONLY thing to write:
 *   - never write stock_quantity directly
 *   - never write warehouse_batch_stock: a second trigger counts that table too, and stock
 *     received by writing both was added twice
 *
 * The older website lowers stock_quantity without a movement. The next movement would undo that,
 * so every change below first writes an adjustment that brings the storeroom in line with the shop.
 */

const DUPLICATE_KEY = '23505';
const SALE = 'sale';
const RETURN = 'return';
const DAMAGED = 'damaged';
const PURCHASE = 'purchase';
/** How the reason of every purchase begins, so that a mistake can be undone. */
const BATCH = 'Batch';
const ALIGN_NOTE = 'Matched to the count shown in the shop';

/** The last moment of a day picked in a date field, for an inclusive end date. */
function endOfDay(date) {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end.toISOString();
}

/** The first moment of a day picked in a date field, in local time. */
const startOfDay = (date) => new Date(`${date}T00:00:00`).toISOString();

// Batches
/** What was received for one size, earliest expiry first. */
export async function getBatches(variantId) {
  const result = await supabase
    .from('product_batches')
    .select('*')
    .eq('variant_id', variantId)
    .eq('is_active', true)
    .order('expiry_date');
  return unwrap(result);
}

/** Every batch ever received. How much of each is left comes from allocateBatches in lib/inventory. */
export async function getAllBatches() {
  return unwrap(await supabase.from('product_batches').select('*').eq('is_active', true).order('expiry_date'));
}

// Reports
/** Costed movements, newest first. Dates are inclusive. */
export async function getInventoryLedger({ variantId, warehouseId, limit = 100, startDate, endDate } = {}) {
  let query = supabase
    .from('inventory_ledger')
    .select(
      `*,
      warehouses (name),
      product_variants (name, sku, price, cost_price, gst_rate),
      product_batches (batch_number, expiry_date)`,
    )
    .order('transaction_date', { ascending: false })
    .limit(limit);

  if (variantId) query = query.eq('variant_id', variantId);
  if (warehouseId) query = query.eq('warehouse_id', warehouseId);
  if (startDate) query = query.gte('transaction_date', startOfDay(startDate));
  if (endDate) query = query.lte('transaction_date', endOfDay(endDate));
  return unwrapOr([], 'ledger', await query);
}

// Movements
const MOVEMENTS_SHOWN = 200;

/** Latest stock movements, each with the staff member who made it as `performer`. Dates are inclusive. */
export async function getStockMovements({ types, startDate, endDate, variantId, limit = MOVEMENTS_SHOWN } = {}) {
  let query = supabase
    .from('inventory_transactions')
    .select('*, product_variants (id, name, sku, products (name, image)), warehouses (name)')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (types?.length) query = query.in('transaction_type', types);
  if (variantId) query = query.eq('variant_id', variantId);
  if (startDate) query = query.gte('created_at', startOfDay(startDate));
  if (endDate) query = query.lte('created_at', endOfDay(endDate));

  const movements = unwrap(await query);
  const performers = await getProfilesById(movements.map((movement) => movement.performed_by));
  return movements.map((movement) => ({ ...movement, performer: performers[movement.performed_by] ?? null }));
}

/** Every movement from this moment until now, oldest first, with only what the stock register needs. */
export const getMovementsSince = (from) =>
  readAll(() =>
    supabase
      .from('inventory_transactions')
      .select('variant_id, quantity_change, transaction_type, created_at')
      .gte('created_at', from.toISOString())
      .order('created_at')
      .order('id'),
  );

/**
 * The present counts of these sizes: `shown` in the shop, and `held` per storeroom.
 * `main` is the storeroom used when none is chosen.
 */
async function getLevels(variantIds) {
  const [variants, held, warehouses] = (
    await Promise.all([
      supabase.from('product_variants').select('id, stock_quantity').in('id', variantIds),
      supabase.from('warehouse_stock').select('variant_id, warehouse_id, quantity'),
      supabase.from('warehouses').select('id').eq('is_active', true).order('created_at'),
    ])
  ).map(unwrap);

  const main = warehouses[0]?.id ?? held[0]?.warehouse_id;
  if (!main) throw new Error('No storeroom was found to keep stock in.');

  return {
    /** Without access to warehouse_stock the database returns no rows at all, not an error. */
    isReadable: held.length > 0,
    levels: new Map(
      variants.map((variant) => [
        variant.id,
        {
          variantId: variant.id,
          main,
          shown: variant.stock_quantity ?? 0,
          held: new Map(held.filter((row) => row.variant_id === variant.id).map((row) => [row.warehouse_id, row.quantity])),
        },
      ]),
    ),
  };
}

const getHeldTotal = ({ held }) => [...held.values()].reduce((sum, quantity) => sum + quantity, 0);

/**
 * The rows for one change. Units added go to one storeroom; units removed are taken from
 * wherever there are some. Updates `level`, so several changes can follow each other.
 */
function buildChange(level, units, details, warehouseId = level.main) {
  const parts = [];
  let left = units;
  if (units < 0) {
    const places = [warehouseId, ...[...level.held.keys()].filter((id) => id !== warehouseId)];
    for (const place of places) {
      const taken = Math.min(Math.max(0, level.held.get(place) ?? 0), -left);
      if (taken > 0) parts.push([place, -taken]);
      left += taken;
    }
  }
  if (left !== 0) parts.push([warehouseId, left]);

  return parts.map(([place, change]) => {
    level.held.set(place, (level.held.get(place) ?? 0) + change);
    return {
      variant_id: level.variantId,
      warehouse_id: place,
      quantity_change: change,
      transaction_type: details.type,
      reason: details.reason,
      reference_id: details.referenceId ?? null,
      performed_by: details.userId,
    };
  });
}

/** Rows that make the storerooms add up to what the shop shows. Usually none. */
const buildAlignment = (level, userId) =>
  buildChange(level, level.shown - getHeldTotal(level), { type: 'adjustment', reason: ALIGN_NOTE, userId });

/** One request, so either every row is saved or none. */
async function saveMovements(rows) {
  if (rows.length) unwrap(await supabase.from('inventory_transactions').insert(rows));
}

async function getLevel(variantId) {
  const { levels } = await getLevels([variantId]);
  const level = levels.get(variantId);
  if (!level) throw new Error('This product size no longer exists.');
  return level;
}

/** Sets a size to the number of units counted on the shelf. With `warehouseId`, the number counted in that storeroom. */
export async function setStockCount({ variantId, counted, type = 'audit', reason, warehouseId }) {
  const [user, level] = await Promise.all([requireUser(), getLevel(variantId)]);
  const rows = buildAlignment(level, user.id);
  const present = warehouseId ? (level.held.get(warehouseId) ?? 0) : getHeldTotal(level);
  if (warehouseId && counted < present) {
    // Only from the storeroom that was counted, never from another one.
    rows.push(...buildChange({ ...level, held: new Map([[warehouseId, present]]) }, counted - present, { type, reason, userId: user.id }, warehouseId));
  } else {
    rows.push(...buildChange(level, counted - present, { type, reason, userId: user.id }, warehouseId));
  }
  await saveMovements(rows);
}

/** Takes units that can no longer be sold off the count, such as an expired batch. */
export async function removeUnits({ variantId, units, type, reason, referenceId }) {
  const [user, level] = await Promise.all([requireUser(), getLevel(variantId)]);
  const alignment = buildAlignment(level, user.id);
  const removed = Math.min(units, Math.max(0, getHeldTotal(level)));
  await saveMovements([...alignment, ...buildChange(level, -removed, { type, reason, referenceId, userId: user.id })]);
}

/** Moves units between two storerooms. */
export async function transferStock({ variantId, fromId, toId, units, reason }) {
  const [user, level] = await Promise.all([requireUser(), getLevel(variantId)]);
  const alignment = buildAlignment(level, user.id);
  const available = level.held.get(fromId) ?? 0;
  if (units > available) throw new Error(`Only ${Math.max(0, available)} units are in that storeroom.`);

  const row = { variant_id: variantId, reason, reference_id: null, performed_by: user.id };
  await saveMovements([
    ...alignment,
    { ...row, warehouse_id: fromId, quantity_change: -units, transaction_type: 'transfer_out' },
    { ...row, warehouse_id: toId, quantity_change: units, transaction_type: 'transfer_in' },
  ]);
}

// Receiving stock
/** Creates the batch, or adds to it when this batch number was received before. Returns it with an undo. */
async function saveBatch({ variantId, batchNumber, expiryDate, costPrice, units }) {
  const before = unwrap(
    await supabase.from('product_batches').select('*').eq('variant_id', variantId).eq('batch_number', batchNumber).maybeSingle(),
  );
  const row = {
    variant_id: variantId,
    batch_number: batchNumber,
    expiry_date: expiryDate || before?.expiry_date || null,
    cost_price: costPrice ?? before?.cost_price ?? 0,
    initial_quantity: (before?.initial_quantity ?? 0) + units,
    current_quantity: (before?.current_quantity ?? 0) + units,
    is_active: true,
  };

  if (before) {
    unwrap(await supabase.from('product_batches').update(row).eq('id', before.id));
    const { expiry_date, cost_price, initial_quantity, current_quantity, is_active } = before;
    return {
      id: before.id,
      undo: () =>
        supabase
          .from('product_batches')
          .update({ expiry_date, cost_price, initial_quantity, current_quantity, is_active })
          .eq('id', before.id),
    };
  }
  const { id } = unwrap(await supabase.from('product_batches').insert(row).select('id').single());
  return { id, undo: () => supabase.from('product_batches').delete().eq('id', id) };
}

/** Logs a failure of something the stock count does not depend on. */
async function tryTo(label, request) {
  const { error } = await request;
  if (error) console.error(`Could not save ${label}:`, error);
}

const getUnique = (lines) => [...new Set(lines.map(({ variantId }) => variantId))];

/** What one unit cost on average, or null when nobody said. */
function getAverageCost(lines) {
  const priced = lines.filter(({ costPrice }) => costPrice != null);
  const units = priced.reduce((sum, line) => sum + line.units, 0);
  return units !== 0 ? toPaise(priced.reduce((sum, line) => sum + line.units * line.costPrice, 0) / units) : null;
}

/** Lines of the same batch as one, because a batch is stored once. */
function mergeBatches(lines) {
  const merged = new Map();
  for (const line of lines) {
    const key = `${line.variantId} ${line.batchNumber}`;
    const known = merged.get(key);
    merged.set(
      key,
      known
        ? { ...known, units: known.units + line.units, costPrice: getAverageCost([known, line]), expiryDate: known.expiryDate || line.expiryDate }
        : line,
    );
  }
  return [...merged.values()];
}

const isMoved = async (referenceId) =>
  unwrap(await supabase.from('inventory_transactions').select('id').eq('reference_id', String(referenceId)).limit(1)).length > 0;

/**
 * The value of goods that came or went back (`units` below zero), for the purchase reports and the accounts of the
 * older website. The stock count does not depend on it, so a failure is only logged.
 */
async function recordValues({ lines, warehouseId, reason, userId }) {
  const { levels } = await getLevels(getUnique(lines));
  const now = new Date().toISOString();
  const rows = lines.map((line) => {
    const level = levels.get(line.variantId);
    return { ...line, level, place: warehouseId ?? level.main, value: toPaise(line.units * (line.costPrice ?? 0)) };
  });
  await Promise.all([
    tryTo(
      'the purchase report entries',
      supabase.from('inventory_ledger').insert(
        rows.map(({ variantId, batchId, units, costPrice, level, place, value }) => ({
          transaction_date: now,
          warehouse_id: place,
          variant_id: variantId,
          batch_id: batchId,
          transaction_type: 'PURCHASE',
          quantity_change: units,
          running_balance: level.held.get(place) ?? 0,
          unit_cost: costPrice ?? 0,
          total_value: value,
          reason,
          performed_by: userId,
        })),
      ),
    ),
    tryTo(
      'the accounting entries',
      supabase.from('accounting_ledger').insert(
        rows.map(({ batchId, batchNumber, units, value }) => ({
          transaction_date: now,
          ledger_type: 'PURCHASE',
          account_name: 'Inventory Asset',
          debit_amount: Math.max(0, value),
          credit_amount: Math.max(0, -value),
          reference_id: batchId,
          reference_type: 'inward_batch',
          description: `${reason}: ${units} units of batch ${batchNumber}`,
        })),
      ),
    ),
  ]);
}

/**
 * Adds goods that arrived from a supplier. The count changes only if every batch was saved too.
 * A line is { variantId, units, costPrice, batchNumber, expiryDate, hsn }, see toStockLines in lib/purchase.js.
 * `source` says where they came from, such as "Zandu, bill 55", and is shown in the stock history.
 * With `referenceId`, the id of the bill, a second call for the same bill changes nothing.
 */
export async function receiveStock({ lines: given, warehouseId, source, referenceId }) {
  const lines = mergeBatches(given);
  const variantIds = getUnique(lines);
  const [user, { levels }, isRepeated] = await Promise.all([requireUser(), getLevels(variantIds), referenceId ? isMoved(referenceId) : false]);
  if (isRepeated) return;
  if (levels.size < variantIds.length) throw new Error('One of these products no longer exists.');

  const results = await Promise.allSettled(lines.map(saveBatch));
  const batches = results.map(({ value }) => value);
  const failed = results.find(({ status }) => status === 'rejected');
  try {
    if (failed) throw failed.reason;
    await saveMovements([
      ...[...levels.values()].flatMap((level) => buildAlignment(level, user.id)),
      ...lines.flatMap(({ variantId, units, batchNumber }, index) =>
        buildChange(
          levels.get(variantId),
          units,
          {
            type: PURCHASE,
            reason: [`${BATCH} ${batchNumber}`, source].filter(Boolean).join(' from '),
            referenceId: referenceId ?? batches[index].id,
            userId: user.id,
          },
          warehouseId,
        ),
      ),
    ]);
  } catch (error) {
    // Sometimes only the answer gets lost, and the rows are there.
    const isSaved = !failed && Boolean(referenceId) && (await isMoved(referenceId).catch(() => false));
    if (!isSaved) {
      await Promise.all(batches.filter(Boolean).map((batch) => tryTo('the batch as it was before', batch.undo())));
      throw error;
    }
  }

  await Promise.all([
    ...variantIds.map((id) => {
      const own = lines.filter(({ variantId }) => variantId === id);
      const cost = getAverageCost(own);
      const hsn = own.find((line) => line.hsn)?.hsn;
      if (cost == null && !hsn) return null;
      const changes = { ...(cost != null && { cost_price: cost }), ...(hsn && { hsn_code: hsn }) };
      return tryTo('the cost price', supabase.from('product_variants').update(changes).eq('id', id));
    }),
    recordValues({
      lines: lines.map((line, index) => ({ ...line, batchId: batches[index].id })),
      warehouseId,
      reason: ['Stock arrived', source].filter(Boolean).join(' from '),
      userId: user.id,
    }).catch((error) => console.error('Could not record the value of the goods:', error)),
  ]);
}

/** Changes how many units of a batch were received. A batch without any is no longer listed. */
async function changeBatch({ variantId, batchNumber, units }) {
  const batch = unwrap(
    await supabase.from('product_batches').select('id, initial_quantity, current_quantity').eq('variant_id', variantId).eq('batch_number', batchNumber).maybeSingle(),
  );
  if (!batch) return null;
  const initial = Math.max(0, (batch.initial_quantity ?? 0) + units);
  const current = Math.max(0, (batch.current_quantity ?? 0) + units);
  unwrap(await supabase.from('product_batches').update({ initial_quantity: initial, current_quantity: current, is_active: initial > 0 }).eq('id', batch.id));
  return batch.id;
}

/** After the count changed: the batches and the values. The count is right already, so a failure is only logged. */
async function recordChange({ lines: given, reason, userId }) {
  try {
    const lines = mergeBatches(given);
    const ids = await Promise.all(lines.map(changeBatch));
    await recordValues({ lines: lines.map((line, index) => ({ ...line, batchId: ids[index] })), reason, userId });
  } catch (error) {
    console.error('Could not record the change of a batch:', error);
  }
}

const withOppositeUnits = (lines) => lines.map((line) => ({ ...line, units: -line.units }));

/** Takes goods that go back to the supplier out of stock. `referenceId` is the id of the return: a second call changes nothing. */
export async function sendBackStock({ lines, supplier, referenceId }) {
  const [user, { isReadable, levels }, isRepeated] = await Promise.all([requireUser(), getLevels(getUnique(lines)), isMoved(referenceId)]);
  if (isRepeated) return;
  if (!isReadable) throw new Error('The stock records could not be read with this account.');

  const rows = [...levels.values()].flatMap((level) => buildAlignment(level, user.id));
  for (const { variantId, units, name, batchNumber } of lines) {
    const level = levels.get(variantId);
    const present = level ? Math.max(0, getHeldTotal(level)) : 0;
    if (units > present) throw new Error(`Only ${present} of ${name} are counted in stock. Count it on the Stock page first.`);
    rows.push(...buildChange(level, -units, { type: PURCHASE, reason: `${BATCH} ${batchNumber} sent back to ${supplier}`, referenceId, userId: user.id }));
  }
  await saveMovements(rows);
  await recordChange({ lines: withOppositeUnits(lines), reason: `Sent back to ${supplier}`, userId: user.id });
}

/**
 * Undoes receiveStock, or with `isSentBack` sendBackStock, for a bill or return written down by mistake.
 * Safe to repeat. `lines` are the ones that call was given.
 */
export async function undoPurchaseStock({ referenceId, lines, isSentBack = false }) {
  const user = await requireUser();
  const isChanged = await undoMovements({ referenceId, marker: BATCH, reason: 'corrected: it was written down by mistake' });
  if (isChanged) await recordChange({ lines: isSentBack ? lines : withOppositeUnits(lines), reason: 'Correction of a mistake', userId: user.id });
}

// Orders
/**
 * What an order did to the stock, as Maps of variant id to units: `taken` and not put back, and `damaged` when it came
 * back. `count` is the number of movements behind it.
 */
async function readOrderMovements(orderId) {
  const rows = unwrap(
    await supabase
      .from('inventory_transactions')
      .select('variant_id, quantity_change, transaction_type')
      .eq('reference_id', String(orderId))
      .in('transaction_type', [SALE, RETURN, DAMAGED]),
  );
  const taken = new Map();
  const damaged = new Map();
  for (const { variant_id: id, quantity_change: change, transaction_type: type } of rows) {
    const units = type === DAMAGED ? damaged : taken;
    units.set(id, (units.get(id) ?? 0) - change);
  }
  return { taken, damaged, count: rows.length };
}

/**
 * Saves the next movements of an order. When somebody else changed its stock since `before` was read, such as two
 * people saving the same sale, the database refuses these rows and `again` works out what is still left to do.
 */
async function saveOrderMovements(orderId, before, rows, again) {
  if (!rows.length) return;
  const { error } = await supabase
    .from('inventory_transactions')
    .insert(rows.map((row, index) => ({ ...row, id: index ? makeId() : makeNumberedId(orderId, before.count) })));
  if (!error) return;
  if (error.code !== DUPLICATE_KEY || (await readOrderMovements(orderId)).count === before.count) throw error;
  await again();
}

/** Units of each size that an order has taken and not put back: Map of variant id to units. */
export const getTakenByOrder = async (orderId) => (await readOrderMovements(orderId)).taken;

/** Units of each size in an order's lines: Map of variant id to units. Lines without a size cannot be counted. */
export function getWantedUnits(lines) {
  const wanted = new Map();
  for (const { variant_id: id, quantity } of lines) if (id) wanted.set(id, (wanted.get(id) ?? 0) + quantity);
  return wanted;
}

/**
 * Takes an order's units out of stock. Safe to repeat: only what was not taken yet is taken.
 * When more was sold than was counted, the count was wrong, so it is raised first and ends at zero.
 */
export async function takeOrderStock(orderId, orderNumber, lines) {
  const [user, before] = await Promise.all([requireUser(), readOrderMovements(orderId)]);
  const missing = [...getWantedUnits(lines)]
    .map(([id, units]) => [id, units - (before.taken.get(id) ?? 0)])
    .filter(([, units]) => units > 0);
  if (!missing.length) return;

  const { isReadable, levels } = await getLevels(missing.map(([id]) => id));
  if (!isReadable) throw new Error('The stock records could not be read with this account.');

  const details = { reason: `Order #${orderNumber}`, referenceId: String(orderId), userId: user.id };
  const rows = missing.flatMap(([id, units]) => {
    const level = levels.get(id);
    if (!level) return [];
    const alignment = buildAlignment(level, user.id);
    const shortfall = units - getHeldTotal(level);
    return [
      ...alignment,
      ...(shortfall > 0
        ? buildChange(level, shortfall, { ...details, type: 'adjustment', reason: `Sold more than was counted, order #${orderNumber}` })
        : []),
      ...buildChange(level, -units, { ...details, type: SALE }),
    ];
  });
  await saveOrderMovements(orderId, before, rows, () => takeOrderStock(orderId, orderNumber, lines));
}

/**
 * Puts back what an order took and the customer does not keep. Safe to repeat. An order that never took any
 * stock here changes nothing. `kept` and `damaged` are Maps of variant id to units: everything the customer
 * keeps, and everything that came back broken so far. Damaged goods count as returned but do not go on sale again.
 */
export async function returnOrderStock(orderId, { reason, kept = new Map(), damaged = new Map() }) {
  const [user, before] = await Promise.all([requireUser(), readOrderMovements(orderId)]);
  const back = [...before.taken].map(([id, units]) => [id, units - (kept.get(id) ?? 0)]).filter(([, units]) => units > 0);
  if (!back.length) return;

  const { isReadable, levels } = await getLevels(back.map(([id]) => id));
  if (!isReadable) throw new Error('The stock records could not be read with this account.');

  const details = { referenceId: String(orderId), userId: user.id };
  const rows = back.flatMap(([id, units]) => {
    const level = levels.get(id);
    if (!level) return [];
    const broken = Math.min(units, Math.max(0, (damaged.get(id) ?? 0) - (before.damaged.get(id) ?? 0)));
    return [
      ...buildAlignment(level, user.id),
      ...buildChange(level, units, { ...details, type: RETURN, reason }),
      ...(broken > 0 ? buildChange(level, -broken, { ...details, type: DAMAGED, reason: `${reason} damaged` }) : []),
    ];
  });
  await saveOrderMovements(orderId, before, rows, () => returnOrderStock(orderId, { reason, kept, damaged }));
}

/**
 * The opposite of earlier movements, for something written down by mistake. They are found by what they belong
 * to and how their reason begins. The new ones begin alike, so doing this twice changes nothing more.
 * Returns whether there was something to undo.
 */
export async function undoMovements({ referenceId, marker, reason }) {
  const [user, result] = await Promise.all([
    requireUser(),
    supabase
      .from('inventory_transactions')
      .select('variant_id, warehouse_id, quantity_change, transaction_type')
      .eq('reference_id', String(referenceId))
      .like('reason', `${marker}%`),
  ]);
  const sums = new Map();
  for (const { variant_id: variantId, warehouse_id: warehouseId, quantity_change: change, transaction_type: type } of unwrap(result)) {
    const key = `${variantId} ${warehouseId} ${type}`;
    sums.set(key, { variantId, warehouseId, type, change: (sums.get(key)?.change ?? 0) + change });
  }
  const open = [...sums.values()].filter(({ change }) => change !== 0);
  if (!open.length) return false;

  const { isReadable, levels } = await getLevels(open.map(({ variantId }) => variantId));
  if (!isReadable) throw new Error('The stock records could not be read with this account.');
  await saveMovements([
    ...[...levels.values()].flatMap((level) => buildAlignment(level, user.id)),
    ...open.map(({ variantId, warehouseId, type, change }) => ({
      variant_id: variantId,
      warehouse_id: warehouseId,
      quantity_change: -change,
      transaction_type: type,
      reason: `${marker} ${reason}`,
      reference_id: String(referenceId),
      performed_by: user.id,
    })),
  ]);
  return true;
}
