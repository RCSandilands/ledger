// Goals someone sets for themselves: reach a weight or a lift, add up to a distance, or keep a habit going.
import { addDays, daysBetween, toDay } from './dates.js';
import { all as readings } from './years.js';
import { rowsOf } from './ask.js';
import { weightTrend } from './well.js';
/** [key, name, how it is measured, icon, unit] */
export const KINDS = [['lift', 'Lift a weight', 'reach', 'dumbbell'], ['kg', 'Reach a weight', 'reach', 'scale'], ['run', 'Run a distance', 'total', 'run'], ['ride', 'Cycle a distance', 'total', 'bike'], ['days', 'Train a number of days', 'total', 'cal'], ['steps', 'Average daily steps', 'keep', 'steps'], ['sleep', 'Average sleep', 'keep', 'moon'], ['prot', 'Average protein', 'keep', 'food'], ['water', 'Average water', 'keep', 'drop']];
export const kindOf = k => KINDS.find(x => x[0] === k), wayOf = g => kindOf(g.k)[2];
const qOf = g => g.k === 'lift' ? { is: 'lift', ex: g.ex } : g.k === 'days' ? { is: 'train', k: 'days' } : { is: 'go', k: g.k, far: true }, mean = l => l.reduce((a, b) => a + b, 0) / l.length;
/** Where someone stands today, to start a goal from. Null when there is nothing on record. */
export function nowAt(k, ex, S, exMap, now) {
  if (k === 'kg') return weightTrend(S.bodyweight, now)?.now ?? S.bodyweight.at(-1)?.v ?? null; const way = kindOf(k)[2];
  if (k === 'lift') { const l = rowsOf({ is: 'lift', ex }, S, exMap, now).filter(r => !r.reps), late = l.filter(r => r.date >= addDays(now, -84)); return l.length ? Math.max(...(late.length ? late : l).map(r => r.v)) : null; }
  if (way === 'keep') { const l = readings(S, k, now).filter(r => r.date > addDays(now, -28)); return l.length ? mean(l.map(r => r.v)) : null; }
  const l = rowsOf(qOf({ k, ex }), S, exMap, now).filter(r => r.date > addDays(now, -84)); return l.reduce((a, r) => a + r.v, 0) / 12; // a week, on average
}
/**
 * Goals worth offering someone, from what they have logged: [{ k, to, weeks, ex, here }]. Each is a small step on from where they are.
 * Weight is never suggested. best: their most trained lift, if they have one.
 */
