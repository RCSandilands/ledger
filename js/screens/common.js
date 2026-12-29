import { S, ex, index, exMap, startWorkout, newEntry, uid, setRest, persistActive, shelve, emit } from '../lib/store.js';
import { achievements, records, kindOf, kg, kg1, setText, working, workoutVolume, setCount, tonnes, many } from '../lib/stats.js';
import { fMonthShort, today } from '../lib/dates.js';
import { go, toast, confirmSheet, html, openSheet, closeSheet, useStore, Icon } from '../ui/kit.js';
import { MUSCLES } from '../lib/muscles.js';

export const joinWords = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
const sentence = a => { const s = joinWords(a); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : ''; };
export function workoutTitle(w) {
  if (w.name) return w.name;
  const c = {}; w.entries.forEach(e => { const k = ex(e.ex).category; c[k] = (c[k] || 0) + e.sets.length; });
  const top = Object.entries(c).sort((a, b) => b[1] - a[1]), max = top[0]?.[1] || 0;
  return sentence(top.filter(([, n]) => n >= max * .35).slice(0, 3).map(([k]) => k)) || 'Empty workout';
}
export const muscleWords = l => sentence(l.map(m => MUSCLES[m]));
export const exNames = (w, n = 3) => { const a = w.entries.map(e => ex(e.ex).name); return a.slice(0, n).join(', ') + (a.length > n ? ` and ${a.length - n} more` : ''); };
/** How much a workout came to: distance or time when it was only that, otherwise its sets. */
export const sizeOf = w => { const l = w.entries.flatMap(e => e.sets), n = setCount(w), d = l.reduce((a, s) => a + (s.d || 0), 0), t = l.reduce((a, s) => a + (s.t || 0), 0); return n && l.every(s => (s.d || s.t) && !s.r) && (d || t) ? d ? `${Math.round(d * 10) / 10} km` : `${Math.max(1, Math.round(t / 60))} min` : `${n} ${n === 1 ? 'set' : 'sets'}`; };
export const minutes = w => w.start && w.end ? Math.max(1, Math.round((w.end - w.start) / 6e4)) : null;
export const awardText = a => a.kind === 'since' ? `Best since ${fMonthShort(a.since)}` : a.text;

/** The best thing each exercise achieved in a finished workout. */
export function workoutAwards(w) {
  return w.entries.flatMap(e => {
    const all = index().get(e.ex) || [], at = all.findIndex(s => s.wid === w.id), past = at < 0 ? all.filter(s => s.date < w.date) : all.slice(0, at);
    if (!past.length) return [];
    const rank = { weight: 4, e1rm: 3, reps: 2, since: 1 }, found = e.sets.flatMap((s, i) => achievements(past, e.sets.slice(0, i), s, w.date).map(a => ({ ...a, set: s, x: ex(e.ex) })));
    return found.sort((a, b) => rank[b.kind] - rank[a.kind] || b.set.w - a.set.w || b.set.r - a.set.r).slice(0, 1);
  });
}
export const bestText = (x, sessions) => {
  const k = kindOf(x, sessions), r = records(sessions || []);
  if (k === 'cardio') return r.dist ? `${kg(r.dist.v)} km` : r.time ? setText({ t: r.time.v }) : '';
  return k === 'reps' ? (r.reps ? many(r.reps.v, 'rep') : '') : r.weight ? `${kg(r.weight.v)} kg` : '';
};
/** Back to the open workout, the way it was being followed. */
export const reopen = () => go(S.active?.guide && !S.active.duo ? 'guided' : 'workout');
/** Only one workout is open at a time. Starting another puts this one aside. */
export function begin(entries, name, extra) {
  const run = () => { startWorkout(entries, name, extra); if (S.profile.guide && entries.length) { S.active.guide = true; persistActive(); } reopen(); };
  if (S.active && S.active.entries.some(e => e.sets.some(s => s.done))) confirmSheet({ title: 'A workout is already open', body: 'It will be stopped, with your ticked sets kept. You can resume it from Train.', yes: 'Stop it and start this one', danger: false, run: () => { shelve(); run(); } });
  else run();
}
export const repeatWorkout = w => begin(w.entries.map(e => ({ id: uid(), ex: e.ex, note: '', ...(e.pair && { pair: true }), sets: e.sets.map(s => ({ ...s, done: false })) })), w.name || '');
export const startRoutine = r => begin(r.items.map(i => newEntry(i.ex, i.sets, i.reps)), r.name);
