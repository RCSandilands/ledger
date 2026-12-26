// Wellbeing: units, and the weekly look back that puts training, food and rest side by side.
import { addDays, weekStart, daysBetween } from './dates.js';
import { totals, veg } from './food.js';
import { heart } from './sleep.js';
export const LB = 2.2046226218;
/** Whole pounds, carried so it never reads "11 st 14 lb". */
export const toStone = kg => { const lb = Math.round(kg * LB); return { st: Math.floor(lb / 14), lb: lb % 14 }; };
export const fromStone = (st, lb) => (st * 14 + lb) / LB;
export const weightText = (kg, unit) => { if (unit !== 'st') return `${Math.round(kg * 10) / 10} kg`; const s = toStone(kg); return `${s.st} st ${s.lb} lb`; };
export const lengthText = (cm, unit) => unit === 'ft' ? `${Math.round(cm / 2.54 * 2) / 2} in` : `${Math.round(cm * 10) / 10} cm`;
export const toFeet = cm => { const i = Math.round(cm / 2.54); return { ft: Math.floor(i / 12), in: i % 12 }; };
export const PARTS = [['waist', 'Waist'], ['hips', 'Hips'], ['chest', 'Chest'], ['arm', 'Upper arm'], ['thigh', 'Thigh'], ['calf', 'Calf'], ['neck', 'Neck']];
export const MOODS = [[1, 'Rough'], [2, 'Low'], [3, 'OK'], [4, 'Good'], [5, 'Great']];
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
/** Bodyweight wobbles from day to day, so compare the average of the last week with the week before. */
export function weightTrend(list, date) {
  const avg = (a, b) => mean(list.filter(x => x.date > addDays(date, -a) && x.date <= addDays(date, -b)).map(x => x.v)), now = avg(7, 0), was = avg(14, 7);
  return now == null ? null : { now, change: was == null ? null : now - was };
}
/** Everything about the week holding `date`. */
export function review(S, date, planned = null) {
  const from = weekStart(date), to = addDays(from, 6), days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), p = S.profile, t = p.target;
  const w = S.workouts.filter(x => x.date >= from && x.date <= to), food = days.map(d => S.diary[d]?.items).filter(l => l?.length).map(l => ({ n: totals(l), v: veg(l) })), log = days.map(d => S.days[d]).filter(Boolean), get = k => log.filter(d => d[k] > 0).map(d => d[k]);
  const mins = w.reduce((a, x) => a + (x.start && x.end ? Math.min(240, (x.end - x.start) / 6e4) : 0), 0), wt = weightTrend(S.bodyweight, S.bodyweight.length && to > S.bodyweight.at(-1).date ? S.bodyweight.at(-1).date : to);
  const r = { from, to, days, workouts: w, sessions: w.length, planned, mins: Math.round(mins), foodDays: food.length, kcal: mean(food.map(f => f.n[0])), prot: mean(food.map(f => f.n[6])), protDays: t ? food.filter(f => f.n[6] >= t.prot * .9).length : null, fib: mean(food.map(f => f.n[5])), veg: mean(food.map(f => f.v)), sleep: mean(get('sleep')), sleepDays: get('sleep').length, water: mean(get('water')), waterDays: get('water').length, steps: mean(get('steps')), stepDays: get('steps').length, mood: mean(get('mood')), weight: S.bodyweight.some(b => b.date >= from && b.date <= to) ? wt : null };
  const h = heart(S.days, addDays(from, -28), to), this7 = h.list.filter(x => x.date >= from).map(x => x.v), was = h.list.filter(x => x.date < from).map(x => x.v); if (this7.length >= 3) r.heart = { name: h.name, v: mean(this7), was: was.length >= 7 ? mean(was) : null };
  r.notes = notes(r, p, t); return r;
}
/** Plain remarks, drawn only from what was logged. Never more than three, good news first. */
function notes(r, p, t) {
  const good = [], next = [];
  if (r.planned && r.sessions >= r.planned) good.push(`You did every session you planned.`); else if (r.planned && r.sessions) next.push(`${r.sessions} of ${r.planned} planned sessions done. The plan simply carries on from where you are.`);
  if (t && r.foodDays >= 3) { if (r.protDays >= r.foodDays - 1) good.push('Protein was on target nearly every day you logged.'); else if (r.protDays <= r.foodDays / 2) next.push(`Protein averaged ${Math.round(r.prot)} g against ${t.prot} g. An extra portion of yogurt, eggs, fish or beans a day would close most of that.`); }
  if (r.foodDays >= 3 && r.fib != null && r.fib < 22) next.push(`Fibre averaged ${Math.round(r.fib)} g. Wholegrain bread, beans and fruit are the easy ways towards 30 g.`);
  if (r.sleepDays >= 3) { if (r.sleep >= Math.min(7, p.sleep - .5)) good.push(`You averaged ${hours(r.sleep)} of sleep.`); else next.push(`Sleep averaged ${hours(r.sleep)}. Most adults do best on 7 to 9 hours, and it helps you recover from training.`); }
  if (r.stepDays >= 3 && r.steps >= p.steps) good.push(`Steps averaged ${Math.round(r.steps).toLocaleString('en-GB')} a day, past your goal.`);
  return [...good.slice(0, 2), ...next].slice(0, 3);
}
export const hours = h => { const m = Math.round(h * 60), a = Math.floor(m / 60), b = m % 60; return b ? `${a} h ${b} min` : `${a} hours`; };
