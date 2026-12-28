// The order of a workout when it is taken one step at a time: warm-up, then every set, with supersets and circuits in turn.
import { chain } from './coach.js';
export const keyOf = s => s.k === 'warm' ? `w${s.p.ex}` : `${s.e.id}:${s.i}`;
export function steps(w) {
  const out = []; if (w.prep?.length && !w.prep.off) for (const p of w.prep) out.push({ k: 'warm', p, done: !!p.done });
  for (let n = 0; n < w.entries.length;) {
    const run = chain(w.entries, n), sets = run.map(e => ({ e, warm: e.sets.flatMap((s, i) => s.warm ? [i] : []), work: e.sets.flatMap((s, i) => s.warm ? [] : [i]) })), rounds = Math.max(0, ...sets.map(x => x.work.length));
    for (const x of sets) x.warm.forEach((i, j) => out.push({ k: 'set', e: x.e, i, run, warm: true, no: j + 1, of: x.warm.length, done: !!x.e.sets[i].done }));
    for (let r = 0; r < rounds; r++) for (const x of sets) if (r < x.work.length) out.push({ k: 'set', e: x.e, i: x.work[r], run, no: r + 1, of: x.work.length, done: !!x.e.sets[x.work[r]].done });
    n += run.length;
  }
  const passed = new Set(w.passed || []); return out.map(s => ({ ...s, passed: !s.done && passed.has(keyOf(s)) }));
}
/** What to do now, and what follows it. Both are null at the end. */
export function standing(w) { const l = steps(w), open = l.filter(s => !s.done && !s.passed); return { list: l, now: open[0] || null, next: open[1] || null, n: l.filter(s => s.done || s.passed).length, passed: l.filter(s => s.passed).length }; }
/** The same, but led by the exercise someone has open on the workout page, which need not be the first one left. */
export function facing(w) {
  const st = standing(w), e = !w.guide && w.open && w.entries.find(q => q.id === w.open); if (!e) return st; const run = chain(w.entries, w.entries.indexOf(e)), left = st.list.filter(s => !s.done), at = left.findIndex(s => s.k === 'set' && run.some(q => q.id === s.e.id));
  return at < 0 ? st : { ...st, now: left[at], next: left[at + 1] || left.find(s => s.k === 'set' && s !== left[at]) || null };
}
/** The step before this one, to go back to. */
export function before(w) { const { list, now } = standing(w), at = now ? list.findIndex(s => keyOf(s) === keyOf(now)) : list.length; for (let i = at - 1; i >= 0; i--) if (list[i].done || list[i].passed) return list[i]; return null; }
export const placeText = s => s.k === 'warm' ? 'Warm-up' : `${s.warm ? 'Warm-up set' : s.run.length > 1 ? s.run.length > 2 ? 'Circuit, round' : 'Superset, round' : 'Set'} ${s.no} of ${s.of}`;
