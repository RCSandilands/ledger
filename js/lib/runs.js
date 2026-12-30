// What someone's runs, rides and rows add up to: best times over each distance, what those point to over others, and the pace to expect.
import { quickest } from './route.js';
import { predict, pacesFrom } from './events.js';
import { addDays, weekStart } from './dates.js';
export const MILE = 1.609344;
/** key: [name, exercises that count, distances as [km, name, short name]] */
export const SORTS = {
  run: ['Running', /^running/, [[1, '1 km', '1 km'], [MILE, '1 mile', '1 mile'], [5, '5 km', '5 km'], [10, '10 km', '10 km'], [21.0975, 'Half marathon', 'Half'], [42.195, 'Marathon', 'Marathon']], [130, 900]],
  ride: ['Cycling', /^(cycling|stationary bike)/, [[5, '5 km', '5 km'], [10, '10 km', '10 km'], [20, '20 km', '20 km'], [40, '40 km', '40 km'], [100, '100 km', '100 km']], [45, 600]],
  row: ['Rowing', /^rowing machine/, [[.5, '500 m', '500 m'], [1, '1,000 m', '1 km'], [2, '2,000 m', '2 km'], [5, '5,000 m', '5 km'], [10, '10,000 m', '10 km']], [80, 400]],
};
const keep = new WeakMap();
/** Every timed distance in one workout: [{ km, secs, track?, part? }]. Laps and planned parts count too, so a quick kilometre in the middle is not lost. */
export function efforts(w, sort = 'run') {
  const had = keep.get(w)?.[sort]; if (had) return had; const [, is, , [lo, hi]] = SORTS[sort], out = [], ok = (km, secs) => km > .09 && secs > 0 && secs / km >= lo && secs / km <= hi, es = w.entries.filter(e => is.test(e.ex)), one = es.length === 1 && w.entries.length === 1;
  if (es.length) {
    if (one && w.track?.m?.length > 2 && ok(w.track.km, w.track.m.at(-1))) out.push({ km: w.track.km, secs: w.track.m.at(-1), track: w.track }); else for (const e of es) for (const s of e.sets) if (ok(s.d, s.t)) out.push({ km: s.d, secs: s.t });
    if (one && sort === 'run') { for (const p of w.run?.parts || []) if (ok(p.m / 1000, p.s)) out.push({ km: p.m / 1000, secs: p.s, part: 1 }); for (const [s, m] of w.run?.laps || []) if (ok(m / 1000, s)) out.push({ km: m / 1000, secs: s, part: 1 }); if (w.test && ok(5, w.test)) out.push({ km: 5, secs: w.test, part: 1 }); }
  }
  keep.set(w, { ...keep.get(w), [sort]: out }); return out;
}
/** The quickest this workout covered a distance, or null. even: worked out from the average pace of something longer, as there is no route to look inside. */
export function over(w, km, sort = 'run') {
  let best = null; for (const e of efforts(w, sort)) { let s = null, even = false; if (e.track) s = quickest(e.track, km) || (e.km >= km * .99 ? Math.round(e.secs / e.km * km) : null); else if (e.km >= km * .99) { s = Math.round(e.secs / e.km * km); even = e.km > km * 1.04; } if (s && (!best || s < best.secs)) best = { secs: s, even }; } return best;
}
export const mine = (workouts, sort = 'run') => workouts.filter(w => efforts(w, sort).some(e => !e.part));
/** Each time a distance was covered, oldest first: [{ id, date, name, secs, even }] */
export const timesFor = (list, km, sort = 'run') => list.map(w => { const o = over(w, km, sort); return o && { id: w.id, date: w.date, start: w.start || 0, name: w.name, ...o }; }).filter(Boolean).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start);
export const quickestOf = l => l.reduce((a, x) => !a || x.secs < a.secs ? x : a, null);
/** The best over every distance that has been covered since a date. */
export const bests = (list, since = '', sort = 'run') => SORTS[sort][2].map(([km, name, short]) => ({ km, name, short, best: quickestOf(timesFor(list.filter(w => w.date >= since), km, sort)) }));
/** What recent running shows: the effort that points to the quickest 5 km, looking back 90 days, then a year. until leaves out that day and later. */
export function shape(list, now, until = '9999') {
  for (const days of [90, 365]) {
    let best = null; for (const w of list) if (w.date >= addDays(now, -days) && w.date < until) for (const e of efforts(w)) { if (e.km < 1.5) continue; const tries = e.track ? [5, 10, 21.0975].map(k => [k, quickest(e.track, k)]).filter(x => x[1]) : []; for (const [km, secs] of [[e.km, e.secs], ...tries]) { const t5 = predict(secs, km, 5); if (!best || t5 < best.t5) best = { t5, km, secs, id: w.id, date: w.date, days }; } }
    if (best) return best;
  } return null;
}
/** Times to expect over each distance. far: a long way past anything run lately, so it asks for training that has not been done. */
export const expected = (list, now) => { const s = shape(list, now); if (!s) return null; const long = Math.max(...list.filter(w => w.date >= addDays(now, -90)).flatMap(w => efforts(w).map(e => e.km)), s.km); return { from: s, rows: SORTS.run[2].map(([km, name, short]) => ({ km, name, short, secs: Math.round(predict(s.t5, 5, km)), far: km > long * 2.2 })) }; };
/** The speeds to train at: [key, name, what it is for, quick end, slow end], in seconds a kilometre. */
export function trainAt(t5) { const P = pacesFrom(t5); return [['E', 'Easy', 'Most of your running. You could chat', ...P.E], ['S', 'Steady', 'Comfortably hard, a few words at a time', ...P.S], ['F', 'Fast', 'Repeats of up to five minutes', ...P.F]]; }
/** How one run compares with what was expected on the day: { km, secs, best, slower, sort }. best is the time an all-out effort would have taken. */
export function against(w, list) {
  const e = efforts(w).find(x => !x.part); if (!e || e.km < 1.5 || w.entries.length > 1) return null; const s = shape(list.filter(x => x.id !== w.id), w.date, w.date); if (!s) return null;
  const best = Math.round(predict(s.t5, 5, e.km)), slower = e.secs / best - 1, k = s.t5 / 5, pace = e.secs / e.km; return { km: e.km, secs: e.secs, best, slower, pace, from: s, easy: [k * 1.25, k * 1.4], sort: slower <= 0 ? 'best' : slower < .04 ? 'race' : pace < k * 1.18 ? 'hard' : pace <= k * 1.45 ? 'easy' : 'gentle' };
}
/** Distance and time for each of the last n weeks, oldest first. */
export const weeksOf = (list, now, n = 12, sort = 'run') => { const by = new Map(), last = weekStart(now); for (const w of list) { const k = weekStart(w.date), q = by.get(k) || { km: 0, secs: 0, n: 0 }; for (const e of efforts(w, sort)) if (!e.part) { q.km += e.km; q.secs += e.secs; } q.n++; by.set(k, q); } return Array.from({ length: n }, (_, i) => { const k = addDays(last, -7 * (n - 1 - i)); return { week: k, ...(by.get(k) || { km: 0, secs: 0, n: 0 }) }; }); };
export const sumOf = (list, sort = 'run') => list.reduce((a, w) => { let km = 0; for (const e of efforts(w, sort)) if (!e.part) { km += e.km; a.secs += e.secs; } a.km += km; a.n++; a.long = Math.max(a.long, km); return a; }, { n: 0, km: 0, secs: 0, long: 0 });
