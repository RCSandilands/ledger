// Food to match the training: more on the big days, less on the quiet ones, and the same over the week.
import { addDays, weekStart, daysBetween } from './dates.js';
import { bmr } from './food.js';
import * as E from './events.js';
import { parts, total, runParts } from './programmes.js';
const BIG = 75, dow = d => (new Date(d + 'T12:00Z').getUTCDay() + 6) % 7;
export const LOADS = [['Rest day', 'A little less'], ['Training day', 'About the usual'], ['Big day', 'More carbohydrate']];
/** Null before any plan began, 0 rest, 1 training, 2 a long or hard one, going by the plans that are on. */
export function loadOn(date, { plan, run, event }) {
  const from = [plan, run, event].filter(Boolean).map(p => p.start || '0').sort()[0]; if (from && date < from) return null;
  if (event && date >= event.start && date <= event.date) { const l = E.agenda(event).filter(a => a.date === date).map(a => E.sess(event, a.w, a.d)); return !l.length ? 0 : l.some(s => s.kind === 'race' || s.mins >= BIG || s.key === 'mix' && s.mins >= 40) ? 2 : 1; }
  let v = 0; if (plan?.on7.includes(dow(date))) v = 1; if (run?.on7.includes(dow(date))) { const w = Math.max(0, Math.min(run.weeks - 1, Math.floor(daysBetween(run.start || date, date) / 7))), d = run.on7.indexOf(dow(date)); let m = 30; try { m = total(runParts(run, w, Math.min(2, d))) / 60; } catch {} v = v || m >= 60 ? 2 : 1; } return v;
}
const RAW = [-.1, .02, .12];
/** Seven days of targets with the same weekly total. Never takes a day under `floor`. */
export function spread(t, loads, floor) {
  const on = loads.filter(l => l !== null), mean = on.reduce((a, l) => a + RAW[l], 0) / (on.length || 1), f = loads.map(l => l === null ? 0 : RAW[l] - mean), low = Math.min(...f), s = low >= 0 ? 0 : Math.min(1, Math.max(0, (1 - floor / t.kcal) / -low));
  return f.map((x, i) => { const more = Math.round(t.kcal * x * s / 10) * 10; return { ...t, kcal: t.kcal + more, carb: Math.max(0, Math.round((t.carb + more / 4) / 5) * 5), load: loads[i], more }; });
}
export const floorOf = p => { const b = p.body, kg = p.kg, least = (b?.sex || p.figure) === 'female' ? 1200 : 1500; return b?.cm && b?.born && kg ? Math.max(least, bmr({ sex: b.sex, kg, cm: b.cm, age: new Date().getFullYear() - b.born })) : Math.max(least, (p.target?.kcal || 0) * .85); };
export function weekTargets(date, p, plans) { const from = weekStart(date), loads = Array.from({ length: 7 }, (_, i) => loadOn(addDays(from, i), plans)); return spread(p.target, loads, floorOf(p)); }
/** The target for one day. The two days before a long event ask for more carbohydrate. */
export function targetOn(date, p, plans) {
  const t = p.target; if (!t || p.fuel !== 'match' || p.body?.care || !(plans.plan || plans.run || plans.event)) return t;
  const ev = plans.event, n = ev ? daysBetween(date, ev.date) : 99; if (n >= 0 && n <= 2 && E.eventOf(ev).over90) { const more = Math.round(t.kcal * .12 / 10) * 10; return { ...t, kcal: t.kcal + more, carb: Math.round((t.carb + more / 4) / 5) * 5, fib: n < 2 ? 20 : 25, load: 2, more, race: 1 }; }
  return weekTargets(date, p, plans)[dow(date)];
}
