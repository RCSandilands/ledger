// What a run of nights says: usual bedtime, how steady it is, and whether last night was short for this person.
import { addDays, toDay } from './dates.js';
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null, sd = l => { const m = mean(l); return Math.sqrt(mean(l.map(v => (v - m) ** 2))); };
/** Minutes from midnight as a clock time. Minus 45 is 23:15. */
export const clockOf = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const span = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? m % 60 ? `${h} h ${m % 60} min` : `${h} h` : `${m} min`; };
export const nightList = (days, from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) if (days[d]?.sleep) out.push(days[d]); return out; };
/** Averages for the nights given. Bedtimes need a watch, so they can be missing. */
export function habits(list) {
  const t = list.filter(d => d.night), st = t.filter(d => d.night.st), free = d => (toDay(d.date) + 3) % 7 >= 5, bed = mean(t.map(d => d.night.on)), wake = mean(t.map(d => d.night.off)), a = t.filter(free), b = t.filter(d => !free(d)), mid = l => mean(l.map(d => (d.night.on + d.night.off) / 2));
  return { n: list.length, hours: mean(list.map(d => d.sleep)), timed: t.length, bed, wake, spread: t.length >= 5 ? sd(t.map(d => d.night.on)) : null, shift: a.length >= 2 && b.length >= 4 ? mid(a) - mid(b) : null, stages: st.length ? [0, 1, 2, 3].map(k => mean(st.map(d => d.night.st[k]))) : null, wakes: mean(t.filter(d => d.night.sg).map(d => d.night.sg.filter((s, i, l) => !s[0] && i && i < l.length - 1 && s[2] >= 5).length)) };
}
/** Plain words on how steady bedtimes are. */
export const steady = s => s == null ? null : s <= 30 ? 'Very steady' : s <= 60 ? 'Fairly steady' : 'Up and down';
/** Last night against this person's own usual. Quiet unless it was clearly short. */
export function shortNight(days, now) {
  const d = days[now]; if (!d?.sleep) return null; const l = nightList(days, addDays(now, -28), addDays(now, -1)), usual = l.length >= 7 ? mean(l.map(x => x.sleep)) : null; return d.sleep < 5.5 || (usual && d.sleep < 6.5 && usual - d.sleep >= 1.25) ? { hours: d.sleep, usual } : null;
}
/** Heart rate at rest for each day it is known. `kind` says which reading it is, as the two are not the same thing. */
export function heart(days, from, to) {
  const l = []; for (let d = from; d <= to; d = addDays(d, 1)) if (days[d]) l.push(days[d]); const rest = l.filter(d => d.rhr), kind = rest.length ? 'rhr' : 'nhr', use = l.filter(d => d[kind]).map(d => ({ date: d.date, v: d[kind] })), last = use.at(-1), base = use.filter(d => d !== last).slice(-28);
  return { kind, name: kind === 'rhr' ? 'Resting heart rate' : 'Heart rate asleep', list: use, last, usual: base.length >= 7 ? mean(base.map(d => d.v)) : null, hrv: l.filter(d => d.hrv).map(d => ({ date: d.date, v: d.hrv })) };
}
