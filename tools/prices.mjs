// node tools/prices.mjs avgprice.csv metadata.csv   The prices that come with Ledger, from the ONS shopping prices comparison tool (github.com/ONSdigital/cpi-items-actions).
import fs from 'node:fs'; import path from 'node:path'; import { readPrices, onsNames } from '../js/lib/cost.js';
const [a, m] = process.argv.slice(2), p = readPrices(fs.readFileSync(a, 'utf8')), size = {}, names = new Set(onsNames());
for (const line of fs.readFileSync(m, 'utf8').split(/\r?\n/).slice(1)) { const c = line.match(/("[^"]*"|[^,]*)(,|$)/g)?.map(x => x.replace(/,$/, '').replace(/^"|"$/g, '')) || []; if (!names.has(c[1])) continue; const w = /^(\d+) (g|ml)$/.exec(c[10]); if (w) size[c[1]] = +w[1]; }
const miss = [...names].filter(n => !p.at[n]); if (miss.length) console.log('No price for', miss);
fs.writeFileSync(path.join(import.meta.dirname, '../data/food/prices.json'), JSON.stringify({ date: p.date, size, at: p.at })); console.log(p.date, Object.keys(p.at).length, 'foods');
