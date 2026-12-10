const fs = require('fs');
const path = require('path');

/** Parse CSV text (quotes, escaped quotes, CRLF supported) into row objects keyed by header. */
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ''));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

/** Read a CSV relative to the project root, e.g. readCsv('data/login-credentials.csv'). */
function readCsv(relPath) {
  return parseCsv(fs.readFileSync(path.resolve(__dirname, '..', relPath), 'utf8'));
}

/** Replace {{TOKEN}} placeholders in every value of a row. Unknown tokens are left untouched. */
function resolveTokens(row, vars) {
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, v.replace(/\{\{(\w+)\}\}/g, (m, n) => vars[n] ?? m)])
  );
}

function groupBy(rows, key) {
  return rows.reduce((acc, r) => ((acc[r[key]] ||= []).push(r), acc), {});
}

module.exports = { parseCsv, readCsv, resolveTokens, groupBy };
