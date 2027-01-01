// What the home-screen widgets and the watch show, and taking in what was tapped on them.
import { addDays, weekStart } from './dates.js';
import { weekOf } from './week.js';
import { totals, mealName } from './food.js';
import { streakWeeks } from './stats.js';
import { readings, moved } from './comp.js';
import { clockOf } from './sleep.js';
import { DAILY, byId, ticked } from './challenges.js';
import * as R from './ready.js';
import { doses, bedtime, usual, DRINKS } from './caffeine.js';
import { heatOf, KINDS as HEATS, secsOf } from './heat.js';
import { progress } from './plan.js';
import { whenIs } from './slots.js';
import { shape, mine, expected } from './runs.js';
import { shopping, ahead, mealOf, isLogged } from './eat.js';
import { keeps } from './cost.js';
import { weekSpend, pounds } from './cost.js';
import { facing } from './guide.js';
import { topRate } from './health.js';
import { runParts, runOf, nounOf } from './programmes.js';
import { sess, pacesFrom, guideOf } from './events.js';
import { counts } from './session.js';
import { foodsFor, actsFor, lately, vitals, recentFor } from './wristlog.js';
import { stopped, liveLife } from './life.js';
/** What can be a quick button, in the order they are offered: [name in full, short name, page] */
export const QUICK = { train: ['Workout', 'Workout', 'train'], scan: ['Scan food', 'Scan', 'scan'], add: ['Add food', 'Food', 'add'], record: ['Record a run', 'Run', 'record'], heat: ['Sauna and steam', 'Sauna', 'heat'], calm: ['Breathe', 'Breathe', 'calm'], caffeine: ['Caffeine', 'Caffeine', 'caffeine'], shopping: ['Shopping list', 'Shopping', 'shopping'], wellbeing: ['Water and sleep', 'Wellbeing', 'wellbeing'], search: ['Search or log', 'Search', 'search'] };
export const quickOf = p => { const l = (p?.quickw || []).filter((k, i, a) => Object.hasOwn(QUICK, k) && a.indexOf(k) === i).slice(0, 4); return l.length ? l : ['train', 'scan', 'add', 'record']; };
/** What the daily line on the lock screen can say. */
export const LOCKS = [['next', 'Today’s session'], ['water', 'Water'], ['food', 'Food left'], ['steps', 'Steps'], ['protein', 'Protein'], ['sleep', 'Last night’s sleep'], ['count', 'Days to your event'], ['streak', 'Your streak']];
export const lockOf = p => p?.lockDay?.on ? LOCKS.map(l => l[0]).filter(k => (p.lockDay.show || ['next', 'water', 'food', 'steps']).includes(k)) : [];
/** The date to count down to: one chosen by hand, or the next event in a plan. */
export function countTo(S, now) { const c = S.profile?.countTo; if (c?.date >= now) return { name: c.name || 'The big day', date: c.date, own: true }; const e = S.plans.filter(p => p.on && p.kind === 'event' && p.date >= now).sort((a, b) => a.date < b.date ? -1 : 1)[0]; return e ? { name: e.name, date: e.date } : null; }
const r1 = v => Math.round(v * 10) / 10, some = o => { const q = Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length))); return Object.keys(q).length ? q : null; };
const last = (l, n) => l.slice(-n).map(x => r1(x.v));
/** Everything they need, as plain figures. o: { title, target, accent, light, muscles } */
export function widgets(S, now, o) {
  const p = S.profile, f = S.days[now] || {}, eaten = S.diary[now]?.items || [], n = totals(eaten), t = o.target, kgs = readings(S, 'kg'), kg = kgs.at(-1), fat = readings(S, 'fat'), smm = readings(S, 'smm');
  const plan = [...weekOf(S, now, now, o.title), ...weekOf(S, addDays(now, 7), now, o.title)], days = plan.map(d => {
    const x = d.due[0], done = d.done[0], y = d.date === now ? done || x : x; const kind = d.date === now && done ? 'done' : !x ? 'rest' : ['run', 'bike', 'drop', 'flag'].includes(x.icon) ? 'run' : x.icon === 'play' ? 'class' : 'train';
    return { date: d.date, top: kind === 'done' ? 'Done today' : 'Today', big: y ? y.name : 'Rest day', sub: x && kind !== 'done' ? `${x.slot ? `${whenIs(now, x.slot, now)}, about` : 'About'} ${x.mins} minutes${d.due.length > 1 ? `, and ${d.due.length - 1} more` : ''}` : '', kind };
  });
  const from = weekStart(now), on = Array.from({ length: 7 }, (_, i) => S.workouts.some(w => w.date === addDays(from, i)) ? 1 : 0), goal = S.plans.filter(x => x.on).reduce((a, x) => a + (x.kind === 'event' ? 0 : x.days?.length || 0), 0), st = f.night?.st, first = S.workouts.at(-1)?.date;
  const r = R.ready(S.days, R.loads(S.workouts), now, first), run = p.challenge && byId(p.challenge.id) && now >= p.challenge.start ? p.challenge : null, scan = fat.at(-1) || smm.at(-1), d = moved(kgs), at = scan && S.days[scan.date];
  return { v: 2, accent: o.accent, light: !!o.light, days, now: {
    date: now, ...(p.showEnergy !== false && { kcal: [Math.round(n[0]), Math.round(t?.kcal || 0)] }), prot: [Math.round(n[6]), t?.prot || 0], carb: [Math.round(n[3]), t?.carb || 0], fat: [Math.round(n[1]), t?.fat || 0], water: [f.water || 0, p.water], glass: p.glass,
    ...(f.steps > 0 && { steps: [f.steps, p.steps] }), ...(f.sleep > 0 && { sleep: some({ h: f.sleep, goal: p.sleep, ...(st && { awake: st[0], rem: st[1], light: st[2], deep: st[3] }), score: f.night?.score, from: f.night && clockOf(f.night.on), to: f.night && clockOf(f.night.off) }) }),
    train: [S.workouts.some(w => w.date === now) ? 1 : 0, plan[0].due.length || plan[0].done.length ? 1 : 0], week: { done: on.reduce((a, b) => a + b, 0), goal, days: on, today: (new Date(now + 'T00:00:00Z').getUTCDay() + 6) % 7 }, streak: streakWeeks(S.workouts, now),
    ...(kg && { weight: { kg: r1(kg.v), d: d == null ? null : r1(d), pts: last(kgs, 20) } }), ...(scan && { body: some({ date: scan.date, kg: kg && r1(kg.v), fat: fat.at(-1) && r1(fat.at(-1).v), muscle: smm.at(-1) && r1(smm.at(-1).v), water: at?.bw, bmr: at?.bmr, pts: { fat: last(fat, 12), muscle: last(smm, 12) } }) }),
    ...(run && { habits: byId(run.id).daily.map(h => ({ id: h, name: DAILY[h][0], done: ticked(S, run, now, h) })) }), ...(r.is !== 'rest' && S.days[now] && { ready: { v: 1, word: R.SAYS[r.is]?.[0] || '', line: R.SAYS[r.is]?.[1] || '' } }), muscles: o.muscles || [],
    ...more(S, now, o),
  } };
}
/** Today's planned run or ride with its parts, in the shape the watch follows. */
/** What each kind of running is aimed at, in seconds a kilometre: from the plan's own 5K time, or the best of someone's recent runs. */
export const pacesFor = (S, now, p) => { const t5 = p?.opts?.t5 || shape(mine(S.workouts), now)?.t5; return t5 > 0 ? Object.fromEntries(Object.entries(pacesFrom(t5)).map(([k, l]) => [k, l.map(Math.round)])) : null; };
const NAMED = [['E', 'Easy'], ['S', 'Steady'], ['F', 'Fast']];
/** One planned session as the watch runs it, or null if it is not a run, a ride or a hike. x is a row of weekOf's `due`. */
export function runParted(S, now, x) {
  const p = S.plans.find(q => q.id === x.pid); if (!p) return null; let segs, sort = 'run', why = '';
  if (p.kind === 'run') { const n = nounOf(p); if (n === 'swim') return null; segs = runParts(p, x.w, x.d); sort = n === 'ride' ? 'bike' : runOf(p).sport === 'hike' ? 'hike' : 'run'; }
  else if (p.kind === 'event') { const s = sess(p, x.w, x.d); if (!['run', 'ride', 'hike'].includes(s.kind) || !s.segs?.length) return null; segs = s.segs; sort = { ride: 'bike', hike: 'hike' }[s.kind] || 'run'; why = s.type ? guideOf(s).aim : ''; } else return null;
  const P = sort === 'run' && pacesFor(S, now, p), free = /^Hill|\btest$/i.test(x.name); return { name: x.name, pid: x.pid, w: x.w, d: x.d, sort, ...(why && { why }), segs: segs.slice(0, 60).map(({ k, s, m }) => ({ k, s: Math.round(s), ...(m > 0 && { m: Math.round(m) }), ...(P?.[k] && !(free && k === 'F') && { p: P[k] }) })) };
}
export function runToday(S, now) { for (const x of weekOf(S, now, now)[0].due) { const r = runParted(S, now, x); if (r) return r; } return null; }
/** The next planned runs, each with its date, so the watch can coach them on a day it never sees the phone. */
export function runsAhead(S, now, days = 10, most = 8) { return [...weekOf(S, now, now), ...weekOf(S, addDays(now, 7), now)].slice(0, days).flatMap(d => d.due.map(x => { const r = runParted(S, now, x); return r && { date: d.date, ...r }; })).filter(Boolean).slice(0, most); }
/** The parts that need recipes, a plan or a workout. Each is left out when there is nothing to say. */
export function more(S, now, o) {
  const p0 = S.profile;
  const to = countTo(S, now), park = p0.parked?.[0];
  const e = S.eat, B = o.book, p = S.plans.find(x => x.on && !x.kind) || S.plans.find(x => x.on && x.weeks && x.days?.length), g = p && progress(p, S.workouts), b = S.profile.budget, out = {}, m0 = now.slice(0, 8) + '01', len = new Date(Date.UTC(+now.slice(0, 4), +now.slice(5, 7), 0)).getUTCDate(), sets = d => S.workouts.filter(w => w.date === d).reduce((a, w) => a + w.entries.reduce((n, x) => n + x.sets.length, 0), 0);
  if (to) out.count = { name: to.name, date: to.date }; if (lockOf(p0).length) out.lock = lockOf(p0); if (p0.quickw) out.quick = quickOf(p0);
  if (park && !S.active) { const c = counts(park); out.parked = { name: park.name || (o.name && park.entries[0] ? o.name(park.entries[0].ex) : 'Workout'), done: c.done, all: c.all }; }
  out.month = { title: new Date(m0 + 'T12:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }), first: (new Date(m0 + 'T12:00Z').getUTCDay() + 6) % 7, days: Array.from({ length: len }, (_, i) => { const d = addDays(m0, i); return !S.workouts.some(w => w.date === d) ? 0 : sets(d) >= 16 ? 2 : 1; }), today: +now.slice(8) };
  // Caffeine goes as the drinks themselves, so a widget can work out the hour it is looked at in. Minutes count from midnight today, and are below nought for the days before.
  const caf = [2, 1, 0].flatMap(k => doses(S, addDays(now, -k)).map(d => [Math.round(d.mg), Math.round(d.at - k * 1440)])); if (caf.length) out.caf = { d: caf, half: S.profile.cafHalf || 5, bed: Math.min(1739, bedtime(S.days, now).at) };
  if (o.goals?.length) out.goals = o.goals;
  // For logging on the watch: their usual drinks, how they last did a sauna, and the gym sessions it can run by itself.
  out.drinks = usual(S, now).slice(0, 6).map(d => [d[0], d[1], d[2]]);
  const wk = weekStart(now), hs = Array.from({ length: 7 }, (_, i) => heatOf(S.days[addDays(wk, i)])).flat(), h = p0.heat || {}; out.heat = { ...(HEATS[h.k] && { k: h.k }), n: h.n || 1, g: h.g ?? 5, last: p0.heatLast || {}, week: [hs.length, Math.round(secsOf(hs))] };
  const fd = foodsFor(S, now), two = lately(S, now), vit = vitals(S, now); if (fd.length) out.foods = fd; if (o.name) out.acts = actsFor(S, now, o.name); if (two) out.lately = two; if (vit.length) out.vit = vit; if (o.title && S.workouts.length) out.recent = recentFor(S, now, o.title);
  if (o.gym?.length) out.gym = o.gym; if (o.lifts?.length) out.lifts = o.lifts;
  if (p && g.total) out.plan = { name: p.name, week: (g.next ? g.next.w : p.weeks - 1) + 1, weeks: p.weeks, done: g.passed, total: g.total, ...(stopped(p, now) && { say: pausedTo(p, now) }) };
  if (b?.goal > 0) { const w = weekSpend(b, now); out.budget = { spent: w.spent, goal: w.goal, left: w.left, word: w.left >= 0 ? `${pounds(w.left)} left` : `${pounds(-w.left)} over`, days: w.days }; }
  if (B && e?.days) { const at = Math.round((Date.parse(now) - Date.parse(e.start)) / 864e5), l = (e.days[at] || []).filter(x => !x.out && mealOf(x, B.map)), had = S.diary[now]?.items || []; if (l.length) out.meals = l.map(x => { const r = mealOf(x, B.map); return { slot: x.slot, slotName: x.slot === 's' ? 'Snack' : mealName(x.slot), name: r.name, ...(S.profile.showEnergy !== false && { kcal: Math.round(r.n[0]) }), mins: r.mins, i: `e:${x.slot}:${r.id}`, v: [0, 6, 3, 1].map(i => Math.round(r.n[i] || 0)), link: r.r ? `recipe/${r.id}` : 'eat', done: isLogged(x, had) }; }); }
  if (e && (e.extra?.length || B && (e.days || e.picks?.length))) {
    const people = e.opts?.people || 1, picks = (e.picks || []).filter(x => B?.map.has(x.r)), l = [...(e.extra || []).map(x => ({ k: '+' + x, name: x, amount: '' })), ...(B ? shopping([...ahead(e, now), picks.map(x => ({ r: x.r, x: x.x / people }))], B.recipes, B.ing, B.aisles, { people }).groups.flatMap(q => q.rows).filter(x => !keeps(x.k) || e.need?.[x.k]) : [])].map(x => ({ k: x.k, name: x.name, amount: x.amount, got: !!e.ticks?.[x.k] }));
    if (l.length) out.shop = { n: l.length, got: l.filter(x => x.got).length, items: l.sort((a, z) => a.got - z.got).slice(0, 14) };
  }
  // For recording on the watch: what heart rate zones are worked out from, and the runs planned for the next ten days in parts.
  const top = topRate(p0), due = runToday(S, now), next = runsAhead(S, now), P = pacesFor(S, now, S.plans.find(x => x.on && x.opts?.t5)), best = expected(mine(S.workouts), now)?.rows.filter(r => r.km >= 5).map(r => [Math.round(r.km * 10) / 10, r.secs]);
  if (top || next.length || P) out.run = { top: top?.v || 0, ...(due && { plan: due }), ...(next.length && { next }), ...(P && { paces: NAMED.map(([k, n]) => ({ n, q: P[k][0], s: P[k][1] })) }), ...(best && { times: best }) };
  const mood = S.days[now]?.mood; if (mood) out.mood = mood;
  // A body scan on the watch cannot be worked out without these.
  const b0 = p0.body, kg0 = S.bodyweight?.at(-1)?.v || p0.target?.kg; if (b0?.cm && b0.born && b0.sex) out.me = { cm: b0.cm, sex: b0.sex, age: +now.slice(0, 4) - b0.born, ...(kg0 && { kg: r1(kg0) }) };
  const w = S.active; if (w && !w.duo && o.name) { const st = facing(w), n = st.now, s = n && (n.k === 'warm' ? n.p : n.e.sets[n.i]); if (st.list.length) out.live = { title: w.title || 'Workout', ex: n ? o.name(n.k === 'warm' ? n.p.ex : n.e.ex) : 'All done', set: n?.no || 1, of: n?.of || 1, what: n ? n.k === 'warm' ? 'Warm-up' : o.say(s) : '', next: st.next ? o.name(st.next.k === 'warm' ? st.next.p.ex : st.next.e.ex) : '', rest: S.rest && !S.rest.hold && S.rest.end > Date.now() ? S.rest.end : 0, done: !n }; }
  return out;
}
/** What a plan on hold says in place of its week. */
const pausedTo = (p, now) => { const to = liveLife(p, now).find(l => l.rest)?.to; return to && to < addDays(now, 300) ? `On hold until ${new Date(addDays(to, 1) + 'T12:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}` : 'On hold'; };
const HOUR = 36e5;
/** Works out what taps on widgets and the watch add up to. Anything odd is left out. Gives { water: Map(date, ml), ticks: [[date, id, on]], shop: [[key, on]], sets: how many were finished on the watch, caf: [[date, {at, k, n, mg}, taken back]], heat: [[date, session]], kgs: [[date, kg]], gyms: whole workouts, moods: [[date, 1 to 5 or 0 for none]], felt: [{id, v, date}], how hard workouts were }. A set pressed before `since`, when this workout began, belongs to an older one. */
export function taps(list, now, since = 0) {
  const water = new Map(), ticks = [], shop = [], moves = [], caf = [], heat = [], kgs = [], gyms = [], moods = [], felt = []; let sets = 0;
  for (const x of Array.isArray(list) ? list : []) {
    const d = String(x?.date || ''); if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > now || d < addDays(now, -14)) continue; const at = +x.at;
    if (x.k === 'water' && Number.isFinite(x.ml) && x.ml && Math.abs(x.ml) <= 2000) water.set(d, (water.get(d) || 0) + Math.round(x.ml));
    else if (x.k === 'habit' && Object.hasOwn(DAILY, x.id)) ticks.push([d, x.id, !!x.on]);
    else if (x.k === 'shop' && typeof x.id === 'string' && x.id.length < 80) shop.push([x.id, !!x.on]);
    else if (x.k === 'set' && d === now && !(x.at < since)) { sets++; moves.push('set'); }
    else if (x.k === 'rest' && d === now && !(x.at < since)) moves.push(Math.max(0, Math.min(120, Math.round(+x.add || 0))));
    else if (x.k === 'caf' && at > 0) { const q = DRINKS.find(q => q[0] === x.id), t = new Date(at), m = t.getHours() * 60 + t.getMinutes(); if (q) caf.push([m < 300 ? addDays(d, -1) : d, { at: m, k: q[0], n: q[1], mg: q[2] }, !!x.off]); }
    else if (x.k === 'kg' && x.v >= 25 && x.v <= 400) kgs.push([d, Math.round(x.v * 10) / 10]);
    else if (x.k === 'heat' && Object.hasOwn(HEATS, x.id) && at > 0 && x.s >= 20 && x.s <= 3 * HOUR / 1000) heat.push([d, { k: x.id, s: Math.round(x.s), n: Math.max(1, Math.min(12, Math.round(+x.n) || 1)), at, ...(x.hr > 30 && x.hr < 240 && { hr: Math.round(x.hr) }) }]);
    else if (x.k === 'mood' && [0, 1, 2, 3, 4, 5].includes(x.v)) moods.push([d, x.v]);
    else if (x.k === 'felt' && [0, 1, 2, 3, 4, 5].includes(x.v) && /^[wgd]\d{10,16}$/.test(x.id)) felt.push({ id: x.id, v: x.v, date: d });
    else if (x.k === 'gym' && x.v && typeof x.v === 'object') gyms.push(x.v);
  }
  return { water, ticks, shop, sets, moves, caf, heat, kgs, gyms, moods, felt };
}
