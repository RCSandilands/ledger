// The weekly check-in: how a week went, one change to try, and how the last one turned out. Fixed rules, nothing sent anywhere.
import { addDays, daysBetween, weekStart } from './dates.js';
import { totals, veg } from './food.js';
import { review, hours } from './well.js';
const wd = d => daysBetween(weekStart(d), d), mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
/** The week to look at: this one on a Sunday, otherwise the last full one. */
export const weekFor = now => wd(now) === 6 ? weekStart(now) : addDays(weekStart(now), -7);
const used = (S, from) => Array.from({ length: 7 }, (_, i) => addDays(from, i)).some(d => S.days[d] || S.diary[d]?.items?.length) || S.workouts.some(w => w.date >= from && w.date <= addDays(from, 6));
/** Offered from Sunday until Tuesday night, once, and only when there is something to look at. */
export const due = (S, now) => [6, 0, 1].includes(wd(now)) && !(S.profile.checkin?.seen >= weekFor(now)) && used(S, weekFor(now));
const nightGoal = p => Math.min(7, p.sleep - .5), prot = l => totals(l)[6];
/** The small changes on offer. hit says whether a day counted. */
export const FOCUS = {
  sleep: { icon: 'moon', title: 'Get to bed half an hour earlier', unit: 'night', want: 5, to: 'sleep', of: (S, a) => `${hours(a)} or more`, hit: (S, d, a) => S.days[d]?.sleep >= a },
  prot: { icon: 'food', title: 'Add a protein food to one meal a day', unit: 'day', want: 5, to: 'ideas', of: (S, a) => `${a} g of protein or more`, hit: (S, d, a) => prot(S.diary[d]?.items || []) >= a },
  veg: { icon: 'food', title: 'Have one more portion of fruit or veg a day', unit: 'day', want: 5, to: 'food', of: (S, a) => `${a} ${a === 1 ? 'portion' : 'portions'} or more`, hit: (S, d, a) => veg(S.diary[d]?.items || []) >= a },
  water: { icon: 'drop', title: 'Drink a glass of water with each meal', unit: 'day', want: 5, to: 'wellbeing', of: (S, a) => `${Math.round(a / 100) / 10} litres or more`, hit: (S, d, a) => S.days[d]?.water >= a },
  steps: { icon: 'steps', title: 'Add a ten-minute walk to your day', unit: 'day', want: 5, to: 'wellbeing', of: (S, a) => `${a.toLocaleString('en-GB')} steps or more`, hit: (S, d, a) => S.days[d]?.steps >= a },
  train: { icon: 'dumbbell', title: 'Fit in one more session than last week', unit: 'session', want: 2, to: 'week', of: () => 'Any workout counts', hit: (S, d) => S.workouts.some(w => w.date === d) },
  food: { icon: 'food', title: 'Log what you eat on three days', unit: 'day', want: 3, to: 'food', of: () => 'A rough entry is fine', hit: (S, d) => !!S.diary[d]?.items?.length },
  night: { icon: 'moon', title: 'Note how long you sleep', unit: 'night', want: 5, to: 'wellbeing', of: () => 'By hand or from a watch', hit: (S, d) => S.days[d]?.sleep > 0 },
  weigh: { icon: 'scale', title: 'Weigh in twice', unit: 'time', want: 2, to: 'wellbeing', of: () => 'Same time of day, same scales', hit: (S, d) => S.bodyweight.some(b => b.date === d) },
};
/** The change someone chose, as it stands: each day so far, how many counted and how many were wanted. */
export function focusOf(S, f, now) {
  const F = f && FOCUS[f.k]; if (!F || !f.from) return null; const days = []; for (let d = f.from; d <= f.to; d = addDays(d, 1)) days.push({ date: d, on: d > now ? null : !!F.hit(S, d, f.aim) });
  const n = days.filter(d => d.on).length; return { ...F, ...f, days, n, done: n >= f.want, left: days.filter(d => d.on === null).length, live: f.from <= now && f.to >= now, over: f.to < now };
}
/** Sunday's choice starts on Monday. Any other day it starts at once and still ends on Sunday. */
export function start(o, now) { const from = wd(now) === 6 ? addDays(now, 1) : now, to = addDays(weekStart(from), 6); return { k: o.k, ...(o.title && { title: o.title }), aim: o.aim ?? null, want: Math.min(o.want, daysBetween(from, to) + 1), from, to, made: now }; }
/** What to try, best first. ideas: changes the coach would make to a lifting plan. Nothing here ever suggests eating less. */
export function suggest(S, r, ideas = [], now = r.to) {
  const p = S.profile, t = p.target, care = !!p.body?.care, l = [], add = (score, k, why, o = {}) => l.push({ score, k, why, icon: FOCUS[k]?.icon, title: FOCUS[k]?.title, want: FOCUS[k]?.want, ...o });
  for (const i of ideas) add(i.kind === 'calm' ? 92 : i.kind === 'pace' ? 88 : 48, 'plan', i.why, { title: i.title, icon: 'progress', idea: i });
  if (r.weight?.change < 0 && !care && -r.weight.change / r.weight.now >= .01) add(95, 'eat', `Your weight is down more than 1% in a week. Losing it more slowly protects your muscle and is easier to live with, so check your target is high enough.`, { title: 'Eat a little more', icon: 'food', go: 'targets' });
  if (r.sleepDays >= 3 && r.sleep < Math.min(7, p.sleep)) add(80 + (7 - r.sleep) * 5, 'sleep', `You averaged ${hours(r.sleep)} a night. Sleep helps everything else here, from recovering between sessions to how hungry you feel.`, { aim: Math.min(nightGoal(p), Math.ceil((r.sleep + .4) * 4) / 4) });
  if (r.planned && r.sessions < r.planned) add(r.sessions < r.planned * .7 ? 78 : 42, 'train', r.sessions ? `You did ${r.sessions} of ${r.planned}. Pick the days now and it is far more likely to happen.` : 'None of your planned sessions happened. One is a good place to start again.', { want: Math.min(r.planned, r.sessions + 1), title: r.sessions ? FOCUS.train.title : 'Fit in one session' });
  if (t && r.foodDays >= 3 && r.protDays <= r.foodDays / 2) add(72, 'prot', `You averaged ${Math.round(r.prot)} g against ${t.prot} g. Yogurt, eggs, fish, beans or chicken at one meal closes most of that.`, { aim: Math.round(t.prot * .9) });
  if (r.foodDays >= 3 && r.veg < 4) add(60, 'veg', `You averaged ${Math.round(r.veg * 10) / 10} of 5 a day. One more is a real step up.`, { aim: Math.min(5, Math.floor(r.veg) + 1) });
  if (r.stepDays >= 3 && r.steps < p.steps * .85) { const aim = Math.min(p.steps, Math.round((r.steps + 1000) / 500) * 500); add(54, 'steps', `You averaged ${Math.round(r.steps).toLocaleString('en-GB')}. Ten minutes of walking is about 1,000 more.`, { aim }); }
  if (r.waterDays >= 3 && r.water < p.water * .85) add(46, 'water', `You averaged ${Math.round(r.water / 100) / 10} litres against a goal of ${p.water / 1000}.`, { aim: p.water });
  if (!r.weight && !care && ['lose', 'gain'].includes(p.body?.goal)) add(40, 'weigh', 'There was no weigh-in this week. Two a week are enough to show which way things are going.');
  if (r.foodDays < 3) add(30, 'food', r.foodDays ? 'Three days are enough to show how you usually eat.' : 'Nothing was logged this week. Three days are enough to show how you usually eat.');
  if (r.sleepDays < 3) add(28, 'night', 'A few nights are enough to see how sleep and training go together.');
  const done = focusOf(S, p.focus, now); // Something that went well last time makes room for something new.
  return l.map(o => done?.k === o.k && done.done ? { ...o, score: o.score - 40 } : o).sort((a, b) => b.score - a.score);
}
/** The four weeks before, averaged, to set this one against. */
export function usualOf(S, from) {
  const l = [1, 2, 3, 4].map(i => review(S, addDays(from, -7 * i))), of = (k, n) => mean(l.filter(r => !n || r[n] >= 2).map(r => r[k]).filter(v => v != null)), first = S.workouts.at(-1)?.date;
  return { sessions: first && first <= addDays(from, -28) ? of('sessions') : null, kcal: of('kcal', 'foodDays'), prot: of('prot', 'foodDays'), sleep: of('sleep', 'sleepDays') };
}
/** One sentence for the top. It says what went well, and never scolds. */
export function headline(r, u) {
  const l = []; if (r.planned && r.sessions >= r.planned) l.push('you did every session you planned'); else if (u.sessions != null && r.sessions > u.sessions + .5) l.push('you trained more than usual'); else if (r.sessions) l.push(`you trained ${r.sessions === 1 ? 'once' : r.sessions === 2 ? 'twice' : `${r.sessions} times`}`);
  if (r.sleepDays >= 3 && (u.sleep ? r.sleep > u.sleep + .25 : r.sleep >= 7)) l.push(u.sleep && r.sleep > u.sleep + .25 ? 'you slept longer than usual' : 'you slept well'); if (r.protDays && r.protDays >= r.foodDays - 1 && r.foodDays >= 3) l.push('your protein was on target');
  if (!l.length) return r.sleepDays || r.foodDays ? 'A quieter week for training. They happen.' : 'A quiet week, or one you did not log.'; const s = l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]; return s[0].toUpperCase() + s.slice(1) + '.';
}
