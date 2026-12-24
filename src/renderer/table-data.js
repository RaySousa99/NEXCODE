// NEXCODE — ler CSV/TSV e JSON como tabela (prévia em tabela com ordenar e filtrar)
(() => {
/* separador mais provável olhando as primeiras linhas (o Excel brasileiro usa ;) */
function detectDelim(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  let best = ',', bestScore = -1;
  for (const d of [',', ';', '\t', '|']) {
    const counts = lines.map((l) => splitLine(l, d).length);
    if (!counts.length || counts[0] < 2) continue;
    const same = counts.filter((c) => c === counts[0]).length;
    const score = same * 10 + counts[0];
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}
function splitLine(line, d) { return parseCSV(line, d).rows[0] || []; }
/* CSV de verdade: aspas, aspas duplas escapadas ("") e quebras de linha dentro de aspas */
function parseCSV(text, delim) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const d = delim || detectDelim(src);
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
      continue;
    }
    if (c === '"' && cell === '') { q = true; continue; }
    if (c === d) { row.push(cell); cell = ''; continue; }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      continue;
    }
    cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.length > 1 || row[0] !== '') rows.push(row); }
  return { delim: d, rows };
}
function fromCSV(text, delim) {
  const { rows, delim: d } = parseCSV(text, delim);
  if (!rows.length) return { headers: [], rows: [], delim: d };
  const width = Math.max(...rows.slice(0, 200).map((r) => r.length));
  const first = rows[0];
  // a primeira linha é cabeçalho quando não parece dado (sem números) ou quando as outras têm números na mesma coluna
  const looksHeader = first.every((c) => c.trim() && num(c) === null) || rows.length === 1;
  const headers = looksHeader ? first.map((h, i) => h.trim() || colName(i)) : Array.from({ length: width }, (_, i) => colName(i));
  const body = (looksHeader ? rows.slice(1) : rows).map((r) => { const out = r.slice(0, Math.max(width, headers.length)); while (out.length < headers.length) out.push(''); return out; });
  while (headers.length < width) headers.push(colName(headers.length));
  return { headers, rows: body, delim: d };
}
/* JSON: lista de objetos (ou de listas) vira tabela; objeto com uma lista dentro usa essa lista */
function fromJSON(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (data && !Array.isArray(data) && typeof data === 'object') {
    const key = Object.keys(data).find((k) => Array.isArray(data[k]) && data[k].length && typeof data[k][0] === 'object');
    if (!key) return null;
    data = data[key];
  }
  if (!Array.isArray(data) || !data.length) return null;
  if (data.every((r) => Array.isArray(r))) return { headers: (data[0] || []).map((_, i) => colName(i)), rows: data.map((r) => r.map(cellText)) };
  if (!data.every((r) => r && typeof r === 'object' && !Array.isArray(r))) return null;
  const headers = [];
  for (const r of data.slice(0, 1000)) for (const k of Object.keys(r)) if (!headers.includes(k)) headers.push(k);
  return { headers, rows: data.map((r) => headers.map((h) => cellText(r[h]))) };
}
const cellText = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const colName = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
/* número em formato brasileiro (1.234,56), americano (1,234.56), com R$ ou %; null se não for número */
function num(v) {
  let s = String(v ?? '').trim().replace(/^R\$\s*|\s*%$/g, '').replace(/\s/g, '');
  if (!s || !/^[-+]?[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = /,\d{3}$/.test(s) && !/^[-+]?0,/.test(s) && (s.match(/,/g) || []).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
/* coluna numérica quando quase todos os valores preenchidos são números */
function numericCols(t) {
  return t.headers.map((_, c) => { let filled = 0, nums = 0; for (const r of t.rows.slice(0, 500)) { const v = r[c]; if (v === '' || v == null) continue; filled++; if (num(v) !== null) nums++; } return filled > 0 && nums / filled >= 0.9; });
}
function sortRows(rows, col, dir, numeric) {
  const coll = new Intl.Collator('pt', { numeric: true, sensitivity: 'base' });
  const k = dir === 'desc' ? -1 : 1;
  return rows.map((r, i) => [r, i]).sort(([a, ia], [b, ib]) => {
    const x = a[col] ?? '', y = b[col] ?? '';
    if (x === '' && y !== '') return 1; if (y === '' && x !== '') return -1;
    const r = numeric ? (num(x) ?? 0) - (num(y) ?? 0) : coll.compare(x, y);
    return r * k || ia - ib;
  }).map(([r]) => r);
}
function filterRows(rows, q) {
  const s = String(q || '').trim().toLowerCase();
  if (!s) return rows;
  return rows.filter((r) => r.some((c) => String(c).toLowerCase().includes(s)));
}
const api = { parseCSV, fromCSV, fromJSON, detectDelim, num, numericCols, sortRows, filterRows, colName };
if (typeof window !== 'undefined') window.NexTable = api;
if (typeof module !== 'undefined') module.exports = api;
})();
