const SMALL = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const UNITS = [[10000000, 'crore'], [100000, 'lakh'], [1000, 'thousand'], [100, 'hundred']];

function toWords(number) {
  if (number < 20) return SMALL[number];
  if (number < 100) return [TENS[Math.floor(number / 10)], SMALL[number % 10]].filter(Boolean).join(' ');
  const [size, name] = UNITS.find(([value]) => number >= value);
  return [toWords(Math.floor(number / size)), name, toWords(number % size)].filter(Boolean).join(' ');
}

/** "Rupees one lakh two thousand and fifty paise only", as written on Indian bills. */
export function amountInWords(amount) {
  const total = Math.round((Number(amount) || 0) * 100);
  const rupees = Math.floor(total / 100);
  const paise = total % 100;
  return `Rupees ${toWords(rupees) || 'zero'}${paise ? ` and ${toWords(paise)} paise` : ''} only`;
}
