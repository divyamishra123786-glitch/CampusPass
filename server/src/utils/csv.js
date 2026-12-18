const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Sanitize and escape a single CSV cell.
 * Protects against CSV formula injection by prefixing cells starting with =, +, -, @ (or tab/CR)
 * with a leading apostrophe, then applies RFC 4180 quoting.
 */
function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Convert a 2D array of rows into a CSV string with CRLF line endings.
 */
function toCsv(rows) {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n') + '\r\n';
}

module.exports = {
  escapeCsvCell,
  toCsv,
};
