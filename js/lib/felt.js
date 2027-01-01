// How hard a workout felt, from 1 to 5, and matching what was said on the watch to the workout it was about. Pure, so it can be tested.
import { addDays } from './dates.js';
/** The same words as on the watch. */
export const EFFORT = [[1, 'Very easy', 'You could have gone all day'], [2, 'Easy', 'You could chat all the way'], [3, 'Moderate', 'You could say a few words'], [4, 'Hard', 'Talking was a struggle'], [5, 'All out', 'You had nothing left']];
const AS = { w: 'wr-', g: 'wg-', d: 'wd-' }, MIN = 6e4;
/** The workout a tap is about: by its name, or the one that was under way then, where the watch's recording was folded into another. */
export function about(t, workouts) {
  const id = AS[t.id[0]] + t.id.slice(1), ms = +t.id.slice(1); return workouts.find(w => w.id === id) || (t.id[0] === 'd' ? null : workouts.find(w => w.start && w.end && ms >= w.start - 15 * MIN && ms <= w.end)) || null;
}
/** Gives { put: workouts with their new figure, wait: those whose workout is not here yet }. The last thing said wins, and one that never finds its workout is let go after two weeks. */
export function settleFelt(list, workouts, now) {
  const last = new Map(list.map(t => [t.id, t])), put = new Map(), wait = [];
  for (const t of last.values()) { const w = about(t, workouts); if (w) { const { felt, ...x } = w; put.set(w.id, t.v ? { ...x, felt: t.v } : x); } else if (t.date >= addDays(now, t.id[0] === 'd' ? -2 : -14)) wait.push(t); }
  return { put: [...put.values()], wait };
}
/** The average of what was said in the last `n` days, or null with fewer than three. */
export function lately(workouts, now, n = 14) { const l = workouts.filter(w => w.felt && w.date > addDays(now, -n) && w.date <= now); return l.length < 3 ? null : { v: l.reduce((a, w) => a + w.felt, 0) / l.length, n: l.length }; }
