// Picks a week of meals that lands near someone's targets, and turns it into a shopping list.
import { add, zero } from './food.js';
export const DIETS = [['', 'Everything'], ['p', 'No pork'], ['m', 'Pescatarian'], ['mf', 'Vegetarian'], ['mfdeh', 'Vegan']];
export const AVOID = [['g', 'Gluten'], ['d', 'Dairy'], ['n', 'Nuts'], ['e', 'Eggs'], ['f', 'Fish and shellfish']];
export const allowed = (r, o) => ![...(o.diet || ''), ...(o.avoid || [])].some(f => r.has.includes(f)) && !r.items.some(([k]) => (o.dislike || []).includes(k));
const rng = seed => () => ((seed = Math.imul(seed ^ seed >>> 15, seed | 1), seed ^= seed + Math.imul(seed ^ seed >>> 7, seed | 61), (seed ^ seed >>> 14) >>> 0) / 4294967296);
const SIZES = [.75, 1, 1.25, 1.5, 1.75, 2];
/*
 * What a day holds: { slot, r recipe, x portions } from the cookbook, { slot, f food, g } for someone's own food or recipe, or { slot, out: 1 } for eating out.
 * left: last night's dinner again. k: kept, so planning again leaves it alone. A slot with nothing in it is simply not there.
 */
