/** Values with commas, quotes or line breaks are quoted, so that columns stay aligned. */
function toCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Saves rows as "<name>_YYYY-MM-DD.csv". */
export function downloadCsv(name, headers, rows) {
  const text = [headers, ...rows].map((row) => row.map(toCell).join(',')).join('\n');
  // The byte order mark makes Excel read ₹ and accented letters correctly.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
