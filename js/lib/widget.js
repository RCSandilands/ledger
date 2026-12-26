// What the home-screen widgets and the watch show, and taking in what was tapped on them.
import { addDays, weekStart } from './dates.js';
import { weekOf } from './week.js';
import { totals } from './food.js';
import { streakWeeks } from './stats.js';
import { readings, moved } from './comp.js';
import { clockOf } from './sleep.js';
import { DAILY, byId, ticked } from './challenges.js';
import * as R from './ready.js';
const r1 = v => Math.round(v * 10) / 10, some = o => { const q = Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length))); return Object.keys(q).length ? q : null; };
const last = (l, n) => l.slice(-n).map(x => r1(x.v));
/** Everything they need, as plain figures. o: { title, target, accent, light, muscles } */
export function widgets(S, now, o) {
  const p = S.profile, f = S.days[now] || {}, eaten = S.diary[now]?.items || [], n = totals(eaten), t = o.target, kgs = readings(S, 'kg'), kg = kgs.at(-1), fat = readings(S, 'fat'), smm = readings(S, 'smm');
  const plan = [...weekOf(S, now, now, o.title), ...weekOf(S, addDays(now, 7), now, o.title)], days = plan.map(d => {
    const x = d.due[0], done = d.done[0], y = d.date === now ? done || x : x; const kind = d.date === now && done ? 'done' : !x ? 'rest' : x.icon === 'shoe' || x.icon === 'flag' ? 'run' : x.icon === 'play' ? 'class' : 'train';
    return { date: d.date, top: kind === 'done' ? 'Done today' : 'Today', big: y ? y.name : 'Rest day', sub: x && kind !== 'done' ? `About ${x.mins} minutes${d.due.length > 1 ? `, and ${d.due.length - 1} more` : ''}` : '', kind };
  });
  const from = weekStart(now), on = Array.from({ length: 7 }, (_, i) => S.workouts.some(w => w.date === addDays(from, i)) ? 1 : 0), goal = S.plans.filter(x => x.on).reduce((a, x) => a + (x.kind === 'event' ? 0 : x.days?.length || 0), 0), st = f.night?.st, first = S.workouts.at(-1)?.date;
  const r = R.ready(S.days, R.loads(S.workouts), now, first), run = p.challenge && byId(p.challenge.id) && now >= p.challenge.start ? p.challenge : null, scan = fat.at(-1) || smm.at(-1), d = moved(kgs), at = scan && S.days[scan.date];
  return { v: 2, accent: o.accent, light: !!o.light, days, now: {
    date: now, ...(p.showEnergy !== false && { kcal: [Math.round(n[0]), Math.round(t?.kcal || 0)] }), prot: [Math.round(n[6]), t?.prot || 0], carb: [Math.round(n[3]), t?.carb || 0], fat: [Math.round(n[1]), t?.fat || 0], water: [f.water || 0, p.water], glass: p.glass,
    ...(f.steps > 0 && { steps: [f.steps, p.steps] }), ...(f.sleep > 0 && { sleep: some({ h: f.sleep, goal: p.sleep, ...(st && { awake: st[0], rem: st[1], light: st[2], deep: st[3] }), score: f.night?.score, from: f.night && clockOf(f.night.on), to: f.night && clockOf(f.night.off) }) }),
    train: [S.workouts.some(w => w.date === now) ? 1 : 0, plan[0].due.length || plan[0].done.length ? 1 : 0], week: { done: on.reduce((a, b) => a + b, 0), goal, days: on, today: (new Date(now + 'T00:00:00Z').getUTCDay() + 6) % 7 }, streak: streakWeeks(S.workouts, now),
    ...(kg && { weight: { kg: r1(kg.v), d: d == null ? null : r1(d), pts: last(kgs, 20) } }), ...(scan && { body: some({ date: scan.date, kg: kg && r1(kg.v), fat: fat.at(-1) && r1(fat.at(-1).v), muscle: smm.at(-1) && r1(smm.at(-1).v), water: at?.bw, bmr: at?.bmr, pts: { fat: last(fat, 12), muscle: last(smm, 12) } }) }),
    ...(run && { habits: byId(run.id).daily.map(h => ({ id: h, name: DAILY[h][0], done: ticked(S, run, now, h) })) }), ...(r.is !== 'rest' && S.days[now] && { ready: { v: 1, word: R.SAYS[r.is]?.[0] || '' } }), muscles: o.muscles || [],
  } };
}
/** Works out what taps on widgets add up to. Anything odd is left out. Gives { water: Map(date, ml), ticks: [[date, id, on]] }. */
export function taps(list, now) {
  const water = new Map(), ticks = []; for (const x of Array.isArray(list) ? list : []) { const d = String(x?.date || ''); if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > now || d < addDays(now, -14)) continue; if (x.k === 'water' && x.ml > 0 && x.ml <= 2000) water.set(d, (water.get(d) || 0) + Math.round(x.ml)); else if (x.k === 'habit' && Object.hasOwn(DAILY, x.id)) ticks.push([d, x.id, !!x.on]); }
  return { water, ticks };
}
