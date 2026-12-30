/**
 * A new uuid, made before saving so that sending the same thing twice cannot store it twice.
 * randomUUID is missing when the site is opened over plain http, such as from a phone on the office network.
 */
export function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
}

/**
 * The id of the first, second, third… row that belongs to something, made from that thing's own id. Two people who save
 * the same row at the same moment get the same id, so the database refuses the second one.
 */
export const makeNumberedId = (id, number) => `${String(id).slice(0, 24)}${String(number).padStart(12, '0')}`;
