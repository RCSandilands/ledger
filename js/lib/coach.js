// What to do next: how rested each muscle looks, a session to suit, the next weight, and warm-up sets.
import { working, muscleStatus } from './stats.js';
import { MUSCLES, MAIN_MUSCLES, STEP, BAR } from './muscles.js';
import { addDays, daysBetween } from './dates.js';
import { build, options, itemFor, prescribe, targetText } from './plan.js';
/** 0 just trained, 1 rested. A rule of thumb from sets and days: a light session clears in about a day and a half, a hard one in about three. */
export function readiness(workouts, exMap, now) {
  const left = {}, day = {};
  for (const w of workouts) if (w.date <= now && w.date > addDays(now, -5)) for (const e of w.entries) {
    const x = exMap.get(e.ex); if (!x || x.category === 'Cardio') continue; const n = working(e).length, d = day[w.date] ||= {};
    for (const k of x.muscles.p) d[k] = (d[k] || 0) + n; for (const k of x.muscles.s) d[k] = (d[k] || 0) + n / 2;
  }
  for (const [date, m] of Object.entries(day)) for (const [k, n] of Object.entries(m)) { const need = 1.2 + Math.min(12, n) * .15, t = daysBetween(date, now); left[k] = Math.max(left[k] || 0, Math.min(1, n / 4) * Math.max(0, 1 - t / need)); }
  return Object.fromEntries(Object.keys(MUSCLES).map(k => [k, 1 - (left[k] || 0)]));
}
export const KINDS = [['push', 'Push', ['chest', 'shoulders', 'triceps']], ['pull', 'Pull', ['upperback', 'biceps']], ['legs', 'Legs', ['quads', 'hamstrings', 'glutes', 'calves']], ['ua', 'Upper body', ['chest', 'upperback', 'shoulders', 'biceps', 'triceps']], ['la', 'Lower body', ['quads', 'hamstrings', 'glutes', 'abs']], ['a', 'Full body', ['quads', 'chest', 'upperback', 'glutes', 'shoulders']]];
/** Kinds of session, most sensible first: rested muscles that have waited longest against this person's own habit. */
export function rank(workouts, exMap, now) {
  const ready = readiness(workouts, exMap, now), st = new Map(muscleStatus(workouts, exMap, now).map(s => [s.muscle, s])), lately = new Set(workouts.filter(w => w.date > addDays(now, -28)).map(w => w.date)).size;
  return KINDS.map(([k, name, m]) => {
    const rest = m.reduce((a, x) => a + ready[x], 0) / m.length, low = Math.min(...m.map(x => ready[x])), wait = m.reduce((a, x) => a + Math.min(2, st.get(x)?.ratio ?? 2), 0) / m.length;
    // Someone training once a week or less gets more from doing everything.
    return { k, name, m, ready, score: rest * .6 + low * .8 + wait * .5 + (k === 'a' && lately <= 5 ? .5 : 0) - (k === 'la' || k === 'ua' ? .05 : 0), st };
  }).sort((a, b) => b.score - a.score);
}
/** One session for today. o: { kind, mins, kit, aim, level }. Leaves out muscles still tired when there is enough else to do. */
export function session(o, ctx) {
  const all = rank(ctx.workouts, ctx.exMap, ctx.now), r = all.find(x => x.k === o.kind) || all[0], d = build({ days: 1, weeks: 1, ...o, split: [r.k] }, ctx).days[0];
  const fresh = d.items.filter(i => { const p = ctx.exMap.get(i.ex).muscles.p; return !p.length || p.some(m => r.ready[m] >= .5); });
  const waited = r.m.map(m => r.st.get(m)).filter(s => s && s.since <= 120).sort((a, b) => b.ratio - a.ratio)[0], tired = r.m.filter(m => r.ready[m] < .5);
  const why = !ctx.workouts.length ? 'A balanced place to start.' : tired.length ? `${list(tired)} ${tired.length > 1 || /s$/.test(MUSCLES[tired[0]]) ? 'are' : 'is'} still recovering, so go steady or pick another.` : waited ? `Rested and ready. ${MUSCLES[waited.muscle]} last trained ${waited.since === 1 ? 'yesterday' : `${waited.since} days ago`}.` : 'Everything here is rested.';
  return { kind: r.k, name: r.name, why, ready: r.ready, items: fresh.length >= 3 ? fresh : d.items };
}
const list = l => { const n = l.map((m, i) => i ? MUSCLES[m].toLowerCase() : MUSCLES[m]); return n.length < 2 ? n[0] : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
/** Other exercises that do the same job in a session. */
export const swaps = (it, ctx, o, not) => options(it.slot, { ...ctx, kit: o.kit, level: o.level }).filter(x => !not.has(x.id));
export const remake = (x, it, o) => itemFor(x, it.slot, o.aim, o.level);
export const aimFor = (x, it, o, ctx) => ({ goal: targetText(it), ...prescribe(x, it, { weeks: 1, level: o.level }, 0, ctx.index.get(x.id) || [], new Map(), ctx.now) });
/** A sensible level from the log itself. */
export const levelOf = workouts => { const n = new Set(workouts.map(w => w.date)).size; return n < 15 ? 'new' : n < 200 ? 'some' : 'lots'; };

const BANDS = [[3, 5], [6, 8], [8, 12], [12, 15]];
/** The next step on from last time: a rep more, or a little more weight once the reps are there. Null when there is nothing useful to say. */
export function nextUp(x, sessions, now) {
  const last = sessions.filter(s => s.sets.length).at(-1); if (!last || x.category === 'Cardio') return null;
  const top = last.top || 0, S = last.sets.filter(s => (s.w || 0) >= top * .98 && s.r), step = STEP[x.equip] || 2.5; if (!S.length) return null;
  const low = Math.min(...S.map(s => s.r)), gap = daysBetween(last.date, now);
  if (!top) return (x.equip === 'bodyweight' || x.equip === 'band') && low < 40 ? { w: 0, r: low + 1, why: `One more than last time’s ${low}.` } : null;
  if (gap > 35) { const f = gap > 180 ? .75 : gap > 90 ? .8 : .9; return { w: Math.max(BAR[x.equip] || step, Math.floor(top * f / step) * step), r: Math.max(5, Math.min(low, 12)), why: `Lighter than last time’s ${top} kg, as it has been ${gap > 700 ? `${Math.round(gap / 365)} years` : gap > 70 ? `${Math.round(gap / 30)} months` : `${Math.round(gap / 7)} weeks`}.` }; }
  // Which range this person works in, judged by their recent top sets of this exercise.
  const usual = sessions.slice(-8).flatMap(s => s.sets.filter(q => q.w >= s.top * .98).map(q => q.r)).sort((a, b) => a - b), mid = usual[usual.length >> 1], [lo, hi] = BANDS.find(b => mid <= b[1]) || BANDS[3];
  // What was said about effort beats counting reps: plenty left means the weight is light, nothing left means it is enough for now.
  const said = S.map(s => s.left).filter(v => v != null), room = said.length === S.length ? Math.min(...said) : null;
  if (room >= 4 && low >= lo) return { w: top + step, r: Math.max(lo, low - 1), why: `You had 4 or more left on every set at ${top} kg.` };
  if (said.at(-1) === 0 && low < hi) return { w: top, r: low, why: `Your last set at ${top} kg took everything. Match it before you add more.` };
  if (low >= hi) return { w: top + step, r: Math.max(lo, hi - 2), why: `You got ${low} or more on every set at ${top} kg.` };
  return { w: top, r: low + 1, why: `Last time your lowest set at ${top} kg was ${low}. Beat it.` };
}
/** Lighter sets that lead up to the first heavy one. */
export function warmups(x, top, reps = 8) {
  const step = STEP[x.equip] || 2.5, bar = BAR[x.equip] || 0; if (!(top > 0)) return [];
  const heavy = top >= Math.max(60, bar * 2.5), plan = heavy ? [[.4, 8], [.6, 5], [.8, reps <= 6 ? 2 : 3]] : top > bar * 1.4 ? [[.5, 8], [.75, 4]] : [], out = [];
  if (bar && heavy) out.push({ w: bar, r: 10 });
  for (const [f, r] of plan) { const w = Math.max(bar || step, Math.round(top * f / step) * step); if (w < top && w > (out.at(-1)?.w || 0)) out.push({ w, r }); }
  return out.map(s => ({ ...s, warm: true, done: false }));
}
/** Entries joined to the next with `pair` are done in turn. Gives the whole run that entry n sits in. */
export function chain(entries, n) { let a = n, b = n; while (a > 0 && entries[a - 1].pair) a--; while (entries[b].pair && entries[b + 1]) b++; return entries.slice(a, b + 1); }
/** After ticking a set of `e`: the entry to go to next in its run, and whether to rest first. */
export function turn(run, e) {
  const count = q => q.sets.filter(s => s.done && !s.warm).length, open = q => q.sets.some(s => !s.done), at = run.indexOf(e), n = count(e), later = run.slice(at + 1).find(q => open(q) && count(q) < n);
  return later ? { to: later, rest: false } : { to: run.find(open) || null, rest: true };
}
export const CALM = [['even', 'Steady', 'A settled, even rhythm for any time of day', [['Breathe in', 5], ['Breathe out', 5]]], ['box', 'Box', 'Four equal sides, to steady yourself before a big lift', [['Breathe in', 4], ['Hold', 4], ['Breathe out', 4], ['Hold', 4]]], ['wind', 'Wind down', 'Longer breaths out, for the end of the day', [['Breathe in', 4], ['Breathe out', 6]]]];
/** Where a breathing pattern is after t seconds: the step, how far through it, and how full the lungs are. */
export function breath(steps, t) {
  const len = steps.reduce((a, s) => a + s[1], 0); let u = t % len, i = 0; while (u >= steps[i][1]) u -= steps[i++][1];
  const f = u / steps[i][1], name = steps[i][0], ease = .5 - Math.cos(Math.PI * f) / 2, full = name === 'Breathe in' ? ease : name === 'Breathe out' ? 1 - ease : steps[(i + steps.length - 1) % steps.length][0] === 'Breathe in' ? 1 : 0;
  return { i, name, left: Math.ceil(steps[i][1] - u), full, rounds: Math.floor(t / len) };
}
