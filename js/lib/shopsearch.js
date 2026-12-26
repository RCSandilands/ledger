// The shop list as one block of text, one product per line, most scanned first. Searching text beats building 150,000 objects.
import { fold, terms, match, score } from './food.js';
let raw = '', low = '';
export const fill = text => { raw = text; low = fold(text); };
export const lookup = code => { const i = raw.indexOf(`\n${code}\t`); return i < 0 ? null : raw.slice(i + 1, raw.indexOf('\n', i + 1)); };
const LET = /[a-z0-9]/, lineAt = i => [low.lastIndexOf('\n', i - 1) + 1, low.indexOf('\n', i)];
export function find(q, shop, max = 60) {
  const T = terms(q); if (!T.length) return [];
  const lead = T.reduce((a, b) => b[0].length > a[0].length ? b : a), seen = new Set(), hits = [];
  for (const w of lead) { let n = 0; for (let i = low.indexOf(w); i >= 0 && n < 1500; i = low.indexOf(w, i + 1)) {
    if (LET.test(low[i - 1])) continue; const [a, b] = lineAt(i); if (seen.has(a)) continue; seen.add(a);
    const c = low.indexOf('\t', a) + 1, d = low.indexOf('\t', low.indexOf('\t', c) + 1); if (i > d) continue;
    if (!match(low.slice(c, d), T)) continue; const line = raw.slice(a, b); if (shop && !line.split('\t')[15].includes(shop)) continue; n++; hits.push([a, line]);
  } }
  hits.sort((a, b) => a[0] - b[0]);
  const same = new Set(); // one product is often entered under several barcodes
  return hits.filter(([, l]) => { const f = l.split('\t'), k = fold(f[1] + f[2].split(' ')[0]) + Math.round(f[7] / 8); return !same.has(k) && same.add(k); }).map(([, l], i) => { const f = l.split('\t'); return [score(f[1], T) - i / 60 - (f[2] ? 0 : 1), l]; }).sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
}
