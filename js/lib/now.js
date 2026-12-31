// What matters at this point in the day. Pure, so it can be tested.
/** The ways Today can be laid out: [key, name, one line about it]. The first is how it has always been. */
export const LAYOUTS = [
  ['all', 'Everything', 'Every part, one under the other, in your order'],
  ['now', 'Right now', 'One thing to do next, chosen by the time of day, with the rest as short lines'],
  ['list', 'Checklist', 'Your day from top to bottom, ticked off as you go'],
  ['tiles', 'At a glance', 'Food, sleep, water, body and recovery side by side']];
export const layoutOf = p => LAYOUTS.some(l => l[0] === p?.layout) ? p.layout : 'all';
export const greeting = h => h >= 4 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : 'Good evening';
/** The hour someone usually starts training, from their last dozen timed workouts. Null until there are five. */
export function usualHour(workouts) { const l = workouts.filter(w => w.start && w.end).slice(0, 12).map(w => new Date(w.start).getHours()).sort((a, b) => a - b); return l.length < 5 ? null : l[Math.floor(l.length / 2)]; }
const MAIN = h => h < 4 ? null : h < 11 ? 'b' : h < 15 ? 'l' : h >= 17 && h < 22 ? 'd' : null;
/** The one thing to put first. due: training left today. meals: the meals logged so far. usual: when they tend to train. */
export function lead({ h, due, did, meals, usual }) {
  if (h >= 22 || h < 4) return 'sleep'; const m = MAIN(h), hungry = m && !meals.includes(m) ? m : null;
  // Someone who trains after work is not told to train over breakfast.
  if (due) return hungry && usual != null && usual - h >= 3 ? 'meal' : 'train';
  return hungry ? 'meal' : did ? 'done' : 'rest';
}
/** Today's list, in the order a day goes. Training sits where it usually happens. */
export function dayList({ due, did, usual, meals, sleep, water, goal }) {
  const at = usual ?? 17, l = [{ k: 'sleep', at: 7, done: !!sleep }, { k: 'b', at: 8, done: meals.includes('b') }, { k: 'l', at: 12.5, done: meals.includes('l') }, { k: 'd', at: 18.5, done: meals.includes('d') }, { k: 'water', at: 21, done: water >= goal }];
  if (due || did) l.push({ k: 'train', at: at + .2, done: !due && !!did }); return l.sort((a, b) => a.at - b.at);
}
/** Foods someone has had at this meal on two days or more lately, most often first, each with the amount they last had. Quick entries have no name worth repeating. */
export function regulars(diary, meal, from, now, n = 3) {
  const m = new Map(); for (const d of Object.keys(diary).filter(d => d >= from && d < now).sort()) for (const i of diary[d]?.items || []) { if (i.meal !== meal || !i.f?.name || i.f.src === 'q') continue; const k = i.f.id || i.f.name, o = m.get(k) || { days: new Set() }; o.days.add(d); Object.assign(o, { f: i.f, g: i.g, last: d }); m.set(k, o); }
  return [...m.values()].filter(o => o.days.size > 1).sort((a, b) => b.days.size - a.days.size || (a.last < b.last ? 1 : -1)).slice(0, n).map(({ f, g }) => ({ f, g }));
}
