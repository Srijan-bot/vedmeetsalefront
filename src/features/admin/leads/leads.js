/** What can come of a call request. `value` is what the database keeps in leads.status. */
export const OUTCOMES = [
  { value: 'Scheduled', label: 'Call back later' },
  { value: 'Success', label: 'Bought' },
  { value: 'Loss', label: 'Not interested' },
];

const isFinished = ({ status }) => status === 'Success' || status === 'Loss';

/** Nobody has called yet, or they asked to be called again. */
export const isWaiting = (lead) => !isFinished(lead);

export const FILTERS = [
  { value: 'waiting', label: 'To call', test: isWaiting, isWork: true, empty: 'Nobody is waiting for a call' },
  { value: 'bought', label: 'Bought', test: ({ status }) => status === 'Success', empty: 'No sales from calls yet' },
  { value: 'lost', label: 'Not interested', test: ({ status }) => status === 'Loss', empty: 'Nobody here' },
];

export function matchesSearch({ name, phone }, search) {
  const text = search.trim().toLowerCase();
  const digits = text.replace(/\D/g, '');
  return !text || name?.toLowerCase().includes(text) || (digits.length >= 3 && phone?.replace(/\D/g, '').includes(digits));
}
