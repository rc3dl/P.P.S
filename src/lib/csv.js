export function csvCell(value) {
  let raw = value == null ? "" : String(value);
  // Spreadsheet programs can evaluate cells beginning with formula operators.
  if (/^[\\s\\u0000-\\u001f]*[=+\\-@]/u.test(raw)) {
    raw = "'" + raw;
  }
  return '"' + raw.replace(/"/g, '""') + '"';
}
