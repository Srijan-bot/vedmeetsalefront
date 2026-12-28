/**
 * The stock register: for each size the count at the start of a period, what came and went, and the count at the end.
 * Worked out backwards from the present count, so the end of a period that lasts until today always equals the shelf.
 */

/** Movement types by the column they are counted in. Moves between storerooms cancel out and are not shown. */
const COLUMN_OF = {
  purchase: 'arrived',
  opening_stock: 'arrived',
  import: 'arrived',
  sale: 'sold',
  return: 'returned',
  damaged: 'lost',
  expired: 'lost',
  audit: 'corrected',
  adjustment: 'corrected',
};

export const COLUMNS = [
  { key: 'opening', label: 'At the start' },
  { key: 'arrived', label: 'Arrived', isChange: true },
  { key: 'sold', label: 'Sold', isChange: true },
  { key: 'returned', label: 'Returned', isChange: true },
  { key: 'lost', label: 'Damaged or expired', isChange: true },
  { key: 'corrected', label: 'Corrected', isChange: true },
  { key: 'closing', label: 'At the end' },
];

const CHANGES = COLUMNS.filter(({ isChange }) => isChange).map(({ key }) => key);

/** `movements` are all movements since the start of the period until now. `to` is not included in the period. */
export function getRegister(items, movements, to) {
  const rows = new Map(items.map((item) => [item.id, { item, later: 0, ...Object.fromEntries(CHANGES.map((key) => [key, 0])) }]));
  for (const { variant_id: id, quantity_change: change, transaction_type: type, created_at: created } of movements) {
    const row = rows.get(id);
    if (!row) continue;
    if (new Date(created) >= to) row.later += change;
    else if (COLUMN_OF[type]) row[COLUMN_OF[type]] += change;
  }

  return [...rows.values()]
    .map(({ later, ...row }) => {
      const closing = row.item.stock - later;
      const opening = closing - CHANGES.reduce((sum, key) => sum + row[key], 0);
      return { ...row, opening, closing, value: Math.max(0, closing) * (row.item.variant.cost_price || 0) };
    })
    .filter((row) => COLUMNS.some(({ key }) => row[key] !== 0));
}

export const getRegisterTotals = (rows) =>
  Object.fromEntries([...COLUMNS.map(({ key }) => key), 'value'].map((key) => [key, rows.reduce((sum, row) => sum + row[key], 0)]));

export const REGISTER_HEADERS = ['Product', 'Brand', 'SKU', ...COLUMNS.map(({ label }) => label), 'Cost of one', 'Value at the end'];

export const toRegisterCsv = (rows) =>
  rows.map(({ item, value, ...row }) => [
    item.name,
    item.variant.products?.brand?.trim(),
    item.variant.sku,
    ...COLUMNS.map(({ key }) => row[key]),
    item.variant.cost_price || '',
    value || '',
  ]);
