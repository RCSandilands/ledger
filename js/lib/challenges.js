// Challenges: a few weeks with a small number of sessions a week and a few daily habits. Missed days are left blank, never counted against anyone.
import { addDays, daysBetween, weekStart } from './dates.js';
import { classById } from './classes.js';
/** Daily habits. auto fills itself in from what is already logged. */
export const DAILY = {
  water: ['Drink your water', 'drop', (S, d) => (S.days[d]?.water || 0) >= S.profile.water], steps: ['Reach your steps', 'steps', (S, d) => (S.days[d]?.steps || 0) >= S.profile.steps], sleep: ['Seven hours of sleep', 'moon', (S, d) => (S.days[d]?.sleep || 0) >= 7],
  mood: ['Note how you feel', 'heart', (S, d) => !!S.days[d]?.mood], food: ['Log three meals', 'food', (S, d) => new Set((S.diary[d]?.items || []).map(i => i.meal)).size >= 3], walk: ['Ten minutes outside', 'steps'], stretch: ['Stretch for five minutes', 'heart'], screen: ['Screens off before bed', 'moon'], five: ['Five fruit and veg', 'food'],
};
export const TYPES = { any: ['Any session', 'sessions'], strength: ['Strength', 'strength sessions'], cardio: ['Cardio', 'cardio sessions'], class: ['Class', 'classes'], move: ['Stretch class', 'stretch classes'] };
export const CHALLENGES = [
  { id: 'show', name: 'Show up', weeks: 4, col: 'gold', x: 'bodyweight squat', sub: 'Three sessions a week, any kind', about: 'The simplest one. Lift, run, swim or follow a class: it all counts. By the end, turning up is a habit.', week: { any: 3 }, daily: ['water', 'walk'] },
  { id: 'hybrid', name: 'Hybrid', weeks: 6, col: 'blue', x: 'kettlebell goblet squat', sub: 'Lift, move and stretch every week', about: 'Two strength sessions, one of cardio and one class a week. A bit of everything, six weeks running.', week: { strength: 2, cardio: 1, class: 1 }, daily: ['steps', 'water', 'mood'] },
  { id: 'strong', name: 'Eight strong weeks', weeks: 8, col: 'orange', x: 'deadlift', sub: 'Three lifting sessions a week', about: 'Long enough to see the numbers move. It sits on top of whichever lifting programme you follow.', week: { strength: 3 }, daily: ['food', 'sleep'] },
  { id: 'mat', name: 'Four weeks on the mat', weeks: 4, col: 'pink', x: 'the hundred', sub: 'Four classes a week, no jumping needed', about: 'Pick any four classes a week. Finishers count too, so a busy week is still doable.', week: { class: 4 }, daily: ['stretch', 'water'] },
  { id: 'reset', name: 'Sleep and unwind', weeks: 4, col: 'violet', x: 'childs pose', sub: 'Two stretch classes and calmer evenings', about: 'For busy or tired spells. Nothing hard: two stretch classes a week and three small evening habits.', week: { move: 2 }, daily: ['screen', 'sleep', 'mood'] },
];
export const byId = id => CHALLENGES.find(c => c.id === id);
export function typesOf(w, exMap) {
  if (w.cls) return ['any', 'class', ...(classById(w.cls)?.kind === 'move' || w.cls === 'f-stretch' ? ['move'] : [])];
  return ['any', w.entries.length && w.entries.every(e => exMap.get(e.ex)?.category === 'Cardio') ? 'cardio' : 'strength'];
}
export const ticked = (S, run, d, h) => { const t = run.ticks?.[d]?.[h]; return t ?? !!DAILY[h][2]?.(S, d); };
/** Where a challenge stands: this week's sessions, today's habits, and a cell for every day. */
export function standing(S, run, exMap, now) {
  const c = byId(run.id), n = c.weeks * 7, end = addDays(run.start, n - 1), day = daysBetween(run.start, now), work = S.workouts.filter(w => w.date >= run.start && w.date <= end), at = Math.max(0, Math.min(c.weeks - 1, Math.floor(day / 7)));
  const weeks = Array.from({ length: c.weeks }, (_, i) => { const from = addDays(run.start, i * 7), to = addDays(from, 6), l = work.filter(w => w.date >= from && w.date <= to).map(w => typesOf(w, exMap)), need = Object.entries(c.week).map(([k, want]) => ({ k, want, got: l.filter(t => t.includes(k)).length })); return { from, to, need, full: need.every(q => q.got >= q.want) }; });
  const cells = Array.from({ length: n }, (_, i) => { const d = addDays(run.start, i), hit = d > now ? 0 : c.daily.filter(h => ticked(S, run, d, h)).length; return { d, hit, share: hit / c.daily.length, trained: work.some(w => w.date === d), past: d < now, now: d === now, ahead: d > now }; });
  return { c, day, end, over: now > end, weeks, at, cells, sessions: work.length, habits: cells.reduce((a, x) => a + x.hit, 0), full: weeks.filter(w => w.full).length };
}
/** Weeks run from Monday to Sunday, so a challenge starts today only on a Monday. */
export const starts = now => { const m = weekStart(now); return m === now ? [now] : [now, addDays(m, 7)]; };
