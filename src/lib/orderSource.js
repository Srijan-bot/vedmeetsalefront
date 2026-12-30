/**
 * Where an order came from. It is kept with the order as `source`, in the shipping_address column next to the
 * details for a business bill. The original website never reads that column.
 */
export const ORDER_SOURCES = [
  { value: 'website', label: 'Website' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'phone', label: 'Phone' },
  { value: 'shop', label: 'In person' },
];

/** One of ORDER_SOURCES, or null for older orders that nobody marked. */
export function getOrderSource({ shipping_address: saved }) {
  const known = ORDER_SOURCES.find(({ value }) => value === saved?.source);
  if (known) return known;
  // The checkout of the original website is the only one that repeats the address here.
  return saved?.address ? ORDER_SOURCES[0] : null;
}
