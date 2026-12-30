// The workout that is open: which exercise is in view, changing the list, what to add, how it is going, and what the lock screen says.
import { chain } from './coach.js';
import { facing, placeText } from './guide.js';
import { working, volume, kindOf, setText, many, kg, muscleSets, achievements } from './stats.js';
import { addDays } from './dates.js';
/** Every set ticked, the other person's as well when two people share one. */
export const allDone = e => { const l = [...e.sets, ...(e.mate?.sets || [])]; return l.length > 0 && l.every(s => s.done); };
/** The exercises shown in full, by id. It is the one chosen, or the first with a set to do, with whatever it is supersetted with. */
export function inView(w, all) {
  if (all) return new Set(w.entries.map(e => e.id)); const e = w.entries.find(q => q.id === w.open) || (w.open === '' ? null : w.entries.find(q => !allDone(q)));
  return new Set(e ? chain(w.entries, w.entries.indexOf(e)).map(q => q.id) : []);
}
/** Where to go once an exercise is finished: the next one down with something to do, then any left above. Null stays put. */
export function after(w, e) {
  const at = w.entries.indexOf(e), run = chain(w.entries, at); if (at < 0 || !run.every(allDone)) return null; const end = w.entries.indexOf(run.at(-1));
  return [...w.entries.slice(end + 1), ...w.entries.slice(0, end + 1)].find(q => !allDone(q)) || { id: '' };
}
/** Takes one out without leaving its neighbours tied to the wrong thing. Returns how to put it back. */
export function takeOut(w, e) {
  const at = w.entries.indexOf(e), p = w.entries[at - 1], was = p?.pair; if (at < 0) return () => {}; if (was && !e.pair) delete p.pair; w.entries.splice(at, 1); if (w.open === e.id) delete w.open;
  return () => { if (was) p.pair = true; w.entries.splice(Math.min(at, w.entries.length), 0, e); };
}
/** Moves one to another place. Dropped inside a superset it joins it, otherwise it stands alone. */
export function moveTo(w, from, to) {
  const e = w.entries[from]; if (!e || from === to || to < 0 || to >= w.entries.length) return false; takeOut(w, e); if (w.entries[to - 1]?.pair) e.pair = true; else { delete e.pair; delete e.main; } w.entries.splice(to, 0, e); return true;
}
/** Puts new ones after what is being done now, or at the end. */
export function putIn(w, list, next) {
  if (!next) return void w.entries.push(...list); const v = inView(w), last = w.entries.findLastIndex(e => v.has(e.id)), at = last < 0 ? w.entries.length : last + 1; w.entries.splice(at, 0, ...list); if (last < 0) w.open = list[0]?.id;
}
/** One more or one fewer set. Sets already done are never taken away. */
export function setCountTo(e, n) {
  while (e.sets.length < n && e.sets.length < 20) { const { left, at, done, ...s } = e.sets.at(-1) || { w: 0, r: 10 }; e.sets.push({ ...s, warm: false, done: false }); }
  while (e.sets.length > Math.max(1, n) && !e.sets.at(-1).done) e.sets.pop();
}
/** What an exercise asks for, in a few words. */
export function planText(e, timed) {
  const l = e.sets.filter(s => !s.warm), n = l.length || e.sets.length; if (!n) return 'No sets yet'; const s = l.length ? l : e.sets, one = v => new Set(s.map(v)).size === 1, top = Math.max(...s.map(q => q.w || 0));
  if (timed || s.some(q => q.d || q.t && !q.r)) { const t = one(setText) ? setText(s[0]) : ''; return `${many(n, 'set')}${t ? `, ${t}` : ''}`; }
  const lo = Math.min(...s.map(q => q.r || 0)), hi = Math.max(...s.map(q => q.r || 0)); return `${many(n, 'set')} of ${lo === hi ? lo : `${lo} to ${hi}`}${top ? `, ${one(q => q.w || 0) ? '' : 'up to '}${kg(top)} kg` : ''}`;
}
/** What is usually done with what is in the workout, or done most often when nothing is. Never anything already in it. */
export function goesWith(w, workouts, now, n = 5) {
  const have = new Set(w.entries.map(e => e.ex)), from = addDays(now, -365), score = new Map();
  for (const x of workouts) { if (x.date < from) continue; const ids = [...new Set(x.entries.map(e => e.ex))], hit = ids.filter(i => have.has(i)).length; if (have.size && !hit) continue; for (const i of ids) if (!have.has(i)) score.set(i, (score.get(i) || 0) + (hit || 1)); }
  return [...score].filter(s => s[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, n).map(s => s[0]);
}
const MEASURE = { kg: s => (s.w || 0) * (s.r || 0), reps: s => s.r || 0, km: s => s.d || 0, sec: s => s.t || 0 };
/** How the workout is going: each exercise set by set beside last time, the running total, what is left and any records. */
export function soFar(w, index, exs, now = Date.now()) {
  const rows = w.entries.map(e => {
    const x = exs.get(e.ex) || { id: e.ex, name: e.ex, muscles: { p: [], s: [] } }, past = (index.get(e.ex) || []).filter(s => s.wid !== w.id && s.date <= w.date), last = past.at(-1), mine = working(e), done = mine.filter(s => s.done), was = (last?.all || []).filter(s => !s.warm), all = [...mine, ...was];
    const m = all.some(s => s.w && s.r) ? 'kg' : all.some(s => s.d) ? 'km' : all.some(s => s.t && !s.r) ? 'sec' : 'reps', k = m === 'kg' && x.load === 'each' ? 2 : 1, v = s => MEASURE[m](s) * k, sum = l => l.reduce((a, s) => a + v(s), 0);
    const best = done.flatMap(s => achievements(past, e.sets.slice(0, e.sets.indexOf(s)).filter(q => q.done), s, w.date).filter(a => a.kind !== 'since').map(a => ({ ...a, set: s, x }))).at(-1);
    return { e, x, m, kind: kindOf(x, past), sets: mine.map(s => ({ v: v(s), done: !!s.done, t: setText(s) })), was: was.map(s => ({ v: v(s), t: setText(s) })), date: last?.date || null, now: sum(done), last: sum(was), done: done.length, best };
  });
  const lift = rows.filter(r => r.m === 'kg'), ticked = w.entries.flatMap(e => e.sets.filter(s => s.done)), n = w.entries.reduce((a, e) => a + e.sets.length, 0), end = w.held || now;
  const kgOf = new Map(w.entries.map(e => [e, exs.get(e.ex)?.load === 'each' ? 2 : 1])); let sum = 0;
  // Warm-ups count towards what was lifted, as they do everywhere else.
  const line = w.entries.flatMap(e => e.sets.filter(s => s.done && s.at).map(s => ({ at: s.at, kg: (s.w || 0) * (s.r || 0) * kgOf.get(e), ex: e.ex, t: setText(s) }))).sort((a, b) => a.at - b.at).map(p => ({ ...p, min: Math.max(0, (p.at - w.start) / 6e4), v: sum += p.kg }));
  const gaps = line.slice(1).map((p, i) => p.at - line[i].at).filter(g => g > 5000 && g < 9e5).sort((a, b) => a - b), each = gaps.length >= 3 ? gaps[gaps.length >> 1] : 0, left = n - ticked.length;
  const lifted = w.entries.reduce((a, e) => a + volume(e.sets.filter(s => s.done), exs.get(e.ex)), 0), before = lift.reduce((a, r) => a + r.last, 0);
  const did = { ...w, entries: w.entries.map(e => ({ ...e, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length) };
  return { rows, n, done: ticked.length, left, lifted, before, line, reps: ticked.reduce((a, s) => a + (s.r || 0), 0), each, mins: Math.max(0, (end - w.start) / 6e4), toGo: each && left ? Math.max(1, Math.round(each * left / 6e4)) : 0, records: rows.map(r => r.best).filter(Boolean), muscles: muscleSets([did], exs, w.date, w.date) };
}
/** What the phone shows outside Ledger while a workout is open. Null when there is nothing to show. */
export function onLock(w, rest, name, say, now = Date.now()) {
  if (!w || w.duo || !w.entries.length) return null; const st = facing(w), s = st.now, set = q => q.k === 'warm' ? 'Warm-up' : `${placeText(q)}${say(q.e.sets[q.i]) ? `, ${say(q.e.sets[q.i])}` : ''}`, ex = q => name(q.k === 'warm' ? q.p.ex : q.e.ex), on = rest && rest.end > now;
  return { to: w.guide ? 'guided' : 'workout', start: w.start, held: w.held || 0, n: st.n, of: st.list.length, t: s ? ex(s) : 'All your sets are done', s: s ? set(s) : 'Open Ledger to finish the workout', done: !s, rest: on && !rest.hold ? rest.end : 0, total: on ? rest.total : 0, hold: on && rest.hold ? rest.end : 0, what: on && rest.hold ? rest.hold.name : '' };
}

/* Stopping part way, and picking up again */
export const counts = w => { const l = w.entries.flatMap(e => [...e.sets, ...(w.duo ? e.mate?.sets || [] : [])]); return { all: l.length, done: l.filter(s => s.done).length }; };
/** A stopped workout, running again from now. The time it was stopped is not counted, and it belongs to the day it is finished. */
export function woken(w, now, day) { const a = structuredClone(w), by = now - (a.held || now); a.start += by; for (const e of a.entries) for (const s of [...e.sets, ...(e.mate?.sets || [])]) if (s.at) s.at += by; delete a.held; a.date = day; return a; }
/** Lifting logged here today or yesterday can be opened again. Runs, classes and shared workouts cannot. */
export const canReopen = (w, day) => { const d = (Date.parse(day) - Date.parse(w.date)) / 864e5; return d >= 0 && d <= 1 && w.src === 'ledger' && !w.cls && !w.track && !w.watch && !w.run && !w.with && !w.pair && w.start > 0 && w.end > w.start && w.entries.length > 0; };
/** A finished workout as it was before it was finished. `full` is what was open then, if it is still kept. */
export function unfinished(w, full) {
  const src = full?.id === w.id ? full : { ...w, entries: w.entries.map(e => ({ ...e, sets: e.sets.map(s => ({ ...s, done: true })) })) }, a = structuredClone(src);
  a.entries.forEach((e, i) => { e.id ||= `${w.id}-${i}`; e.sets.forEach(s => { if (s.done) s.at ||= w.end; }); }); Object.assign(a, { start: w.start, end: null, held: w.end, name: w.name, note: w.note, again: true }); delete a.open; return a;
}