const NONE = zero(), nOf = (m, R) => m.r ? R.get(m.r)?.n.map(v => v * m.x) || NONE : m.f ? m.f.per.map(v => (v || 0) * m.g / 100) : NONE;
export const dayTotal = (day, R) => day.reduce((a, m) => add(a, nOf(m, R)), zero());
/** A planned meal in a form any page can show, or null if there is nothing to show: { id, name, n, r, f, out, mins } */
export function mealOf(m, R) { if (m.out) return { id: '', name: 'Eating out', n: null, out: true, mins: 0 }; if (m.f) return { id: m.f.id, name: m.f.name, n: nOf(m, R), f: m.f, mins: 0 }; const r = R.get(m.r); return r ? { id: r.id, name: r.name, n: nOf(m, R), r, mins: r.mins } : null; }
/** Whether a planned meal is already in the diary. */
export const isLogged = (m, items) => items.some(x => x.meal === m.slot && (m.r ? x.f.rid === m.r : m.f && x.f.id === m.f.id));
/** How much of a day each meal usually is, for working out what a day with gaps should come to. */
const SHARE = { b: .25, l: .3, d: .35, s: .1 }, ORDER = 'blds';
/** The part of a day's targets that the planned meals have to cover, when some are out or left open. */
export function partOf(t, day) {
  if (!t) return t; const has = s => day.some(m => m.slot === s && !m.out), k = [...'bld'].filter(has).reduce((a, s) => a + SHARE[s], SHARE.s); if (k > .99) return t;
  return { ...t, ...Object.fromEntries(['kcal', 'prot', 'carb', 'fat', 'fib'].filter(q => t[q] != null).map(q => [q, t[q] * k])) };
}
/** How far a day is from its targets; smaller is better. */
export function miss(n, t) { return Math.abs(n[0] / t.kcal - 1) * 6 + Math.max(0, 1 - n[6] / t.prot) * 4 + Math.max(0, n[7] / 6 - 1) * 1.2 + Math.max(0, 1 - n[5] / (t.fib || 30)) * .8 + (t.load != null ? Math.abs(n[3] / t.carb - 1) * 1.2 : 0); }
export const STYLES = [['', 'Everyday', 'Balanced, varied, near your targets'], ['muscle', 'Build muscle', 'Protein spread through the day'], ['lean', 'Filling and lighter', 'Plenty of protein and fibre, so you are not hungry'], ['perf', 'Train hard', 'Higher-carb meals to fuel sessions'], ['plants', 'More plants', 'As much veg, fruit, beans and grains as fits']];
/** What each kind of week leans towards, once it is near the targets. Lower is better. */
const lean = (style, n, day, R, t) => style === 'muscle' ? -Math.min(.25, Math.max(0, n[6] / t.prot - 1)) * 2.4 : style === 'lean' ? -Math.min(1.4, n[5] / 30) * .7 - Math.min(.2, Math.max(0, n[6] / t.prot - 1)) * 1.5 : style === 'perf' ? -Math.min(.7, n[3] * 4 / n[0]) * 2.6 : style === 'plants' ? -day.reduce((a, m) => a + (R.get(m.r)?.veg || 0) * (m.x || 0), 0) * .09 - Math.min(1.5, n[5] / 30) * .4 : 0;
/** Portion sizes for a set of meals that bring the day closest to target. Snacks stay as written unless there is a lot of room. */
export function sizeUp(ids, R, t, kept = []) {
  let day = [...ids.map(([slot, r]) => ({ slot, r, x: 1 })), ...kept], fair = Math.max(1, Math.min(2, t.kcal / (dayTotal(day, R)[0] || t.kcal))), uneven = d => d.reduce((a, m, i) => a + (i < ids.length ? Math.max(0, Math.abs(m.x - fair) - .2) * .7 : 0), 0), best = miss(dayTotal(day, R), t) + uneven(day);
  for (let n = 0; n < 14; n++) { let hit = null; for (let i = 0; i < ids.length; i++) for (const dir of [-1, 1]) { const at = SIZES.indexOf(day[i].x) + dir; if (at < 0 || at >= SIZES.length || day[i].slot === 's' && SIZES[at] > 1.5) continue; const next = day.map((m, j) => j === i ? { ...m, x: SIZES[at] } : m), c = miss(dayTotal(next, R), t) + uneven(next); if (c < best - .004) { best = c; hit = next; } } if (!hit) break; day = hit; }
  return { day, cost: best };
}
export const pools = (recipes, o) => { const ok = recipes.filter(r => allowed(r, o)); return Object.fromEntries([...'blds'].map(s => [s, ok.filter(r => r.meals.includes(s) && (s !== 'd' || !o.quick || r.mins <= 40))])); };
/** With a budget, looks only among the meals that cost least for the energy in them. The tighter it is, the fewer. */
const thrifty = (P, o) => { const keep = Math.min(1, Math.max(.16, o.spend / o.target.kcal * 2000 / 12)); return Object.fromEntries(Object.entries(P).map(([s, l]) => [s, [...l].sort((a, b) => o.cost(a) / Math.max(150, a.n[0]) - o.cost(b) / Math.max(150, b.n[0])).slice(0, Math.max(12, Math.ceil(l.length * keep)))])); };
/** Meals in the order they are eaten. */
const inOrder = day => day.map((m, i) => [m, i]).sort((a, b) => ORDER.indexOf(a[0].slot) - ORDER.indexOf(b[0].slot) || a[1] - b[1]).map(x => x[0]);
/** A lunch that is last night's dinner follows whatever that dinner is now. If there is no dinner to carry over, it is cooked fresh. */
export const relink = days => days.map((day, d) => day.map(m => { if (!m.left) return m; const din = d && days[d - 1].find(x => x.slot === 'd' && x.r); return din ? { ...m, r: din.r } : (({ left, ...o }) => o)(m); }));
/** Puts a meal in a day: over the one at i, or as a new one when i is -1. With no meal, the slot is emptied. Gives new days. */
export function place(days, d, i, meal) {
  const out = days.map(x => x.map(m => ({ ...m }))), was = out[d][i]; if (meal && i >= 0) out[d][i] = meal; else if (meal) out[d] = inOrder([...out[d], meal]); else out[d].splice(i, 1);
  const nx = (was?.slot === 'd' || meal?.slot === 'd') && out[d + 1]?.find(y => y.left); if (nx && meal?.r && meal.x) nx.x = meal.x; return relink(out);
}
/** The same meal on other days, in the same slot. What was there makes way, apart from snacks, which are added. */
export function copyTo(days, d, i, to) { const { left, k, ...m } = days[d][i]; let out = days; for (const t of to) { const at = m.slot === 's' ? -1 : out[t].findIndex(x => x.slot === m.slot); out = place(out, t, at, { ...m }); } return out; }
/** Trades a meal with whatever is in that slot on another day. */
export function moveTo(days, d, i, t) { const strip = ({ left, ...m }) => m, a = strip(days[d][i]), j = a.slot === 's' ? -1 : days[t].findIndex(x => x.slot === a.slot), b = j >= 0 ? strip(days[t][j]) : null; let out = place(days, t, j, a); return place(out, d, i, b); }
/**
 * opts: spend (£ a day, one person) with cost (r => £ a portion), target, targets, diet, avoid, dislike, snacks (0 to 3), batch (cook dinner once, eat it twice), quick, seed,
 * slots (which of b, l and d to plan), kept (for each day, meals to leave as they are), whole (days not to touch at all).
 */
