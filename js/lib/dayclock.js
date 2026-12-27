// One day laid out by the hour: asleep, training, eating, and what a watch recorded in between.
import { iso, addDays } from './dates.js';
import { totals, MEALS, mealName } from './food.js';
const USUAL = { b: 480, l: 780, s: 930, d: 1110 }, WHEN = { b: [240, 690], l: [660, 960], s: [0, 1440], d: [960, 1430] };
const minute = ms => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
/** When a food was logged, in minutes of that day. Each entry's name begins with the moment it was made. Null when it was filled in on another day. */
export function loggedAt(id, date) { const t = parseInt(String(id || '').slice(0, 8), 36); if (!(t > 1.5e12 && t < 4e12) || iso(new Date(t)) !== date) return null; return minute(t); }
/** When one thing was had: the minute it was logged if that fits its meal, otherwise the usual hour of that meal. */
export function whenOf(i, date) { const t = loggedAt(i.id, date), w = WHEN[i.meal]; return t == null || (w && (t < w[0] || t > w[1])) ? USUAL[i.meal] ?? 780 : t; }
/** Each meal with a time. One filled in much later sits at its usual hour and is marked as a guess. */
export function mealsOf(items, date) {
  const out = []; for (const [m] of MEALS) { const l = items.filter(i => i.meal === m); if (!l.length) continue; const groups = [];
    for (const i of l) { let t = loggedAt(i.id, date); if (t != null && (t < WHEN[m][0] || t > WHEN[m][1])) t = null; const g = groups.find(g => g.t === t || (t != null && g.t != null && Math.abs(g.t - t) < 45)); if (g) g.l.push(i); else groups.push({ t, l: [i] }); }
    for (const g of groups) { const n = totals(g.l); out.push({ m, name: mealName(m), at: g.t ?? USUAL[m], guess: g.t == null, kcal: n[0], prot: n[6], foods: g.l.map(i => i.f.name) }); } }
  return out.sort((a, b) => a.at - b.at);
}
/** Everything with a time on it. Minutes run from midnight to 1440. */
export function dayParts(S, date) {
  const d = S.days[date] || {}, next = S.days[addDays(date, 1)]?.night, sleep = [], n = d.night;
  if (n) { const segs = n.sg ? n.sg.map(([k, a, l]) => [k, n.on + a, n.on + a + l]) : [[null, n.on, n.off]]; for (const [k, a, b] of segs) if (b > 0) sleep.push({ k, a: Math.max(0, a), b }); }
  if (next && next.on < 0) { const segs = next.sg ? next.sg.map(([k, a, l]) => [k, next.on + a, next.on + a + l]) : [[null, next.on, next.off]]; for (const [k, a, b] of segs) if (a < 0) sleep.push({ k, a: 1440 + a, b: Math.min(1440, 1440 + b), eve: true }); }
  const day = S.workouts.filter(w => w.date === date), timed = w => w.start && w.end > w.start && iso(new Date(w.start)) === date;
  const work = day.filter(timed).map(w => { const a = minute(w.start); return { w, a, b: Math.min(1440, Math.max(a + 5, a + Math.round((w.end - w.start) / 6e4))) }; }).sort((x, y) => x.a - y.a);
  const beats = work.flatMap(({ w, a }) => w.pulse?.step ? w.pulse.c.map((v, i) => [a + i * w.pulse.step / 60, v]).filter(p => p[1] && p[0] < 1440) : []);
  return { date, d, sleep, work, loose: day.filter(w => !timed(w)), meals: mealsOf(S.diary[date]?.items || [], date), beats };
}
/** What was going on at a minute of the day, the most telling thing first. */
export function atMinute(p, m) {
  const w = p.work.find(x => m >= x.a && m <= x.b); if (w) return { is: 'work', w: w.w }; const s = p.sleep.find(x => m >= x.a && m < x.b); if (s) return { is: 'sleep', k: s.k };
  const e = p.meals.reduce((a, x) => Math.abs(x.at - m) <= 20 && (!a || Math.abs(x.at - m) < Math.abs(a.at - m)) ? x : a, null); if (e) return { is: 'meal', e };
  const wake = Math.max(0, ...p.sleep.filter(x => !x.eve).map(x => x.b)), bed = Math.min(1440, ...p.sleep.filter(x => x.eve).map(x => x.a)); return { is: 'awake', up: wake && m >= wake ? m - wake : null, left: bed < 1440 && m <= bed ? bed - m : null };
}
/** Days that have anything with a time on it. */
export const anything = (S, date) => { const d = S.days[date]; return !!(d?.night || d?.steps || d?.sleep || S.diary[date]?.items?.length || S.workouts.some(w => w.date === date)); };
