// Making a session longer or shorter, and changing how many rounds or repeats it has.
import { estimate, itemAt, inWeek } from './plan.js';
import { blocksOf } from './blocks.js';

export const LENGTHS = [30, 45, 60, 75, 90], MOST_ROUNDS = 8;
/** The same dose with another number of sets. Sets that climb in weight lose the lightest first and gain at the heavy end. */
export const withSets = (q, n) => !q.reps ? { ...q, sets: n } : (reps => ({ ...q, sets: n, reps, lo: Math.min(...reps), hi: Math.max(...reps) }))(n <= q.reps.length ? q.reps.slice(q.reps.length - n) : [...q.reps, ...Array(n - q.reps.length).fill(q.reps.at(-1))]);
const isLoop = b => b.l.length > 1 && b.l.every(i => i.fin), fixed = i => i.role || i.wk || i.mins;
export const canFit = items => items.length > 1 && !items.some(i => i.role || i.wk);
/** How many rounds the circuit has, or 0 without one. */
export const roundsOf = items => blocksOf(items).find(b => isLoop(b) || b.kind === 'circuit')?.l[0].sets || 0;
/** Fits a session to a time, a number of rounds, or both. Gives the new doses in the same order, with null for anything left out.
 *  Extra work goes on the lighter lifts and the circuit before the main lift, and comes off the same way. */
export function fitItems(items, { mins, rounds } = {}, { drop = false } = {}) {
  const B = blocksOf(items).map(b => ({ ...b, n: b.l[0].sets, loop: isLoop(b) || b.kind === 'circuit', still: b.l.some(fixed) })), now = () => B.flatMap(b => b.off ? [] : b.l.map(i => b.still || b.n === b.l[0].sets ? i : withSets(i, b.n))), time = () => estimate({ items: now() });
  const main = B.find(b => b.kind === 'main'), side = B.filter(b => b !== main && !b.loop && !b.still), loop = B.filter(b => b.loop && !b.still);
  if (rounds) for (const b of loop) b.n = Math.max(1, Math.min(MOST_ROUNDS, rounds)); const turn = rounds ? [] : loop;
  const step = (l, by, end) => { for (const b of l) { if (b.off || (by > 0 ? b.n >= end : b.n <= end)) continue; b.n += by; return b; } };
  if (mins) {
    const back = [...side].reverse(), tail = side.length ? side : loop;
    while (time() > mins) { const b = step(turn, -1, 3) || step(back, -1, 3) || step(turn, -1, 2) || step(back, -1, 2); if (b) continue; const out = drop && back.find(b => !b.off && !b.l.some(i => i.mine) && side.filter(q => !q.off).length > 1); if (out) { out.off = true; continue; } if (!step(main ? [main] : [], -1, 3) && !step(main ? [main] : [], -1, 2)) break; }
    const full = new Set(); while (time() < mins) { const open = l => l.filter(b => !full.has(b)), b = step(open(side), 1, 4) || step(open(turn), 1, 4) || step(open(turn), 1, 5) || step(open(tail), 1, 5) || step(open(turn), 1, 6) || step(open(main ? [main] : []), 1, 6); if (!b) break; if (time() > mins) { b.n--; full.add(b); } }
  }
  return B.flatMap(b => b.l.map(i => b.off ? null : b.still || b.n === b.l[0].sets ? i : withSets(i, b.n)));
}
/** Changes one week of a session that has its weeks written out, or the whole session when it has not. `own` marks a choice someone made, which an easier week leaves alone. */
export function fitDay(day, w, want, { drop = false, own = false } = {}) {
  const at = day.items.map((it, n) => ({ it, n })).filter(x => inWeek(x.it, w)), doses = fitItems(at.map(x => ({ ...itemAt(x.it, w), ...(x.it.mine && { mine: true }) })), want, { drop }), items = [...day.items], put = (q, v) => { const { reps, ...rest } = q; return { ...rest, sets: v.sets, lo: v.lo, hi: v.hi, ...(v.reps && { reps: v.reps }), ...(own && { own: true }) }; };
  at.forEach(({ it, n }, k) => { const v = doses[k]; if (it.mins || it.wk || it.role) return; items[n] = it.ph ? { ...it, ph: it.ph.flatMap(q => w < q.from || w > q.to ? [q] : v ? [put(q, v)] : []) } : v ? put(it, v) : it; });
  return { ...day, items: items.filter(i => !i.ph || i.ph.length) };
}

/* ---------- runs, and anything else timed ---------- */
const PART = /([A-Z])([\d.]+)/g, REP = /^(.*?)\(([^)]*)\)x(\d+)(.*)$/, sum = s => [...s.matchAll(PART)].reduce((a, m) => a + +m[2], 0);
export const runMins = s => { const m = REP.exec(s); return m ? sum(m[1]) + sum(m[2]) * m[3] + sum(m[4]) : sum(s); };
/** What can be changed about a run: the number of repeats, or the minutes. */
export function runKnob(s) { const m = REP.exec(s); if (m) return { k: 'reps', v: +m[3], min: 2, max: Math.max(+m[3], Math.min(20, +m[3] + Math.max(2, Math.floor(30 / sum(m[2]))))) }; const v = Math.round(sum(s)); return { k: 'mins', v, min: Math.min(v, 15), max: v + 30, step: 5 }; }
export function stretch(s, f) {
  const m = REP.exec(s); if (m) return f?.reps ? `${m[1]}(${m[2]})x${f.reps}${m[4]}` : s; if (!f?.mins) return s;
  const l = [...s.matchAll(PART)], big = l.reduce((a, q) => +q[2] > +a[2] ? q : a), v = Math.max(5, Math.round((+big[2] + f.mins - sum(s)) * 2) / 2); return s.slice(0, big.index) + big[1] + v + s.slice(big.index + big[0].length);
}
/** A list of steps as one lap and how many times it is done. */
export function lapsOf(steps) { const k = steps.map(s => JSON.stringify(s)); for (let u = 1; u <= k.length; u++) if (k.length % u === 0 && k.every((x, i) => x === k[i % u])) return { lap: steps.slice(0, u), n: k.length / u }; }
const WORD = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'], COUNT = /^(One|Two|Three|Four|Five|Six|\d+) (times round|rounds)/;
export const lapWords = (t, n) => t?.replace(COUNT, (_, __, what) => n === 1 ? what === 'rounds' ? 'One round' : 'Once round' : `${WORD[n] || n} ${what}`);
export const lapKnob = steps => { const { lap, n } = lapsOf(steps), t = lap.reduce((a, s) => a + s.t, 0) / 60; return { k: 'laps', v: n, min: 1, max: n === 1 && t > 25 ? 1 : Math.max(n, Math.min(8, Math.floor(100 / t))) }; };
