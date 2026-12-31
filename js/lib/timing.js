// Moving a plan about: pausing it, putting it off, skipping a week, going back or starting again. Each gives back a changed plan and leaves the one it was given alone.
import { addDays, daysBetween, weekStart } from './dates.js';
import { progress, owns } from './plan.js';
import { liveLife } from './life.js';
import { schedule } from './week.js';
import * as E from './events.js';
const uniq = l => [...new Set(l)], days = (a, b) => daysBetween(a, b) + 1, LONG = 365;
export const isEvent = p => p.kind === 'event';
/** Whatever has the plan stopped today, or null. Being ill or away counts too. */
export const paused = (p, now) => liveLife(p, now).find(l => l.rest) || null;
/** A pause still to come. */
export const coming = (p, now) => (p.life || []).filter(l => l.rest && l.from > now).sort((a, b) => a.from < b.from ? -1 : 1)[0] || null;
/** When the next session is, and when the plan would finish. */
export function outlook(p, workouts, now) {
  if (isEvent(p)) { const g = E.standingOf(p, workouts, now); return { next: g.next?.date || null, end: p.date, left: g.all.filter(a => a.date >= now && !g.done.has(`${a.w}-${a.d}`) && !g.skip.has(`${a.w}-${a.d}`)).length }; }
  const l = schedule(p, workouts, now, addDays(now, 7 * (p.weeks + 60))); return { next: l[0]?.date || null, end: l.at(-1)?.date || null, left: l.length };
}
const weekAt = (p, date) => Math.floor(daysBetween(weekStart(p.start), date) / 7);
/** Weeks of an event plan that a break takes at least half of. */
export function lost(p, from, to) { const by = new Map(); for (const a of E.agenda({ ...p, life: [] })) if (a.d < p.on7.length) { const r = by.get(a.w) || [0, 0]; r[0]++; if (a.date >= from && a.date <= to) r[1]++; by.set(a.w, r); } return [...by].filter(([, [n, off]]) => off * 2 >= n && off).length; }
/** What a break changes about the weeks after it. An event plan can go back over what was missed; any other can start with a lighter week. */
function mend(p, l, { how, ease }) {
  const n = days(l.from, l.to); if (n < 5) return p;
  if (!isEvent(p)) return ease && !p.kind ? { ...p, life: [...p.life, { kind: 'gentle', from: addDays(l.to, 1), to: addDays(l.to, 7), after: true }] } : p;
  const w = weekAt(p, addDays(l.to, 1)), gone = lost(p, l.from, l.to), fix = {}; if (w < 1 || w >= p.weeks - 1) return p; const q = { ...p, asked: Math.max(p.asked ?? 0, w) };
  if (how === 'back' && gone) { fix.back = Math.min(gone, 4); q.back = [...(p.back || []), ...Array(fix.back).fill(w)]; } if (ease && !p.ease?.includes(w)) { fix.ease = true; q.ease = [...(p.ease || []), w]; }
  return { ...q, life: q.life.map(x => x === l ? { ...l, fix: { ...fix, w } } : x) };
}
/** Takes back what a break had put in place for afterwards. */
function unmend(p, l) {
  const q = { ...p, life: (p.life || []).filter(x => x !== l && !(x.kind === 'gentle' && x.after)) }, f = l.fix; if (!f) return q;
  if (f.back) { let n = f.back; q.back = (p.back || []).filter(b => !(b === f.w && n-- > 0)); } if (f.ease) q.ease = (p.ease || []).filter(x => x !== f.w); return q;
}
const clear = (p, now) => { let q = p; for (const l of (p.life || []).filter(x => x.rest && x.to >= now)) q = l.from < now ? finish(q, l, now, {}) : unmend(q, l); return q; };
const finish = (p, l, now, o) => { const q = unmend(p, l), end = { ...l, to: addDays(now, -1) }; delete end.open; delete end.fix; return mend({ ...q, life: [...q.life, { ...end, kind: 'hold' }].slice(-20) }, end, o); };
/** Stops a plan from one day to another. Leave `to` out to stop it until someone says otherwise. */
export function pause(p, from, to, now, o = {}) {
  const l = { kind: 'hold', from, to: to || addDays(from, LONG), rest: true, ...(!to && { open: true }) }, q = clear(p, now), r = { ...q, life: [...(q.life || []), l] }; return to ? mend(r, l, o) : r;
}
/** Carries on from today. */
export function resume(p, now, o = {}) {
  const l = paused(p, now); if (!l) { const c = coming(p, now); return c ? unmend(p, c) : p; } const q = unmend(p, l); if (l.from >= now) return q;
  const end = { ...l, kind: 'hold', to: addDays(now, -1) }; delete end.open; delete end.fix; return mend({ ...q, life: [...q.life, end].slice(-20) }, end, o);
}
/** Puts the next session off by so many days, and everything after it with it. */
export function delay(p, n, workouts, now) { const at = outlook(p, workouts, now).next || now; return pause(p, now, addDays(at, n - 1), now); }
const keys = p => Array.from({ length: p.weeks }, (_, w) => p.days.map((_, d) => `${w}-${d}`)).flat();
/** Lets a week go. Anything already done in it stays done. */
export function skipWeek(p, w, workouts, now) {
  const done = isEvent(p) ? E.standingOf(p, workouts, now).done : progress(p, workouts).done, l = isEvent(p) ? E.agenda(p).filter(a => a.w === w && a.d < p.keys.length && a.date >= now).map(a => `${a.w}-${a.d}`) : keys(p).filter(k => +k.split('-')[0] === w);
  return { ...p, skip: uniq([...(p.skip || []), ...l.filter(k => !done.has(k))]) };
}
/** Goes to another week. Ahead: what is in between is let go. Back: those weeks are there to be done again, and the workouts stay in the log. */
export function goTo(p, w, workouts, at) {
  const again = workouts.some(x => owns(p, x) && x.plan.w >= w), q = { ...p, moved: {}, ...(again && { redo: [...(p.redo || []).filter(r => r.w < w), { w, at }] }) }, done = progress(q, workouts).done;
  return { ...q, skip: keys(p).filter(k => +k.split('-')[0] < w && !done.has(k)) };
}
/** From week one, today. For an event the weeks are laid out again, up to the same date. */
export function restart(p, workouts, now, at, ctx) {
  const { life, back, ease, calm, asked, skip, moved, alt, fit, since, coach, reset, slots, ...rest } = p, redo = workouts.some(x => owns(p, x)) ? [{ w: 0, at }] : [];
  if (!isEvent(p)) return { ...rest, start: now, skip: [], moved: {}, redo };
  const q = { ...rest, start: now, skip: [], opts: { ...p.opts, side: p.opts?.side?.date > now ? p.opts.side : undefined } }; return { ...E.renew(q, ctx), start: now, skip: [], redo };
}
/** Whether there is still time to begin an event plan again. */
export const canRestart = (p, now) => !isEvent(p) || E.weeksTo(now, p.date) >= 3;
