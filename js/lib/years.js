// Everything measured, from the first day to today, put into days, weeks or months so any length can be read.
import { addDays, daysBetween, weekStart } from './dates.js';
import { MEASURES, readings } from './comp.js';
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
/** [key, name, bars from zero or a line] */
const DAILY = [['sleep', 'Sleep', true], ['steps', 'Steps', true], ['rhr', 'Resting heart rate'], ['nhr', 'Heart rate asleep'], ['hrv', 'Heart rate variability'], ['vo2', 'VO2 max'], ['spo2', 'Blood oxygen'], ['br', 'Breathing rate'], ['act', 'Active energy', true], ['burn', 'Energy used', true], ['floors', 'Floors', true], ['water', 'Water', true], ['mood', 'Mood', true]];
export const KINDS = [...DAILY.slice(0, 2), ['kg', 'Weight'], ...DAILY.slice(2), ...MEASURES.filter(m => m[0] !== 'kg').map(m => [m[0], m[1]])];
const BODY = new Set(MEASURES.map(m => m[0]));
export function all(S, k, now) {
  if (BODY.has(k)) return readings(S, k, '0', now);
  return Object.values(S.days).filter(d => d[k] > 0 && d.date <= now).map(d => ({ date: d.date, v: d[k] })).sort((a, b) => a.date < b.date ? -1 : 1);
}
/** The measures there is something to show for. */
export const have = (S, now) => { const seen = new Set(); for (const d of Object.values(S.days)) if (d.date <= now) for (const k in d) if (d[k] > 0) seen.add(k); if (S.bodyweight.length) seen.add('kg'); for (const k of ['fatkg', 'lean', 'bmi']) if ((k === 'bmi' || seen.has('fat')) && readings(S, k).length) seen.add(k); return KINDS.filter(([k]) => seen.has(k)); };
const nextMonth = d => { const y = +d.slice(0, 4), m = +d.slice(5, 7); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`; };
/** Averages for each day, week or month between two dates, empty ones included. */
export function grouped(list, from, to) {
  const n = daysBetween(from, to) + 1, by = n <= 95 ? 'day' : n <= 400 ? 'week' : 'month', out = []; let i = 0; while (i < list.length && list[i].date < from) i++;
  for (let a = by === 'day' ? from : by === 'week' ? weekStart(from) : from.slice(0, 8) + '01'; a <= to;) {
    const b = by === 'day' ? addDays(a, 1) : by === 'week' ? addDays(a, 7) : nextMonth(a), vs = []; while (i < list.length && list[i].date < b && list[i].date <= to) vs.push(list[i++].v);
    out.push({ from: a, to: addDays(b, -1) > to ? to : addDays(b, -1), v: vs.length ? mean(vs) : null, n: vs.length }); a = b;
  }
  return { by, rows: out };
}
/** The average of each year with a reading, newest first. */
export function years(list) { const m = new Map(); for (const x of list) { const y = x.date.slice(0, 4); (m.get(y) || m.set(y, []).get(y)).push(x.v); } return [...m].map(([y, l]) => ({ y, v: mean(l), n: l.length })).reverse(); }
