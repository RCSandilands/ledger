// Period log. Facts from what was written down: no fertility guesses, and never a promise about a date.
import { addDays, daysBetween } from './dates.js';
export const FLOW = [[1, 'Light'], [2, 'Medium'], [3, 'Heavy']];
export const SIGNS = [['cramps', 'Cramps'], ['tired', 'Tired'], ['head', 'Headache'], ['sore', 'Sore breasts'], ['bloat', 'Bloated'], ['skin', 'Spots'], ['low', 'Low mood'], ['crave', 'Cravings'], ['back', 'Backache'], ['sleep', 'Poor sleep']];
/** Periods from the days marked. A gap of up to two unmarked days still counts as the same one. */
export function periods(days) {
  const l = Object.values(days).filter(d => d.flow).map(d => d.date).sort(), out = [];
  for (const d of l) { const p = out.at(-1); if (p && daysBetween(p.to, d) <= 3) { p.to = d; p.n++; } else out.push({ from: d, to: d, n: 1 }); }
  return out.map(p => ({ ...p, len: daysBetween(p.from, p.to) + 1 }));
}
const mid = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 : null; };
/** Start to start. Anything under 15 or over 90 days is more likely a missed entry, so it is left out of the sums. */
export function cycles(ps) { return ps.slice(1).map((p, i) => ({ from: ps[i].from, len: daysBetween(ps[i].from, p.from), period: ps[i].len })).map(c => ({ ...c, odd: c.len < 15 || c.len > 90 })); }
/** Where things stand, with a likely window for the next period once two full cycles are known. */
export function standing(days, now) {
  const ps = periods(Object.fromEntries(Object.entries(days).filter(([d]) => d <= now))), last = ps.at(-1), all = cycles(ps), good = all.filter(c => !c.odd).slice(-6);
  if (!last) return { ps, all, last: null, next: null };
  const day = daysBetween(last.from, now) + 1, typical = good.length ? Math.round(mid(good.map(c => c.len))) : null, lens = good.map(c => c.len);
  let next = null; if (good.length >= 2) { const spread = Math.max(2, Math.ceil((Math.max(...lens) - Math.min(...lens)) / 2)), at = addDays(last.from, typical); next = { from: addDays(at, -spread), at, to: addDays(at, spread), late: Math.max(0, daysBetween(addDays(at, spread), now)) }; }
  return { ps, all, last, day, on: daysBetween(last.to, now) <= 1, typical, period: Math.round(mid(ps.slice(0, -1).slice(-6).map(p => p.len)) || last.len), range: lens.length > 1 ? [Math.min(...lens), Math.max(...lens)] : null, next };
}
/** How mood, sleep and training compared in each quarter of past cycles. Only once there is enough to be worth showing. */
export function byQuarter(days, workouts, all) {
  const good = all.filter(c => !c.odd); if (good.length < 2) return null;
  const Q = Array.from({ length: 4 }, () => ({ mood: [], sleep: [], days: 0, trained: 0 })), on = new Set(workouts.map(w => w.date));
  for (const c of good.slice(-12)) for (let i = 0; i < c.len; i++) { const date = addDays(c.from, i), q = Q[Math.min(3, Math.floor(i / c.len * 4))], d = days[date]; q.days++; if (on.has(date)) q.trained++; if (d?.mood) q.mood.push(d.mood); if (d?.sleep) q.sleep.push(d.sleep); }
  const avg = l => l.length >= 4 ? l.reduce((a, b) => a + b, 0) / l.length : null;
  return Q.map((q, i) => ({ name: ['First week or so', 'Second', 'Third', 'Last week or so'][i], mood: avg(q.mood), sleep: avg(q.sleep), train: q.trained / q.days * 7 }));
}
/** The signs marked most, with how many of the logged cycles they showed up in. */
export function common(days, ps) { const n = {}; for (const d of Object.values(days)) for (const s of d.signs || []) n[s] = (n[s] || 0) + 1; return SIGNS.filter(([k]) => n[k]).map(([k, t]) => ({ k, t, n: n[k] })).sort((a, b) => b.n - a.n).slice(0, 5); }
