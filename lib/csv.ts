/**
 * Rows → CSV string with RFC 4180 escaping. A field is quoted when it contains a
 * comma, double-quote, or newline; embedded quotes are doubled. Prevents a stray
 * comma in a description from shifting every downstream column.
 */

function escapeField(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function toCsv(headers: string[], rows: (unknown[])[]): string {
  const lines = [headers.map(escapeField).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeField).join(","));
  }
  // CRLF line endings per RFC 4180; Excel and Sheets both handle it.
  return lines.join("\r\n");
}
