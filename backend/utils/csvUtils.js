/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes formula injection
 * when opened in Excel/Sheets.
 */
function escapeCSVCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCSV(headers, rows) {
  const headerLine = headers.map(escapeCSVCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCSVCell).join(','));
  // Add UTF-8 BOM so Excel opens INR symbol / UTF-8 cleanly
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

module.exports = {
  escapeCSVCell,
  buildCSV,
};