export function makeWeek(recipes, o) {
  const R = new Map(recipes.map(r => [r.id, r])), slots = [...'bld'].filter(s => (o.slots || 'bld').includes(s)), P = o.cost && o.spend ? thrifty(pools(recipes, o), o) : pools(recipes, o), rand = rng(o.seed || 1), used = new Map(), days = []; let lastDinner = null;
  if (slots.some(s => !P[s].length) || o.snacks && !P.s.length) return null; const count = day => day.forEach(m => m.r && used.set(m.r, (used.get(m.r) || 0) + 1));
  o.kept?.forEach((day, d) => { if (!o.whole?.includes(d)) count(day.filter(m => m.k)); }); o.whole?.forEach(d => count(o.kept[d]));
  for (let d = 0; d < 7; d++) {
    if (o.whole?.includes(d)) { days.push(o.kept[d]); lastDinner = o.kept[d].find(m => m.slot === 'd' && m.r)?.r || null; continue; }
    const kept = (o.kept?.[d] || []).filter(m => m.k || m.out), open = slots.filter(s => !kept.some(m => m.slot === s)), sn = Math.max(0, (o.snacks ?? 1) - kept.filter(m => m.slot === 's').length), prev = days[d - 1];
    let best = null; const pick = (s, no = []) => { const L = P[s].filter(r => !no.includes(r.id)), l = L.length ? L : P[s]; return l[Math.floor(rand() * l.length)].id; }, left = o.batch && d % 2 && open.includes('l') && lastDinner, morn = o.batch && d % 2 && prev?.find(m => m.slot === 'b' && m.r)?.r;
    const T = partOf(o.targets?.[d] || o.target, [...open.map(slot => ({ slot })), ...kept]); for (let k = 0; k < 260; k++) {
      const ids = [], had = []; for (const s of open) { const id = s === 'b' ? morn || pick('b') : s === 'l' ? left || pick('l', had) : pick('d', had); ids.push([s, id]); had.push(id); } const s = []; for (let i = 0; i < sn; i++) s.push(pick('s', [...had.slice(0, 1), ...s]));
      ids.push(...s.map(x => ['s', x])); const { day, cost } = sizeUp(ids, R, T, kept), n = dayTotal(day, R), rep = ids.reduce((a, [slot, r]) => a + (used.get(r) || 0) * (slot === 'd' ? 1.2 : slot === 'l' && r !== left ? .7 : slot === 'l' ? 0 : .22) + (prev?.some(m => m.r === r) && r !== left && !(o.batch && slot === 'b') ? .5 : 0), 0);
      const dear = o.cost && o.spend ? Math.max(0, day.reduce((a, m) => a + (m.r ? o.cost(R.get(m.r)) * m.x : 0), 0) / o.spend - .9) * 5 : 0, c = cost + rep + dear + lean(o.style, n, day, R, T) - Math.min(5, ids.reduce((a, [, r]) => a + R.get(r).veg, 0)) * .04; if (!best || c < best.c) best = { c, day };
      if (k > 60 && !o.style && !o.cost && best.c < .12) break; if (!ids.length) break;
    }
    best.day = inOrder(best.day.map(m => m.slot === 'l' && left && m.r === left && !m.k ? { ...m, left: 1 } : m)); count(best.day.filter(m => !m.k)); lastDinner = best.day.find(m => m.slot === 'd' && m.r)?.r || null; days.push(best.day);
  }
  return relink(days);
}
/** The portion of a recipe that comes nearest to this many calories. */
export const sizeFor = (r, kcal) => SIZES.reduce((a, b) => Math.abs(r.n[0] * b - kcal) < Math.abs(r.n[0] * a - kcal) - 20 ? b : a, 1);
/** What a meal in this slot would usually come to. */
export const usual = (t, slot) => (t?.kcal || 2200) * SHARE[slot];
/** Other meals for one slot, nearest to the energy of the one being replaced. For an empty slot, i is -1 and slot says which. */
export function swaps(recipes, o, day, i, slot) {
  const R = new Map(recipes.map(r => [r.id, r])), m = day[i] || { slot }, had = i >= 0 ? nOf(m, R)[0] : 0, now = had || usual(o.target, m.slot), others = day.filter((_, j) => j !== i), T = partOf(o.target, [...others, { slot: m.slot }]);
  return pools(recipes, o)[m.slot].filter(r => !day.some(x => x.r === r.id)).map(r => { const x = sizeFor(r, now); return { r, x, c: T ? miss(dayTotal([...others, { r: r.id, x }], R), T) : 0 }; }).sort((a, b) => a.c - b.c);
}
/**
 * Trades the meals that cost most for ones like them that cost less, until enough is saved. [{ d, i, was, r, x, save }], biggest saving first.
 * days: only those still to eat. per: r => £ a portion. total: days => £ for the shopping. target: d => that day's targets, or nothing.
 */
