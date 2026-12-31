// What the watch offers to add with one press, the charts it draws, and turning what was added there into entries. Pure, so it can be tested.
import { addDays, iso } from './dates.js';
import { totals, amountText, slim, mealName, MEALS } from './food.js';
import { loads } from './ready.js';
const r0 = v => Math.round(v || 0), four = n => [r0(n[0]), r0(n[6]), r0(n[3]), r0(n[1])], cut = (t, n) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const SLOTS = MEALS.map(x => x[0]);
/** Foods to add again: each has a name for itself (i), what to call it (n), how much (a), its kcal, protein, carbs and fat (v), and the meals it is mostly eaten at (m). */
export function foodsFor(S, now, most = 24) {
  const by = new Map(), out = [], from = addDays(now, -90), dates = Object.keys(S.diary).filter(d => d >= from && d <= now).sort();
  dates.forEach((d, i) => { for (const it of S.diary[d].items) { if (!it.f?.id || it.f.src === 'q') continue; const o = by.get(it.f.id) || { s: 0, c: {}, n: 0 }; o.s = o.s * .97 + 1 + i / 60; o.n++; o.c[it.meal] = (o.c[it.meal] || 0) + 1; o.f = it.f; o.g = it.g; by.set(it.f.id, o); } });
  // The last breakfast, lunch and so on, all in one go, where there was more than one thing in it.
  for (const m of SLOTS) { const d = dates.findLast(d => d < now && S.diary[d].items.some(x => x.meal === m)); if (!d || d < addDays(now, -7)) continue; const l = S.diary[d].items.filter(x => x.meal === m); if (l.length > 1) out.push({ i: `d:${d}:${m}`, n: `${mealName(m)} again`, a: cut(l.map(x => x.f.name).join(', '), 70), v: four(totals(l)), m }); }
  for (const x of (S.meals || []).slice(-6).reverse()) if (x.items?.length) out.push({ i: 'm:' + x.id, n: cut(x.name, 48), a: x.items.length === 1 ? 'Saved meal' : `Saved meal, ${x.items.length} foods`, v: four(totals(x.items)), m: SLOTS.join('') });
  for (const o of [...by.values()].sort((a, b) => b.s - a.s)) { if (out.length >= most) break; out.push({ i: 'f:' + o.f.id, n: cut(o.f.name, 48), a: amountText(o.f, o.g), v: four(totals([{ f: o.f, g: o.g }])), m: SLOTS.filter(m => (o.c[m] || 0) >= o.n * .25).join('') }); }
  return out;
}
/** Name, the exercise it is logged as, usual minutes, and whether it has a distance. */
const ACTS = [['Run', 'running (outdoor)', 30, 1], ['Walk', 'walking', 30, 1], ['Ride', 'cycling (outdoor)', 45, 1], ['Swim', 'swimming', 30, 1], ['Gym', 'gym session', 60], ['Hike', 'hiking', 90, 1], ['Row', 'rowing machine', 20, 1], ['Cross trainer', 'elliptical trainer', 30], ['Indoor bike', 'stationary bike', 30], ['Treadmill', 'running (treadmill)', 30, 1]];
const solo = w => { const e = w.entries.length === 1 && w.entries[0], s = e && e.sets.length === 1 && e.sets[0]; return s && s.t > 0 && !s.r ? { ex: e.ex, s } : null; };
/** Workouts that can be logged as done, the ones they do most first, with how long the last one was. */
export function actsFor(S, now, name) {
  const n = new Map(), from = addDays(now, -365); for (const w of S.workouts) { if (w.date < from) break; const x = solo(w); if (!x) continue; const o = n.get(x.ex) || { c: 0, s: x.s }; o.c++; n.set(x.ex, o); }
  const own = [...n].filter(([id]) => !ACTS.some(a => a[1] === id)).map(([id, o]) => [name(id), id, 0, o.s.d ? 1 : 0]);
  return [...ACTS, ...own].map((a, i) => { const o = n.get(a[1]), km = a[3] && o?.s.d; return { c: o?.c || 0, i, x: { i: a[1], n: cut(a[0], 30), s: Math.max(1, Math.round((o ? o.s.t / 60 : a[2]) || 30)), ...(a[3] && { d: km ? Math.round(km * 10) / 10 : 0 }) } }; }).sort((a, b) => b.c - a.c || a.i - b.i).slice(0, 14).map(o => o.x);
}
/** The last two weeks, a figure a day and nought where there is none, ending on `now`. */
export function lately(S, now, n = 14) {
  const ld = loads(S.workouts.filter(w => w.date > addDays(now, -n))), days = Array.from({ length: n }, (_, i) => addDays(now, i - n + 1)), out = { from: days[0] };
  const put = (k, f) => { const l = days.map(f); if (l.some(v => v > 0)) out[k] = l; }, eat = days.map(d => S.diary[d]?.items?.length ? totals(S.diary[d].items) : null);
  put('steps', d => r0(S.days[d]?.steps)); put('sleep', d => Math.round((S.days[d]?.sleep || 0) * 10) / 10); put('water', d => r0(S.days[d]?.water)); if (S.profile.showEnergy !== false) put('kcal', (d, i) => r0(eat[i]?.[0])); put('prot', (d, i) => r0(eat[i]?.[6])); put('train', d => r0(ld.get(d))); put('act', d => r0(S.days[d]?.act));
  return Object.keys(out).length > 1 ? out : null;
}
const VITAL = [['rhr', 'Resting heart rate', 'bpm', 0, 2], ['hrv', 'Heart rate variability', 'ms', 0, 4], ['bb', 'Body Battery', '', 0, 5], ['str', 'Stress', '', 0, 5], ['spo2', 'Blood oxygen', '%', 0, 1], ['br', 'Breathing rate', 'a minute', 1, .5], ['skin', 'Skin temperature', '°C', 1, .3], ['vo2', 'VO2 max', '', 1, .5]];
/** Each health sign with its last reading, a fortnight of points, and the range that is usual for this person once there are enough readings to say. */
export function vitals(S, now) {
  const out = []; for (const [k, n, u, dp, least] of VITAL) {
    const at = i => addDays(now, -i), v = d => { const x = S.days[d]?.[k]; return x > 0 ? +x.toFixed(dp) : 0; }, i = Array.from({ length: k === 'vo2' ? 60 : 7 }, (_, i) => i).find(i => v(at(i)) > 0); if (i == null) continue;
    const past = Array.from({ length: 42 }, (_, j) => v(at(i + 1 + j))).filter(Boolean), pts = Array.from({ length: 14 }, (_, j) => v(at(13 - j))), o = { k, n, u, v: v(at(i)), d: at(i), p: pts };
    if (past.length >= 7) { const m = past.reduce((a, b) => a + b, 0) / past.length, sd = Math.max(least, Math.sqrt(past.reduce((a, b) => a + (b - m) ** 2, 0) / past.length)); o.lo = +(m - sd).toFixed(dp); o.hi = +(k === 'spo2' || k === 'bb' || k === 'str' ? Math.min(100, m + sd) : m + sd).toFixed(dp); }
    out.push(o); }
  return out;
}
/** The last few workouts in a line each. o: { title } */
export function recentFor(S, now, title, n = 5) {
  return S.workouts.filter(w => w.date <= now).slice(0, n).map(w => { const km = w.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.d || 0), 0), 0), sets = w.entries.reduce((a, e) => a + e.sets.filter(s => !s.warm).length, 0), mins = r0(loads([w]).get(w.date)); return { n: cut(title(w), 40), d: w.date, s: mins, ...(km >= .5 ? { a: `${Math.round(km * 10) / 10} km` } : sets > 1 ? { a: `${sets} sets` } : {}) }; });
}
/* ---------- what comes back ---------- */
const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
/** One thing eaten, as diary entries. Its name starts with the moment it was added, so it can be found again to take it back. Where the food itself has gone, the figures the watch had are kept. */
export function eatenOn(x, S, book) {
  const [k, ...rest] = String(x.id).split(':'), id = rest.join(':'), by = num(x.x, .1, 10, 1), meal = SLOTS.includes(x.m) ? x.m : 's', key = markOf(x.at); let l = null;
  if (k === 'f') { const d = Object.keys(S.diary).sort().findLast(d => S.diary[d].items.some(i => i.f.id === id)), it = d && S.diary[d].items.findLast(i => i.f.id === id); if (it) l = [{ f: it.f, g: it.g }]; }
  else if (k === 'm') { const m = S.meals.find(m => String(m.id) === id); if (m) l = m.items.map(i => ({ f: i.f, g: i.g })); }
  else if (k === 'd') { const [d, m] = [id.slice(0, 10), id.slice(11)]; const was = S.diary[d]?.items.filter(i => i.meal === m); if (was?.length) l = was.map(i => ({ f: i.f, g: i.g })); }
  else if (k === 'e' && book) { const f = book(id); if (f) l = [f]; }
  if (!l) { const v = (Array.isArray(x.v) ? x.v : []).map(n => num(n, 0, 9000, 0)); if (!(v[0] > 0)) return []; l = [{ f: { id: 'q' + key, src: 'q', name: cut(x.n || 'Quick add', 60), brand: '', unit: 'portion', per: [v[0], v[3] || null, null, v[2] || null, null, null, v[1] || null, null] }, g: 100 }]; }
  return l.map((i, n) => ({ id: `${key}${n}`, meal, f: i.f.src === 'q' ? i.f : slim(i.f), g: Math.round(i.g * by * 10) / 10 }));
}
export const markOf = at => Math.round(at).toString(36) + 'w';
/** A workout they said they had done, as a workout. */
export function didOn(x) {
  const at = Math.round(x.at), over = at - num(x.ago, 0, 86400, 0) * 1000, s = Math.round(num(x.s, 60, 43200, 1800)), start = over - s * 1000, km = num(x.d, 0, 500, 0);
  return { id: 'wd-' + at, date: iso(new Date(start)), start, end: over, name: cut(x.n, 60), note: '', src: 'ledger', entries: [{ id: `wd-${at}-0`, ex: String(x.id).slice(0, 120), note: '', sets: [{ w: 0, r: 0, t: s, ...(km > 0 && { d: Math.round(km * 100) / 100 }) }] }], wrist: 'did' };
}
/** Sorts what was added on the watch: what to put in, and what to take out. Something added and taken back before it got here does neither. */
export function added(list, now) {
  const ok = x => x && /^\d{4}-\d\d-\d\d$/.test(x.date || '') && x.date <= now && x.date >= addDays(now, -14) && +x.at > 0, l = (Array.isArray(list) ? list : []).filter(ok), out = {};
  for (const k of ['eat', 'did']) { const mine = l.filter(x => x.k === k && typeof x.id === 'string' && x.id), off = mine.filter(x => x.off), on = mine.filter(x => !x.off), same = (a, b) => a.id === b.id && a.at === b.at; out[k] = on.filter(x => !off.some(y => same(x, y))); out[k + 'Off'] = off.filter(y => !on.some(x => same(x, y))); }
  out.said = l.filter(x => x.k === 'say' && typeof x.t === 'string' && x.t.trim()).map(x => ({ t: x.t.trim().slice(0, 300), m: SLOTS.includes(x.m) ? x.m : 's', date: x.date, at: +x.at })); return out;
}
