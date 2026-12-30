// One week, with everything that is planned or done on each day. Pure, so it can be tested.
import { addDays, daysBetween, weekStart } from './dates.js';
import { progress, dueDate, estimate, inWeek, itemAt, nameAt } from './plan.js';
import { resting } from './life.js';
import { classOn, classById, minutesOf } from './classes.js';
import { runParts, total, runOf, nounOf } from './programmes.js';
import * as E from './events.js';
import { slotOf, startOf, rank, before, whenIs } from './slots.js';
const wd = d => daysBetween(weekStart(d), d);
/** The sessions still to do, each with the day it falls on. One that was moved keeps its new day until that day has gone. */
export function schedule(p, workouts, now, until) {
  const g = progress(p, workouts), out = [], on7 = p.on7?.length ? p.on7 : [0, 2, 4], ok = m => m && m.to >= now; let d = dueDate(p, workouts, now);
  const slot = () => { for (let i = 0; i < 120 && (!on7.includes(wd(d)) || resting(p, d)); i++) d = addDays(d, 1); const x = d; d = addDays(d, 1); return x; };
  for (let w = 0; w < p.weeks; w++) for (let i = 0; i < p.days.length; i++) {
    const k = `${w}-${i}`; if (g.done.has(k) || g.skip.has(k)) continue; const m = p.moved?.[k];
    // A moved session still uses up the day it came from, unless that day has already passed.
    if (ok(m)) { if (m.was >= now) slot(); if (m.to <= until) out.push({ w, d: i, k, date: m.to, moved: true }); } else { const date = slot(); if (date <= until) out.push({ w, d: i, k, date }); }
    if (d > until && !Object.values(p.moved || {}).some(ok)) return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }
  return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
/** One week of a plan, day by day, with its rest days. Each day: { date, l: [{ d, k, done, skip, moved }] }. Sessions with no day of their own, such as skipped ones, come back in `loose`. */
export function planWeek(p, workouts, now, w) {
  const g = progress(p, workouts), all = schedule(p, workouts, now, addDays(now, 7 * (p.weeks + 8))), due = new Map(all.map(s => [s.k, s])), rows = p.days.map((_, d) => { const k = `${w}-${d}`, done = g.done.get(k), s = due.get(k); return { d, k, done, skip: g.skip.has(k), moved: s?.moved, date: done?.date || (p.on ? s?.date : null) || null }; });
  const dated = rows.filter(r => r.date).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.d - b.d), loose = rows.filter(r => !r.date); if (!dated.length) return { days: [], loose };
  const last = dated.at(-1).date, first = g.next?.w === w && p.on && now < dated[0].date ? now : dated[0].date, after = all.find(s => s.w > w)?.date, full = addDays(first, 6), stop = !p.on ? last : after && after <= full ? addDays(after, -1) : full, to = stop > last ? stop : last, days = [];
  for (let d = first; d <= to; d = addDays(d, 1)) { const l = dated.filter(r => r.date === d); if (l.length || p.on && daysBetween(first, to) < 11 || d === now) days.push({ date: d, l }); }
  return { days, loose };
}
/** What to do next, and when. */
export const upNext = (p, workouts, now) => schedule(p, workouts, now, addDays(now, 120))[0] || null;
const describe = (p, w, d) => {
  const day = p.days[d]; if (p.kind === 'run') { const l = runParts(p, w, d); return { icon: { ride: 'bike', swim: 'drop' }[nounOf(p)] || 'run', name: w === p.weeks - 1 && d === 2 ? runOf(p)?.at || 'Last run' : `${p.name}, ${nounOf(p)} ${d + 1}`, mins: Math.round(total(l) / 60) }; }
  const c = classOn(day, w); if (c) return { icon: 'play', name: c.name, mins: minutesOf(c) }; return { icon: 'dumbbell', name: nameAt(p, w, d), mins: estimate({ items: day.items.filter(i => inWeek(i, w)).map(i => itemAt(i, w)) }) };
};
const took = w => { const m = w.end && w.start ? Math.round((w.end - w.start) / 6e4) : 0; return m > 0 && m < 360 ? m : 0; };
/** Seven days from `from`. Each has done, due, meals and notes. */
export function weekOf(S, from, now, title = w => w.name || 'Workout') {
  const to = addDays(from, 6), days = Array.from({ length: 7 }, (_, i) => ({ date: addDays(from, i), done: [], due: [], meals: [], todo: S.days[addDays(from, i)]?.todo || [] })), at = d => days[daysBetween(from, d)];
  for (const w of S.workouts) if (w.date >= from && w.date <= to) at(w.date).done.push({ id: w.id, name: title(w), mins: took(w), icon: w.cls ? 'play' : w.entries.every(e => e.sets.every(s => s.d)) ? 'run' : 'dumbbell' });
  if (to >= now) for (const p of S.plans.filter(x => x.on)) {
    const when = (d, k) => { const slot = slotOf(p, S.profile, d, k); return slot ? { slot, time: startOf(slot, S.profile) } : {}; };
    if (p.kind === 'event') { const g = E.standingOf(p, S.workouts, now); for (const a of g.all) { const k = `${a.w}-${a.d}`; if (a.date < now || a.date < from || a.date > to || g.done.has(k) || g.skip.has(k)) continue; const s = E.sess(p, a.w, a.d); at(a.date).due.push({ pid: p.id, w: a.w, d: a.d, k, name: s.name, mins: s.mins, icon: s.kind === 'race' ? 'flag' : s.kind === 'lift' ? 'dumbbell' : 'run', fixed: true, ...(s.kind !== 'race' && when(a.date, k)) }); } continue; }
    for (const s of schedule(p, S.workouts, now, to)) if (s.date >= from && s.date >= now) at(s.date).due.push({ pid: p.id, w: s.w, d: s.d, k: s.k, moved: s.moved, ...describe(p, s.w, s.d), ...when(s.date, s.k) });
  }
  for (const d of days) if (d.due.length > 1) d.due.sort((a, b) => rank(a.slot) - rank(b.slot));
  if (S.eat?.days) S.eat.days.forEach((l, i) => { const d = addDays(S.eat.start, i); if (d >= from && d <= to) at(d).meals = l; });
  return days.map(d => ({ ...d, didMins: d.done.reduce((a, x) => a + x.mins, 0), dueMins: d.due.reduce((a, x) => a + x.mins, 0) }));
}
/** Reminders for the next fortnight, worked out ahead so the phone can show them without Ledger being open. After two weeks away they stop by themselves. */
/** `safe` is true while the phone is already saving copies by itself. */
export function reminders(S, now, clock, title, safe) {
  const r = S.profile?.remind || {}, out = [], add = (date, time, title, body, to, id) => { const [h, m] = time.split(':').map(Number), at = new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8), h, m).getTime(); if (at > clock) out.push({ at, title, body, to, id }); };
  const days = [...weekOf(S, now, now, title), ...weekOf(S, addDays(now, 7), now, title)];
  for (const d of days) {
    const first = d.date === now;
    // A session with a time of day has its own reminder, half an hour ahead. The rest share the usual one.
    const loose = d.due.filter(x => !x.time); if (r.train) for (const x of d.due) if (x.time) add(d.date, before(x.time), x.name, `${whenIs(now, x.slot, now)} at ${x.time}, about ${x.mins} minutes.`, 'today', 'train');
    if (r.train && loose.length && !(first && d.done.length)) add(d.date, r.train, loose.length > 1 ? 'Two things planned today' : loose[0].name, loose.length > 1 ? loose.map(x => x.name).join(', ') : `About ${loose[0].mins} minutes. Ready when you are.`, 'today', 'train');
    if (r.water && !(first && (S.days[now]?.water || 0) >= S.profile.water)) for (const t of ['11:00', '14:00', '17:00']) add(d.date, t, 'Time for a drink', `Your goal is ${S.profile.water / 1000} litres today.`, 'today', 'water');
    if (r.food && !(first && S.diary[now]?.items?.length)) add(d.date, r.food, 'Log what you ate', 'A rough entry is better than none.', 'food', 'food');
    if (r.bed) add(d.date, r.bed, 'Start winding down', `Your goal is ${S.profile.sleep} hours.`, 'calm', 'bed');
    if (r.weigh && wd(d.date) === (r.weighDay ?? 0) && !S.bodyweight.some(b => b.date === d.date)) add(d.date, r.weigh, 'Weigh in', 'Same time, same scales. The trend matters more than today.', 'wellbeing', 'weigh');
  }
  if (r.backup && !safe) { const p = S.profile, due = p.lastBackup ? addDays(p.lastBackup, p.backEvery || 14) : now, from = due > now ? due : now; for (const d of days) if (d.date >= from && daysBetween(from, d.date) % 4 === 0) add(d.date, r.backup, 'Save a copy of your log', p.lastBackup ? 'It only lives on this phone. A backup takes a few seconds.' : 'Nothing is saved anywhere else yet. A backup takes a few seconds.', 'settings/data', 'backup'); }
  if (r.check) for (const d of days) if (wd(d.date) === 6) add(d.date, r.check, 'Weekly check-in', 'How the week went, and one thing to try next.', 'checkin', 'check');
  return out.sort((a, b) => a.at - b.at).slice(0, 80);
}