export function ideas({ S, exMap, now, best, targets = {} }) {
  const out = [], at = (k, ex) => nowAt(k, ex, S, exMap, now), up = (v, by, to) => Math.ceil(v * by / to) * to;
  if (best) { const h = at('lift', best); if (h >= 10) { const s = h >= 60 ? 5 : 2.5, to = Math.floor(h / 2.5) * 2.5 + s; out.push({ k: 'lift', ex: best, to, weeks: 12, here: h }); } }
  const days = at('days'); if (days >= .5) { const w = Math.min(5, Math.max(Math.round(days), Math.ceil(days + .25))); out.push({ k: 'days', to: w * 8, weeks: 8, here: days }); }
  const run = at('run'); if (run >= 3) out.push({ k: 'run', to: up(run * 8, 1.1, 5), weeks: 8, here: run }); else { const ride = at('ride'); if (ride >= 8) out.push({ k: 'ride', to: up(ride * 8, 1.1, 10), weeks: 8, here: ride }); }
  const sleep = at('sleep'); if (sleep && sleep < 7.25) out.push({ k: 'sleep', to: Math.min(7.5, Math.floor(sleep * 4 + 2) / 4), here: sleep });
  const steps = at('steps'); if (steps && steps < 12000) out.push({ k: 'steps', to: up(steps, 1.1, 500), here: steps });
  const prot = at('prot'); if (prot && targets.prot > prot * 1.05) out.push({ k: 'prot', to: Math.round(targets.prot / 5) * 5, here: prot }); return out;
}
/** How a goal is going. `f` runs 0 to 1, `plan` is where an even path would be today, `line` is what has happened so far. */
export function stand(g, S, exMap, now) {
  const way = wayOf(g), end = g.by || addDays(g.from, 83), days = Math.max(1, daysBetween(g.from, end)), gone = Math.max(0, Math.min(days, daysBetween(g.from, now))), t = gone / days, over = now > end; let line = [], v = null, f = 0, plan = null, due = null;
  if (way === 'keep') {
    const l = readings(S, g.k, now).filter(r => r.date >= g.from), w = l.filter(r => r.date > addDays(now, -28)); v = w.length ? mean(w.map(r => r.v)) : null; f = v == null ? 0 : Math.min(1, v / g.to); const hit = l.filter(r => r.v >= g.to).length;
    line = l; return { way, v, f, line, hit, n: l.length, done: l.length >= 14 && v >= g.to, over: false, on: v == null ? null : v >= g.to * .97, end };
  }
  if (way === 'total') {
    let sum = 0; for (const r of rowsOf(qOf(g), S, exMap, now)) if (r.date >= g.from && r.date <= end) { sum += r.v; line.push({ date: r.date, v: sum }); }
    v = sum; f = Math.min(1, sum / g.to); plan = g.to * t; const pace = gone >= 7 ? sum / gone * days : null, hitOn = line.find(p => p.v >= g.to)?.date; if (pace > 0 && f < 1) { const d = addDays(g.from, Math.ceil(g.to / (sum / gone))); due = d; }
    return { way, v, f, line, plan, pace, due, done: f >= 1 ? hitOn || now : false, over: over && f < 1, on: gone < 3 ? null : v >= plan * .93, end, left: Math.max(0, daysBetween(now, end)), need: f < 1 && !over ? (g.to - sum) / Math.max(1, daysBetween(now, end) + 1) * 7 : 0 };
  }
  const up = g.to >= g.start; if (g.k === 'kg') { const l = S.bodyweight.filter(b => b.date >= addDays(g.from, -1) && b.date <= now); line = l.map(b => ({ date: b.date, v: weightTrend(S.bodyweight, b.date)?.now ?? b.v })); v = line.at(-1)?.v ?? g.start; }
  else { let best = g.start; line = rowsOf(qOf(g), S, exMap, now).filter(r => r.date >= g.from && !r.reps).map(r => ({ date: r.date, v: best = Math.max(best, r.v) })); v = best; }
  const span = g.to - g.start, hitOn = line.find(p => up ? p.v >= g.to : p.v <= g.to)?.date; f = span ? Math.max(0, Math.min(1, (v - g.start) / span)) : 1; if (hitOn) f = 1; plan = g.start + span * t;
  // Where the last six weeks are heading, if that is towards the goal.
  const l = line.filter(p => p.date >= addDays(now, -42)), n = l.length; if (n >= 4 && f < 1 && daysBetween(l[0].date, l[n - 1].date) >= 14) { const xs = l.map(p => toDay(p.date)), mx = mean(xs), my = mean(l.map(p => p.v)), b = l.reduce((a, p, i) => a + (xs[i] - mx) * (p.v - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0), d = (g.to - v) / b; if (d > 0 && d < 730) due = addDays(now, Math.ceil(d)); }
  return { way, v, f, line, plan, due, done: hitOn || false, over: over && !hitOn, on: gone < 7 || !line.length ? null : up ? v >= plan - Math.abs(span) * .1 : v <= plan + Math.abs(span) * .1, end, left: Math.max(0, daysBetween(now, end)), up };
}
/** Weight goals Ledger will not set, and why. Null when it is fine. */
export function weightStop({ start, to, weeks, cm, care }) {
  if (care) return 'You have said you are pregnant, breastfeeding or have a condition that affects what you eat. Your midwife, GP or a dietitian can help you with a weight goal.';
  if (!(start > 0 && to > 0)) return null; if (cm && to / (cm / 100) ** 2 < 18.5) return `That is under the healthy range for your height, which starts at about ${Math.ceil(18.5 * (cm / 100) ** 2)} kg. A GP or dietitian can help if you have been told to go lower.`;
  const w = (to - start) / weeks; if (w < 0 && -w > start * .01) return `That is ${(-w).toFixed(1)} kg a week, faster than is good for keeping muscle. Give it ${Math.ceil((start - to) / (start * .0075))} weeks or more.`; if (w > start * .006) return `That is ${w.toFixed(1)} kg a week, and most of it would be fat. Give it ${Math.ceil((to - start) / (start * .004))} weeks or more.`; return null;
}

/** What one week did for a goal: how much it added, or how many days reached it. Null when the goal is younger than the week. */
export function weekOn(g, s, from, to) {
  if (g.from > to) return null; const l = s.line.filter(p => p.date >= from && p.date <= to);
  if (s.way === 'keep') return { hit: l.filter(p => p.v >= g.to).length, n: l.length };
  const was = s.line.filter(p => p.date < from).at(-1)?.v ?? (s.way === 'total' ? 0 : g.start), is = l.at(-1)?.v ?? was; return { add: is - was, is, n: l.length };
}
/** Goals that have just been reached and nothing has been said about it yet. */
export const fresh = (l, S, exMap, now) => l.filter(g => !g.put && !g.told).map(g => ({ g, s: stand(g, S, exMap, now) })).filter(x => x.s.done);
