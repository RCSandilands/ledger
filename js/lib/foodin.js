// Meals logged in another app, as items for Ledger's diary. Read on the phone, like everything else.
import { mealNow } from './food.js';
const good = v => v != null && Number.isFinite(+v) && +v >= 0 ? +v : null, r2 = v => v == null ? null : Math.round(v * 100) / 100;
const MEAL = { 100001: 'b', 100002: 'l', 100003: 'd', 100004: 's', 100005: 's', 100006: 's', breakfast: 'b', lunch: 'l', dinner: 'd', snack: 's', morning_snack: 's', afternoon_snack: 's', evening_snack: 's' };
const NAME = { b: 'Breakfast', l: 'Lunch', d: 'Dinner', s: 'Snack' };
export const mealFrom = (t, hour) => MEAL[String(t ?? '').toLowerCase()] || mealNow(hour);
/** kcal, fat, sat, carb, sug, fib, prot and sodium in milligrams, as the diary's eight figures. When fat, carbs and protein are all nothing, they were never filled in. */
export function figures(x) {
  const kcal = good(x.kcal), m = [x.fat, x.carb, x.prot].map(good); if (!(kcal > 0) || kcal > 12000) return null; if (!m.some(v => v > 0)) return [r2(kcal), null, null, null, null, null, null, null];
  const na = good(x.na); return [r2(kcal), r2(m[0]), r2(good(x.sat)), r2(m[1]), r2(good(x.sug)), r2(good(x.fib)), r2(m[2]), na == null ? null : r2(na * 2.5 / 1000)];
}
/** One food or meal. x: {id, date, meal, name, app, ...figures} */
export function item(x) {
  const per = figures(x); if (!per) return null; const name = String(x.name || '').replace(/\s+/g, ' ').trim().slice(0, 120) || NAME[x.meal];
  return { id: `in-${x.id}`, meal: x.meal, g: 100, from: x.app, f: { id: `in-${name.toLowerCase()}-${Math.round(per[0])}`, src: 'in', name, per, unit: 'portion' } };
}
const slot = i => i.meal, energy = l => l.reduce((a, i) => a + i.f.per[0] * i.g / 100, 0), rich = l => l.length * 10 + l.filter(i => i.f.per[6] != null).length;
/** Puts lists of [date, item] into one diary. Where two apps or two routes hold the same meal, the fuller one stands, so nothing is counted twice. */
export function diaryOf(lists) {
  const by = new Map();
  for (const list of lists) {
    const mine = new Map(); for (const [d, i] of list) { const k = `${d}|${slot(i)}|${i.from}`, l = mine.get(k) || mine.set(k, []).get(k); if (!l.some(o => o.id === i.id)) l.push(i); }
    for (const [k, l] of mine) { const at = k.split('|').slice(0, 2).join('|'), was = by.get(at); if (!was || rich(l) > rich(was)) by.set(at, l); }
  }
  const out = new Map(); for (const [k, l] of [...by].sort((a, b) => a[0] < b[0] ? -1 : 1)) { const d = k.slice(0, 10); out.set(d, [...(out.get(d) || []), ...l]); } return out;
}
/**
 * Samsung's download keeps each meal's totals in one file, the foods in it in a second, and what those foods contain in a third.
 * totals: [{id, date, type, title, ...figures}], foods: [{id, date, type, name, info, kcal}], info: Map of id to {name, ...figures}
 */
export function samsungMeals(totals, foods, info) {
  const by = new Map(), at = (d, t) => { const k = `${d}|${t}`; return by.get(k) || by.set(k, { d, t, sum: [], foods: [] }).get(k); }, out = [], KEYS = ['fat', 'sat', 'carb', 'sug', 'fib', 'prot', 'na'];
  for (const x of totals) if (good(x.kcal) > 0) at(x.date, x.type).sum.push(x); for (const x of foods) if (good(x.kcal) > 0) at(x.date, x.type).foods.push(x);
  for (const { d, t, sum, foods: l } of by.values()) {
    const meal = mealFrom(t, (sum[0] || l[0]).hour), all = sum.reduce((a, x) => a + good(x.kcal), 0), named = l.reduce((a, x) => a + good(x.kcal), 0), add = x => { const i = item({ ...x, meal, app: 'Samsung Health' }); if (i) out.push([d, i]); };
    // Foods that make up most of the meal are worth more than one total. Otherwise the total is the truth, and lists what was in it.
    if (!l.length || named < all * .9) { const names = [...new Set(l.map(x => x.name || info.get(x.info)?.name).filter(Boolean))].join(', '); sum.length ? sum.forEach((x, n) => add({ ...x, name: x.title || (!n && names) })) : l.forEach(add); continue; }
    const rows = l.map(x => { const i = info.get(x.info), k = i && good(i.kcal) > 0 ? good(x.kcal) / i.kcal : 0, known = k > 0 && ['fat', 'carb', 'prot'].some(n => good(i[n]) > 0); return { ...x, name: x.name || i?.name, known, ...(known && Object.fromEntries(KEYS.map(n => [n, good(i[n]) == null ? null : i[n] * k]))) }; });
    // What a food with no table is made of is whatever the meal's total has left, shared by energy, so that the day still adds up.
    const bare = rows.filter(x => !x.known), left = bare.reduce((a, x) => a + good(x.kcal), 0); if (bare.length && sum.some(x => ['fat', 'carb', 'prot'].some(n => good(x[n]) > 0))) for (const n of KEYS) { const rest = Math.max(0, sum.reduce((a, x) => a + (good(x[n]) || 0), 0) - rows.reduce((a, x) => a + (x.known ? x[n] || 0 : 0), 0)); for (const x of bare) x[n] = rest * x.kcal / left; }
    rows.forEach(add);
  }
  return out;
}
/** What would change in the diary. A meal with anything typed into Ledger is left alone, and one already brought in changes only if this copy is fuller. */
export function planFood(diary, found) {
  const out = []; let n = 0;
  for (const [date, l] of found || []) {
    const was = diary[date]?.items || []; let items = was, hit = false;
    for (const m of ['b', 'l', 'd', 's']) { const now = l.filter(i => i.meal === m), old = was.filter(i => i.meal === m); if (!now.length || old.some(i => !i.from) || (old.length && rich(now) <= rich(old))) continue; items = [...items.filter(i => i.meal !== m), ...now]; hit = true; }
    if (hit) { n++; out.push({ ...diary[date], date, items }); }
  }
  return { diary: out, n };
}
/** The days that change when everything brought in is taken out again. */
export const ownFood = diary => Object.values(diary).filter(d => d.items?.some(i => i.from)).map(d => ({ ...d, items: d.items.filter(i => !i.from) }));
