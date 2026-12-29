// Everything done, by week, month or year, and by kind. Pure, so it can be tested.
import { addDays, weekStart, fromDay, toDay } from './dates.js';
import { kindOfWorkout } from './health.js';
export const SORT = { run: 'Runs', walk: 'Walks and hikes', bike: 'Rides', swim: 'Swims', gym: 'Gym', class: 'Classes', other: 'Other cardio' };
const OF = { run: 'run', tread: 'run', walk: 'walk', hike: 'walk', bike: 'bike', spin: 'bike', swim: 'swim', strength: 'gym', row: 'other', ell: 'other', stair: 'other' };
/** One line for each workout: {id, date, k, secs, km, hr, kcal, up}. */
export function lines(workouts) {
  return workouts.map(w => { const sets = w.entries.flatMap(e => e.sets), t = sets.reduce((a, s) => a + (s.t || 0), 0), all = w.start && w.end ? (w.end - w.start) / 1000 : 0, km = sets.reduce((a, s) => a + (s.d || 0), 0), k = w.cls ? 'class' : OF[kindOfWorkout(w)] || 'other', b = w.pulse?.c.filter(Boolean) || [];
    return { id: w.id, date: w.date, k, secs: Math.round(w.run?.secs || (k !== 'gym' && t) || (all > 0 && all < 36e3 ? all : t)), km, hr: b.length ? b.reduce((a, c) => a + c, 0) / b.length : 0, kcal: w.pulse?.kcal || 0, up: w.run?.up ?? w.track?.up ?? 0 }; });
}
export const kinds = l => Object.keys(SORT).filter(k => l.some(x => x.k === k));
export const sum = l => { const secs = l.reduce((a, x) => a + x.secs, 0), far = l.filter(x => x.km && x.secs), km = far.reduce((a, x) => a + x.km, 0), h = l.filter(x => x.hr && x.secs), hs = h.reduce((a, x) => a + x.secs, 0); return { n: l.length, secs, km, kcal: l.reduce((a, x) => a + x.kcal, 0), up: l.reduce((a, x) => a + x.up, 0), pace: km ? far.reduce((a, x) => a + x.secs, 0) / km : 0, hr: hs ? h.reduce((a, x) => a + x.hr * x.secs, 0) / hs : 0 }; };
const month = (d, n) => { const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n; return `${y + Math.floor(m / 12)}-${String((m % 12 + 12) % 12 + 1).padStart(2, '0')}-01`; };
/** The start and end of the week, month or year a date is in, moved on by n of them. */
export function range(by, date, n = 0) {
  if (by === 'week') { const a = addDays(weekStart(date), n * 7); return [a, addDays(a, 6)]; } if (by === 'month') { const a = month(date, n); return [a, addDays(month(a, 1), -1)]; } if (by === 'year') { const y = +date.slice(0, 4) + n; return [`${y}-01-01`, `${y}-12-31`]; } return null;
}
/** Bars for a period: days for a week or month, months for a year, years for all of it. Each {from, to, ...sum}. */
export function bars(l, by, from, to) {
  const out = []; if (by === 'all') { for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) out.push([`${y}-01-01`, `${y}-12-31`]); } else if (by === 'year') for (let m = 0; m < 12; m++) { const a = month(from, m); out.push([a, addDays(month(a, 1), -1)]); } else for (let d = toDay(from); d <= toDay(to); d++) out.push([fromDay(d), fromDay(d)]);
  return out.map(([a, b]) => ({ from: a, to: b, ...sum(l.filter(x => x.date >= a && x.date <= b)) }));
}