export function cheaper({ days, recipes, opts, per, total, target, need = Infinity, max = 6 }) {
  const R = new Map(recipes.map(r => [r.id, r])), list = [], now = days.map(d => d.map(m => ({ ...m }))), out = [], used = new Map(); let cost = total(now); const start = cost;
  days.forEach((day, d) => day.forEach((m, i) => { if (m.left || m.k || !R.has(m.r)) return; const t = partOf(target?.(d), day), old = R.get(m.r), pay = per(old) * m.x, base = t ? miss(dayTotal(day, R), t) : 0, more = m.slot === 'd' && days[d + 1]?.some(y => y.left) ? 2 : 1;
    const l = swaps(recipes, { ...opts, target: target?.(d) }, day, i).filter(s => (!t || s.c <= base + .6) && s.r.n[6] * s.x >= old.n[6] * m.x * .7).map(s => ({ d, i, was: m.r, r: s.r.id, x: s.x, save: (pay - per(s.r) * s.x) * more })).filter(s => s.save > .3).sort((a, b) => b.save - a.save).slice(0, 6); if (l.length) list.push(l); }));
  for (const l of list.sort((a, b) => b[0].save - a[0].save)) {
    if (out.length >= max || start - cost >= need) break; const s = l.find(q => (used.get(q.r) || 0) < 2 && !now[q.d].some(m => m.r === q.r)); if (!s) continue;
    const next = trade(now, [s]), c = total(next); if (cost - c < .4) continue; now.splice(0, now.length, ...next); out.push({ ...s, save: cost - c }); used.set(s.r, (used.get(s.r) || 0) + 1); cost = c;
  }
  return out;
}
/** The days with some meals traded. A dinner cooked twice changes the next day's lunch as well. */
export function trade(days, list) { const out = days.map(d => d.map(m => ({ ...m }))); for (const { d, i, r, x } of list) { const m = out[d][i]; out[d][i] = { slot: m.slot, r, x }; const nx = m.slot === 'd' && out[d + 1]?.find(y => y.left); if (nx) { nx.r = r; nx.x = x; } } return out; }
const nice = g => g >= 1000 ? `${Math.round(g / 50) / 20} kg` : g >= 100 ? `${Math.round(g / 10) * 10} g` : g >= 20 ? `${Math.round(g / 5) * 5} g` : `${Math.max(1, Math.round(g))} g`;
const LIQ = new Set(['milk', 'soyamilk', 'oil', 'vegoil', 'sesame', 'soy', 'coconut', 'passata', 'fishsauce', 'maple']);
export const pours = k => LIQ.has(k);
/** How to buy one row: "2 packs of 500 g", "2 tins", or just the amount for loose things. p: { n, size } */
export function packText(r, ing, p) {
  if (!p?.n) return r.amount; const u = ing[r.k].u, c = u && p.size / u[0], s = p.n === 1 ? '' : 's';
  if (r.k === 'milk') return `${p.n * 2} pints`; if (c && c > 1.6 && c < 60) return `${p.n} pack${s} of ${Math.round(c)}`; if (c && Math.abs(c - 1) < .45 && !/slice|portion/.test(u[1])) return count(ing[r.k].n, p.n, u);
  return `${p.n === 1 ? '1 pack, ' : `${p.n} packs of `}${LIQ.has(r.k) && p.size >= 1000 ? `${Math.round(p.size / 100) / 10} litre${p.size === 1000 ? '' : 's'}` : `${p.size >= 1000 ? `${p.size / 1000} kg` : `${p.size} ${LIQ.has(r.k) ? 'ml' : 'g'}`}`}`;
}
const half = n => { const w = Math.floor(n + .001), r = n - w; return (w || '') + (r >= .75 ? '¾' : r >= .5 ? '½' : r >= .25 ? '¼' : '') || '¼'; };
/** An amount in the way a recipe would say it. */
export function measure(k, g, ing) {
  const u = ing[k].u; if (LIQ.has(k)) return g >= 1000 ? `${Math.round(g / 50) / 20} litres` : g <= 7 ? '1 teaspoon' : g <= 18 ? `${g <= 12 ? 1 : 1.5} tablespoon${g <= 12 ? '' : 's'}`.replace('1.5', '1½') : `${Math.round(g / 10) * 10} ml`;
  if (u && g / u[0] >= .24) { let n = g / u[0]; n = /^(garlic|egg|bread|weetabix|shredded|oatcake|crispbread)$/.test(k) ? Math.max(1, Math.round(n)) : n < 1 ? Math.round(n * 4) / 4 : Math.round(n * 2) / 2; return ing[k].n.toLowerCase().includes(u[2].toLowerCase()) ? half(n) : `${half(n)} ${n > 1 ? u[2] : u[1]}`; } return nice(g);
}
export const ingName = (k, ing, gf) => gf && ing[k].gf ? `Gluten free ${ing[k].n[0].toLowerCase()}${ing[k].n.slice(1)}` : ing[k].n;
// "Apples 7" rather than "Apples 7 apples"
const count = (name, n, u) => name.toLowerCase().includes(u[2].toLowerCase()) ? `${n}` : `${n} ${n === 1 ? u[1] : u[2]}`;
/** The days still to eat, today included. Food cooked before today is already in the fridge, so today's leftovers are not bought again. */
export function ahead(e, now) { if (!e?.days) return []; const n = Math.max(0, Math.round((Date.parse(now) - Date.parse(e.start)) / 864e5)); return e.days.slice(n).map((d, i) => i || !n ? d : d.filter(m => !m.left)); }
/** Everything for the week, by aisle. Things sold whole are rounded up. mine: the person's own foods, so what goes in their recipes can be listed too. */
export function shopping(days, recipes, ing, aisles, { people = 1, gf, mine } = {}) {
  const R = new Map(recipes.map(r => [r.id, r])), sum = new Map(), extra = new Set(), own = new Map();
  days.flat().forEach(m => { const r = R.get(m.r); if (!r) { const f = m.f && (mine?.find(x => x.id === m.f.id) || m.f), k = m.g / 100 * people; if (f?.rec?.items) for (const i of f.rec.items) own.set(i.f.name, (own.get(i.f.name) || 0) + i.g / f.rec.portions * k); else if (f) own.set(f.name, (own.get(f.name) || 0) + (f.unit === 'portion' ? 0 : m.g * people)); return; } r.items.forEach(([k, g]) => sum.set(k, (sum.get(k) || 0) + g * m.x * people)); r.extra.forEach(e => extra.add(e)); });
  const rows = [...sum].map(([k, g]) => { const u = ing[k].u, n = u && Math.ceil(g / u[0] - .12); return { k, a: ing[k].a, name: ingName(k, ing, gf), g, amount: LIQ.has(k) ? (g >= 1000 ? `${Math.round(g / 100) / 10} litres` : g < 100 ? 'a little' : `${Math.ceil(g / 50) * 50} ml`) : u ? count(ing[k].n, Math.max(1, n), u) : nice(g) }; });
  const yours = [...own].map(([name, g]) => ({ k: 'o:' + name, own: true, name, g, amount: g ? nice(g) : '' }));
  return { groups: [...Object.entries(aisles).map(([a, title]) => ({ title, rows: rows.filter(r => r.a === a).sort((x, y) => x.name.localeCompare(y.name)) })), ...(yours.length ? [{ title: 'For your own meals', rows: yours }] : [])].filter(g => g.rows.length), extra: [...extra].sort() };
}
/** A recipe as something the diary can log: one portion counts as 100 units. */
export const recipeFood = r => ({ id: 'r' + r.id, src: 'r', rid: r.id, name: r.name, brand: '', per: r.n, unit: 'portion', v5: r.veg });
