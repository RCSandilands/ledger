// What Ledger adds to Health Connect, and what a heart rate trace says about a workout. Pure, so it can be tested.
import { iso, addDays } from './dates.js';
import { totals, mealName, MEALS } from './food.js';
import { classById } from './classes.js';
import { exerciseId } from './muscles.js';
export const GIVES = [['workouts', 'Workouts', 'Gym sessions, classes and runs you log or time in Ledger'], ['weight', 'Weight', 'Weigh-ins you type in'], ['water', 'Water', 'A total for each day'], ['food', 'Food', 'Energy and nutrients for each meal']];
const KINDS = Object.fromEntries(Object.entries({ run: 'Running (Outdoor)', tread: 'Running (Treadmill)', walk: 'Walking', hike: 'Hiking', bike: 'Cycling (Outdoor)', spin: 'Stationary Bike', ell: 'Elliptical Trainer', row: 'Rowing Machine', stair: 'Stair Climber', swim: 'Swimming' }).map(([k, n]) => [exerciseId(n), k]));
/** What kind of session Health Connect should call it. */
export function kindOfWorkout(w) {
  if (w.cls) { const k = classById(w.cls)?.kind; return k === 'sweat' ? 'hiit' : k === 'move' ? 'stretch' : k === 'low' ? 'pilates' : 'other'; }
  const l = w.entries.map(e => KINDS[e.ex]); return l.length && l.every(k => k && k === l[0]) ? l[0] : 'strength';
}
const at = (date, h) => new Date(`${date}T${String(h).padStart(2, '0')}:00:00`).getTime(), r1 = v => Math.round(v * 10) / 10, HOUR = { b: 8, l: 13, d: 19, s: 16 }, MIN = 6e4;
/** Everything Ledger holds from `from` on, of the kinds switched on. Nothing that came from a watch is sent back. */
export function outgoing(S, on, from, now = Date.now(), title = w => w.name || 'Workout') {
  const out = [], day = iso(new Date(now)), rec = (k, id, s, e, v) => { e = Math.min(e, now); s = Math.min(s, e - MIN); out.push({ k, id, s, e, off: -new Date(s).getTimezoneOffset(), ...v }); };
  if (on.workouts) for (const w of S.workouts) if (w.date >= from && !w.watch && w.start && w.end - w.start >= MIN && w.end - w.start < 864e5 && w.end <= now) { const km = w.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.d || 0), 0), 0); rec('workouts', 'w-' + w.id, w.start, w.end, { type: kindOfWorkout(w), name: title(w), ...(km > 0 && { km: Math.round(km * 1000) / 1000 }) }); }
  if (on.weight) for (const b of S.bodyweight) if (b.date >= from && b.date <= day && !b.src) rec('weight', 'kg-' + b.date, at(b.date, 8), at(b.date, 8) + MIN, { kg: b.v });
  if (on.water) for (const d of Object.values(S.days)) if (d.date >= from && d.date <= day && d.water > 0) rec('water', 'ml-' + d.date, at(d.date, 7), at(d.date, 21), { ml: d.water });
  if (on.food) for (const d of Object.values(S.diary)) if (d.date >= from && d.date <= day) for (const [m] of MEALS) { const l = d.items.filter(i => i.meal === m && i.f?.per && !i.from); if (!l.length) continue; const [kcal, fat, sat, carb, sug, fib, prot, salt] = totals(l).map(r1); rec('food', `f-${d.date}-${m}`, at(d.date, HOUR[m]), at(d.date, HOUR[m]) + 20 * MIN, { meal: m, name: mealName(m), kcal, fat, sat, carb, sug, fib, prot, sodium: Math.round(totals(l)[7] / 2.5 * 1000) / 1000 }); }
  return out;
}
// Meals and water have no exact time, so theirs is left out: today's would otherwise look changed every minute.
const mark = o => { const { id, off, s, e, ...v } = o; return JSON.stringify(o.k === 'workouts' ? { ...v, s, e } : v); };
/** What to send now, given what was sent before: {id: [kind, mark]}. Things that aged out of the window are left where they are. */
export function changes(list, sent, from, on) {
  const now = new Map(list.map(o => [o.id, o])), put = list.filter(o => sent[o.id]?.[1] !== mark(o)), dateOf = id => /\d{4}-\d\d-\d\d/.exec(id)?.[0];
  const gone = Object.entries(sent).filter(([id, [k, , d]]) => on[k] && !now.has(id) && (d || dateOf(id) || '') >= from).map(([id, [k]]) => [k, id]);
  return { put, gone };
}
/** Workouts sent in the last two days, which a watch may have added its own record of since. */
export const recheck = (list, put, now = Date.now()) => list.filter(o => o.k === 'workouts' && o.e > now - 1728e5 && !put.includes(o)).map(({ id, s, e }) => ({ id, s, e }));
export function sentAfter(sent, put, gone, from) {
  const o = { ...sent }; for (const [, id] of gone) delete o[id]; for (const x of put) o[x.id] = [x.k, mark(x), iso(new Date(x.s))];
  for (const id in o) if ((o[id][2] || '') < addDays(from, -1)) delete o[id]; return o;
}
/* ---------- heart rate in a workout ---------- */
export const ZONES = [['Very light', '#5B4A9E', .5], ['Light', '#7A68C9', .6], ['Moderate', '#9085E9', .7], ['Hard', '#B1A8F2', .8], ['Very hard', '#DAD5FB', .9]];
/** The usual estimate from age (Tanaka, 2001), which can be 10 or more beats out either way, or a figure of the person's own. */
export function topRate(p, year = new Date().getFullYear()) { if (p.topRate > 120) return { v: p.topRate, own: true }; const age = p.body?.born ? year - p.body.born : 0; return age >= 14 && age < 100 ? { v: Math.round(208 - .7 * age), own: false } : null; }
export const zoneOf = (bpm, top) => { const f = bpm / top; return f < .5 ? -1 : f < .6 ? 0 : f < .7 ? 1 : f < .8 ? 2 : f < .9 ? 3 : 4; };
/** Watches often measure once a minute. Gaps of up to a minute and a half are joined up, and longer ones stay as gaps. */
export function joined(p) {
  const c = [...p.c], most = Math.max(1, Math.round(90 / p.step)); let l = -1;
  for (let i = 0; i <= c.length; i++) { if (i < c.length && !p.c[i]) continue; const n = i - l - 1; if (n && n <= most) for (let j = l + 1; j < i; j++) { const a = p.c[l], b = p.c[i]; c[j] = a && b ? Math.round(a + (b - a) * (j - l) / (i - l)) : a || b || 0; } l = i; }
  return { ...p, c };
}
/** pulse: {c: [bpm or 0], step (seconds), top, kcal, src}. Seconds in each zone, the average, and how much of the time was seen. */
export function pulseSums(p, top) {
  const z = [0, 0, 0, 0, 0], seen = p.c.filter(Boolean); if (top) for (const v of seen) { const k = zoneOf(v, top); if (k >= 0) z[k] += p.step; }
  return { avg: seen.length ? Math.round(seen.reduce((a, b) => a + b, 0) / seen.length) : 0, z, seen: seen.length / p.c.length, below: top ? seen.filter(v => zoneOf(v, top) < 0).length * p.step : 0 };
}
/** Beats lost in the first minute after the hardest point, if the trace goes on that long. */
export function drop(p) { const i = p.c.lastIndexOf(Math.max(...p.c)), j = i + Math.round(60 / p.step); return p.step <= 60 && p.c[i] && p.c[j] ? Math.max(0, p.c[i] - p.c[j]) : null; }
