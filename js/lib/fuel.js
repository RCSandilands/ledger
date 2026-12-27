// What to eat with what is left, and what the logs say about real energy use.
import { nutri, totals, veg } from './food.js';
import { allowed } from './eat.js';
import { addDays, daysBetween } from './dates.js';
const SHARE = { b: .25, l: .3, d: .35, s: .1 }, ORDER = 'blds';
/** Room for one meal: what is left of the day, shared between it and the main meals still to come. */
export function room(items, target, meal) {
  const n = totals(items), left = target.kcal - n[0], later = [...ORDER].filter(m => m !== meal && ORDER.indexOf(m) > ORDER.indexOf(meal) && !items.some(i => i.meal === m)), k = meal === 's' ? (items.some(i => i.meal === 'd') ? 1 : .3) : SHARE[meal] / (SHARE[meal] + later.reduce((a, m) => a + SHARE[m], 0));
  return { left, prot: Math.max(0, target.prot - n[6]), kcal: Math.max(0, left * k), pShare: Math.max(0, (target.prot - n[6]) * k), fib: Math.max(0, 30 - n[5]) };
}
const X = [.5, .75, 1, 1.25, 1.5];
/** Ideas that suit the room there is, best first. Each is {kind, f or r, g, n, why}. */
export function ideas({ items, target, meal, recipes = [], recipeFood, before = [], opts = {} }) {
  const r = room(items, target, meal), tight = r.left < 120, aim = Math.max(tight ? 100 : 80, r.kcal), had = new Set(items.map(i => i.f.id)), out = [];
  const rate = n => { const over = Math.max(0, n[0] - aim) / aim, under = Math.max(0, aim - n[0]) / aim; return -over * 3 - under * (meal === 's' || tight ? .3 : 1.1) + Math.min(1.2, r.pShare ? n[6] / Math.max(12, r.pShare) : n[6] / 30) + Math.min(.4, (n[5] || 0) / 20); };
  recipes.filter(x => x.meals.includes(meal) && allowed(x, { diet: opts.diet, avoid: opts.avoid, dislike: opts.dislike })).forEach(x => { const best = X.map(k => { const n = x.n.map(v => v * k); return { k, n, s: rate(n) - Math.abs(k - 1) * .15 }; }).sort((a, b) => b.s - a.s)[0]; const f = recipeFood(x); if (!had.has(f.id)) out.push({ kind: 'r', r: x, f, g: best.k * 100, n: best.n, s: best.s }); });
  before.forEach(({ f, g }) => { if (had.has(f.id) || f.per[0] * g / 100 < 25) return; const n = nutri(f.per, g).map(v => v || 0); out.push({ kind: 'e', f, g, n, s: rate(n) + .1 }); });
  return { room: r, tight, list: out.sort((a, b) => b.s - a.s).map(x => ({ ...x, why: x.kind === 'r' && x.r.veg * x.g / 100 >= 3 ? `${Math.min(5, Math.floor(x.r.veg * x.g / 100))} of your 5 a day` : (x.n[5] || 0) >= 12 ? 'High in fibre' : x.n[6] * 4 / Math.max(1, x.n[0]) > .32 ? 'High in protein' : x.kind === 'r' && x.r.mins <= 20 ? 'Quick to make' : '' })) };
}
/** Energy really used, from food logged and the change in weight. Needs two good weeks of both. */
export function trueBurn(diary, weights, now, span = 28) {
  const from = addDays(now, -span), days = Object.entries(diary).filter(([d, v]) => d >= from && d < now && v.items?.length).map(([, v]) => ({ k: totals(v.items)[0], m: new Set(v.items.map(i => i.meal)).size })).filter(d => d.k >= 900 && d.m >= 2), w = weights.filter(x => x.date >= from && x.date <= now), spread = w.length > 1 ? daysBetween(w[0].date, w.at(-1).date) : 0, need = { days: days.length, weighs: w.length, spread };
  if (days.length < 14 || w.length < 4 || spread < 14) return { ready: false, ...need };
  const xs = w.map(q => daysBetween(from, q.date)), mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = w.reduce((a, q) => a + q.v, 0) / w.length, slope = xs.reduce((a, x, i) => a + (x - mx) * (w[i].v - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0), eat = days.reduce((a, d) => a + d.k, 0) / days.length, burn = eat - slope * 7700;
  if (!(burn > 1100 && burn < 6000) || Math.abs(slope * 7) > 1.5) return { ready: false, odd: true, ...need }; return { ready: true, ...need, eat: Math.round(eat / 10) * 10, burn: Math.round(burn / 50) * 50, weekly: slope * 7 };
}
/** The foods behind one figure for a day, largest first. */
export function behind(items, i) {
  const m = new Map(); items.forEach(x => { const v = i === 'veg' ? veg([x]) : nutri(x.f.per, x.g)[i] || 0, o = m.get(x.f.id) || { name: x.f.name, v: 0 }; o.v += v; m.set(x.f.id, o); }); const l = [...m.values()].filter(x => x.v > 0).sort((a, b) => b.v - a.v), t = l.reduce((a, x) => a + x.v, 0); return l.map(x => ({ ...x, share: x.v / t }));
}
/** A dish of someone's own as a food the diary can log by the portion. */
export function dishFood({ id, name, items, portions, steps = '', old, print }) {
  const n = totals(items), greens = items.reduce((a, i) => a + (i.f.veg ? Math.min(2 * portions, i.g / 80) : 0), 0); return { ...old, id, src: 'm', name, brand: '', per: print || n.map(v => Math.round(v / portions * 100) / 100), unit: 'portion', v5: Math.round(greens / portions * 10) / 10, rec: { items, portions, steps, ...(print && { print }) } };
}
/** Recipes ranked by how much of them is already in the kitchen. Oil, stock and the like are taken as read. */
const STAPLE = /^(oil|vegoil|garlic|stock|flour|cornflour|sugar|honey|puree|soy|butter|mustard|worcester|herbs|ketchup|gravy|sesame|ginger|lemon|chilli)$/;
export function fridge(recipes, have) {
  const H = new Set(have); return recipes.map(r => { const k = r.items.map(i => i[0]).filter(x => !STAPLE.test(x)), miss = k.filter(x => !H.has(x)); return { r, miss, hit: k.length - miss.length, s: (k.length - miss.length) / k.length * 3 + (k.length - miss.length) * .25 - miss.length * .35 }; }).filter(x => x.hit > 0).sort((a, b) => b.s - a.s || a.r.mins - b.r.mins);
}
/** Lengths of time in a cooking step, as timers. */
export const timers = step => [...step.matchAll(/(\d+)(?: (?:to|or) (\d+))? (minutes?|hours?|seconds?)/g)].map(m => ({ sec: +m[1] * (m[3][0] === 'h' ? 3600 : m[3][0] === 's' ? 1 : 60), label: m[0] })).filter(t => t.sec >= 60);
