/**
 * Estimates what an order costs to ship: item sizes -> box -> weight -> rate slab.
 * An order line here is { quantity, product, variant }; the variant's own weight
 * and dimensions win over the product's.
 */

/** Used for lines with no recorded size, so that they still get an estimate. */
const DEFAULT_ITEM = { length: 10, width: 10, height: 5, weight: 100 };
const SAFETY_MARGIN_CM = 2;
const CUSTOM_BOX_WEIGHT_G = 500;
const VOLUMETRIC_DIVISOR = 5000;

/** Upper limit in km of each column of the rate table. Anything further is z5. */
const ZONES = [
  { key: 'local', maxKm: 50 },
  { key: 'z1', maxKm: 200 },
  { key: 'z2', maxKm: 500 },
  { key: 'z3', maxKm: 1000 },
  { key: 'z4', maxKm: 2000 },
];
const FURTHEST_ZONE = 'z5';

const NUMBER = '(\\d+(?:\\.\\d+)?)';
const DIMENSIONS = new RegExp([NUMBER, NUMBER, NUMBER].join('\\s*x\\s*'), 'i');

/** "10 x 20 x 5 cm" -> numbers in cm. Zeros when the text has no three numbers. */
export function parseDimensions(text) {
  const [length, width, height] = (text?.match(DIMENSIONS) ?? []).slice(1).map(Number);
  return length === undefined ? { length: 0, width: 0, height: 0 } : { length, width, height };
}

/** "500 g", "1.5 kg" or "20 mg" -> grams. A bare number is grams. */
export function parseWeight(text) {
  if (!text) return 0;
  const lower = String(text).toLowerCase();
  const value = parseFloat(lower);
  if (Number.isNaN(value)) return 0;
  if (lower.includes('kg')) return value * 1000;
  if (lower.includes('mg')) return value / 1000;
  return value;
}

export const getLineWeight = ({ variant, product }) => parseWeight(variant?.weight || product?.weight);

export const getLineDimensions = ({ variant, product }) => parseDimensions(variant?.dimensions || product?.dimensions);

/** Space needed when every item is stacked on top of the others, plus a safety margin. */
function getRequiredSpace(lines) {
  const space = { length: 0, width: 0, height: 0, weight: 0 };
  for (const line of lines) {
    const { length, width, height } = getLineDimensions(line);
    space.length = Math.max(space.length, length || DEFAULT_ITEM.length);
    space.width = Math.max(space.width, width || DEFAULT_ITEM.width);
    space.height += (height || DEFAULT_ITEM.height) * line.quantity;
    space.weight += (getLineWeight(line) || DEFAULT_ITEM.weight) * line.quantity;
  }
  return {
    length: space.length + SAFETY_MARGIN_CM,
    width: space.width + SAFETY_MARGIN_CM,
    height: space.height + SAFETY_MARGIN_CM,
    weight: space.weight,
  };
}

const getBoxVolume = (box) => box.length_cm * box.width_cm * box.height_cm;

/** The smallest box that fits, or a made-to-measure one when none does. */
function chooseBox(space, boxes) {
  const [smallest] = boxes
    .filter((box) => box.length_cm >= space.length && box.width_cm >= space.width && box.height_cm >= space.height)
    .sort((a, b) => getBoxVolume(a) - getBoxVolume(b));
  return (
    smallest ?? {
      name: 'Custom Box (Auto-sized)',
      length_cm: space.length,
      width_cm: space.width,
      height_cm: space.height,
      weight_g: CUSTOM_BOX_WEIGHT_G,
    }
  );
}

const getZone = (distanceKm) => ZONES.find((zone) => distanceKm <= zone.maxKm)?.key ?? FURTHEST_ZONE;

/** "51-250 g" -> 250. Text without a number has no limit. */
function getSlabLimit({ weight_limit: limit, slab }) {
  if (limit !== undefined) return limit;
  const numbers = slab?.match(/\d+/g);
  return numbers ? Math.max(...numbers.map(Number)) : Infinity;
}

const isExtraRate = ({ is_extra: isExtra, slab }) => Boolean(isExtra || slab?.toLowerCase().includes('extra'));

/** Price of the first slab that covers the weight; above the last slab, every extra kg is added. */
function getRate(weight, zone, rates) {
  const slabs = rates
    .filter((rate) => !isExtraRate(rate))
    .map((rate) => ({ ...rate, limit: getSlabLimit(rate) }))
    .filter((rate) => rate.limit > 0)
    .sort((a, b) => a.limit - b.limit);
  if (!slabs.length) return { baseCost: 0, extraCost: 0, appliedSlab: '' };

  const priceOf = (rate) => parseFloat(rate?.[zone] || 0);
  const match = slabs.find((rate) => weight <= rate.limit);
  if (match) return { baseCost: priceOf(match), extraCost: 0, appliedSlab: match.slab };

  const heaviest = slabs[slabs.length - 1];
  const extraKg = Math.ceil((weight - heaviest.limit) / 1000);
  return {
    baseCost: priceOf(heaviest),
    extraCost: extraKg * priceOf(rates.find(isExtraRate)),
    appliedSlab: `${heaviest.slab} + Extra`,
  };
}

/** The courier bills the actual weight; the volumetric weight is for information only. */
export function calculateShippingCost(lines, rates, boxes, distanceKm) {
  const space = getRequiredSpace(lines);
  const box = chooseBox(space, boxes);
  // Values edited in Inventory settings are stored as text.
  const weight = space.weight + (Number(box.weight_g) || 0);
  const zone = getZone(distanceKm);
  const { baseCost, extraCost, appliedSlab } = getRate(weight, zone, rates);

  return {
    box,
    weight,
    volumetricWeight: (getBoxVolume(box) / VOLUMETRIC_DIVISOR) * 1000,
    distanceKm,
    zone,
    appliedSlab,
    baseCost,
    extraCost,
    totalCost: baseCost + extraCost,
  };
}
