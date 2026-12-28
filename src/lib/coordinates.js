const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/** Reads a point stored as "(lng,lat)" text, a { x, y } object or a [lng, lat] array. Null if there is none. */
export function parsePoint(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const [lng, lat] = value.replace(/[()]/g, '').split(',').map(Number);
    return [lng, lat];
  }
  if (Array.isArray(value)) return value;
  return value.x === undefined || value.y === undefined ? null : [value.x, value.y];
}

/** Straight-line distance (haversine). Null when either point is missing. */
export function getDistanceKm(from, to) {
  const start = parsePoint(from);
  const end = parsePoint(to);
  if (!start || !end) return null;

  const [lng1, lat1] = start.map(toRadians);
  const [lng2, lat2] = end.map(toRadians);
  const a =
    Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Google Maps link, or null when there is no point. */
export function getMapsUrl(value) {
  const point = parsePoint(value);
  if (!point) return null;
  const [lng, lat] = point;
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
