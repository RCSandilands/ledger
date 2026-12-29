// Race simulations side by side: what each station and each kilometre took, what they point to on the day, and where the time is.
import { STATIONS, splits, predict } from './events.js';
const RUN = /^running/, mean = l => l.reduce((a, b) => a + b, 0) / l.length;
/** One simulation: seconds a kilometre for each run, and each station as if it had been done in full. Null when it is not one. */
export function simOf(w) {
  const st = {}, runs = [];
  for (const e of w.entries) { const s = STATIONS.find(x => x.ex === e.ex);
    if (s) { const l = e.sets.filter(q => q.t > 5).map(q => { const part = s.d ? q.d / s.d : q.r / s.r; return part > .04 && part <= 1.5 ? predict(q.t, part, 1) : 0; }).filter(Boolean); if (l.length) st[s.k] = Math.round(mean(l)); }
    else if (RUN.test(e.ex)) for (const q of e.sets) if (q.t > 20 && q.d >= .2) { const pace = q.t / q.d; if (pace > 150 && pace < 720) runs.push(Math.round(pace)); } }
  return Object.keys(st).length > 1 && runs.length ? { id: w.id, date: w.date, name: w.name, with: w.with, secs: Math.round((w.end - w.start) / 1000), st, runs, run: Math.round(mean(runs)) } : null;
}
export const simsOf = workouts => workouts.filter(w => w.entries.length > 2 && !w.wrist).map(simOf).filter(Boolean).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
/** A finish time from what is known so far. Stations not tried yet are taken to be as quick, for someone, as the ones that were. */
export function likely(run, st) {
  const had = STATIONS.filter(s => st[s.k]), k = had.length ? had.reduce((a, s) => a + st[s.k], 0) / had.reduce((a, s) => a + s.avg, 0) : 1, all = STATIONS.reduce((a, s) => a + (st[s.k] || s.avg * k), 0); return Math.round((run * 8 + all) / (1 - .075));
}
/** Everything the page shows. Each point on the line uses the latest time for each station up to then. */
export function overview(workouts, goal = 5700, run) {
  const l = simsOf(workouts); if (!l.length) return null; const now = {}, line = []; for (const s of l) { Object.assign(now, s.st); line.push({ date: s.date, v: likely(s.run, now) }); }
  const T = splits(goal, run), rows = STATIONS.map((s, i) => { const seen = l.filter(x => x.st[s.k]).map(x => ({ date: x.date, v: x.st[s.k] })); return { k: s.k, n: s.n, ex: s.ex, want: T.stations[i], seen, last: seen.at(-1)?.v, was: seen.at(-2)?.v }; }), tried = rows.filter(r => r.last), slow = [...tried].sort((a, b) => b.last - b.want - (a.last - a.want)), L = l.at(-1);
  return { l, line, rows, run: { last: L.run, was: l.at(-2)?.run, want: T.run, runs: L.runs, fade: L.runs.length > 2 ? L.runs.at(-1) - L.runs[0] : 0 }, weak: slow.filter(r => r.last > r.want).slice(0, 2), left: rows.filter(r => !r.last), finish: line.at(-1).v, goal };
}
