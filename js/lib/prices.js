// The price book: the one that came with Ledger, with this month's official averages laid over it when the phone has been online.
import { useState, useEffect, useMemo } from '../ui/kit.js';
import { readPrices, newer, atShop, shopKey, URL as FROM } from './cost.js';
import { demo } from './demo.js';
import { today, addDays } from './dates.js';
import { S, saveProfile } from './store.js';
const KEY = 'ledger-prices', TRIED = 'ledger-prices-at'; let p = null; const kept = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); return /^\d{4}-\d\d$/.test(o?.date) && o.at ? o : null; } catch { return null; } };
const bundled = () => fetch(new URL('../../data/food/prices.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('load'); return r.json(); });
/** New figures come out in the third week of the month after. Looked for at most once every four days. */
async function fresh(b) {
  if (demo || !navigator.onLine) return b; const now = today(), due = addDays(now.slice(0, 7) + '-01', -1).slice(0, 7), had = +localStorage.getItem(TRIED) || 0; if (b.date >= due || Date.now() - had < 4 * 864e5) return b;
  try { localStorage.setItem(TRIED, String(Date.now())); const r = await fetch(FROM, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) return b; const got = readPrices(await r.text()), n = newer(b, got); if (n !== b) localStorage.setItem(KEY, JSON.stringify({ date: n.date, at: n.at })); return n; } catch { return b; }
}
export const priceBook = () => p ||= bundled().then(b => newer(b, kept())).then(fresh).catch(e => { p = null; throw e; });
/** The shop lists are priced for: the one picked on the list, or else the usual one. '' is the UK average. */
export const listShop = () => S.profile?.till ?? shopKey(S.profile?.shop), hasCard = () => S.profile?.cards !== false;
export function usePrices() { const [b, set] = useState(null); useEffect(() => { let on = true; priceBook().then(x => on && set(x), () => {}); return () => { on = false; }; }, []); const k = listShop(), c = hasCard(); return useMemo(() => atShop(b, k, c), [b, k, c]); }
export const own = () => S.profile?.prices || {};
/** Remembers what the person paid, so their own prices are used from then on. */
export const keepPrices = (l, shop, date) => { const keys = Object.keys(l); if (!keys.length) return 0; saveProfile({ prices: { ...own(), ...Object.fromEntries(keys.map(k => [k, { p: l[k], date, ...(shop && { shop }) }])) } }); return keys.length; };
