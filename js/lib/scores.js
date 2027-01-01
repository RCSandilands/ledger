// The four scores on the Health page: sleep, energy, training and body. Each is a plain sum of parts that can all be shown. Pure, so it can be tested.
import { addDays, daysBetween } from './dates.js';
import { night, energy, strain, load, rate, STATE } from './score.js';
import { topRate } from './health.js';
import { readings } from './comp.js';
import { bmi } from './food.js';
import { lately, EFFORT } from './felt.js';
const clamp = v => Math.max(0, Math.min(1, v)), total = l => { const w = l.reduce((a, p) => a + p.w, 0); return w ? Math.round(l.reduce((a, p) => a + clamp(p.q) * p.w, 0) / w * 100) : null; };
/** A value read off a line through points, each [x, y] and in order. */
export const along = (v, pts) => { if (v <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) { const [a, p] = pts[i - 1], [b, q] = pts[i]; if (v <= b) return p + (q - p) * (v - a) / (b - a); } return pts.at(-1)[1]; };
/**
 * How a measure is moving, as its change over four weeks. It takes the middle one of the slopes between every two readings in the last
 * six weeks, so one odd scan makes no difference. Null without three readings over two weeks or more, the last of them in the past three weeks.
 */
export function trend(list, date) {
  const l = list.filter(x => x.date > addDays(date, -42) && x.date <= date).slice(-60), a = l[0], b = l.at(-1); if (l.length < 3 || daysBetween(a.date, b.date) < 14 || daysBetween(b.date, date) > 21) return null;
  const t = l.map(x => daysBetween(a.date, x.date)), s = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (t[j] - t[i] >= 4) s.push((l[j].v - l[i].v) / (t[j] - t[i])); if (!s.length) return null;
  s.sort((x, y) => x - y); const m = s.length >> 1, vs = l.map(x => x.v).sort((x, y) => x - y); return { d: (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) * 28, n: l.length, usual: vs[vs.length >> 1] };
}
// What a change over four weeks is worth, for each aim. Fat in points, the other two as a percentage of what is there.
const WORTH = {
  lose: { fat: [[-3, .9], [-1.5, 1], [-.5, .95], [0, .6], [.5, .35], [1.5, .05]], smm: [[-3, .05], [-1.5, .4], [-.5, .85], [0, 1]], kg: [[-6, .2], [-4, .85], [-3, 1], [-1, 1], [0, .55], [1, .3], [2.5, .05]] },
  keep: { fat: [[-3, .7], [-1, 1], [.3, .95], [1, .6], [2, .2], [3, .05]], smm: [[-3, .05], [-1.5, .4], [-.5, .85], [0, .95], [.5, 1]], kg: [[-5, .2], [-2, .75], [-1, 1], [1, 1], [2, .75], [4, .2]] },
  gain: { fat: [[0, 1], [.5, .95], [1, .75], [2, .35], [3, .1]], smm: [[-1.5, .1], [-.5, .35], [0, .6], [.6, .95], [1, 1]], kg: [[-2, .1], [0, .5], [.7, 1], [2, 1], [3, .7], [5, .2]] },
};
export const AIM = { lose: 'to lose weight', keep: 'to stay as you are', gain: 'to gain muscle' };
const SAY = {
  fat: { lose: 'Half a point to a point and a half in a month is good going.', keep: 'Up to half a point either way is holding steady.', gain: 'A little gain is normal while you build. A point or more in a month is faster than muscle needs.' },
  smm: { lose: 'Holding on to muscle is what makes weight loss last. Protein and lifting twice a week protect it.', keep: 'It changes slowly, so holding steady is doing well.', gain: 'A few hundred grams in a month is good going, and less once you have trained for years.' },
  kg: { lose: 'Between a quarter and one percent of your weight a week is a pace that lasts. Faster than that costs muscle.', keep: 'Within one percent over a month is holding steady.', gain: 'Around a quarter of a percent a week gives muscle time to keep up.' },
};
/**
 * The body: where fat, muscle and weight are heading, against what someone is aiming for. Never how much there is of any of them.
 * Gives { v, list, goal }, or { stop } where a score would do harm, or { need: what is missing }.
 */
export function bodyScore(S, date) {
  const b = S.profile.body || {}, kgs = readings(S, 'kg', '0', date), kg = kgs.at(-1)?.v, i = b.cm && kg ? bmi(kg, b.cm) : null;
  if (b.care) return { stop: 'care' }; if (b.born && +date.slice(0, 4) - b.born < 18) return { stop: 'young' }; if (i && i < 18.5) return { stop: 'low' };
  const goal = b.goal === 'lose' && i && i < 20 ? 'keep' : WORTH[b.goal] ? b.goal : 'keep', list = [], need = [];
  for (const [k, name, w] of [['fat', 'Body fat', 40], ['smm', 'Muscle', 35], ['kg', 'Weight', 25]]) { const t = trend(k === 'kg' ? kgs : readings(S, k, '0', date), date); if (!t) { need.push(k); continue; } const pc = t.d / t.usual * 100; list.push({ k, name, d: t.d, n: t.n, q: clamp(along(k === 'fat' ? t.d : pc, WORTH[goal][k])), w, say: SAY[k][goal], to: 'body/' + k }); }
  if (list.length < 2) return { need, goal }; const v = total(list); return { v, list, goal, need, word: v >= 80 ? 'Going well' : v >= 60 ? 'On course' : v >= 40 ? 'Holding' : 'Drifting' };
}
const secs = w => w.run?.secs || (w.start && w.end && w.end - w.start < 18e6 ? (w.end - w.start) / 1000 : w.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.t || 0) + (s.r ? 150 : 0), 0), 0));
/** Training: whether there is enough of it, of both kinds, kept up, and not too much at once. `m` is the strain of every day, where it has been worked out already. */
export function trainScore(S, date, m = strain(S.workouts, topRate(S.profile)?.v), open = false) {
  const back = (n, to = date) => S.workouts.filter(w => w.date <= to && w.date > addDays(to, -n)), month = back(28); if (!month.length) return null; const week = back(7), list = [];
  const l = load(m, date, S.workouts.at(-1)?.date, open); if (l.is !== 'new') { const r = l.usual ? l.v / l.usual : 0; list.push({ k: 'load', name: 'This week against your usual', text: STATE[l.is][0], q: along(r, [[0, .15], [.5, .5], [.8, .9], [1, 1], [1.3, 1], [1.6, .6], [2.2, .15]]), w: 30, say: STATE[l.is][1], to: 'ready' }); }
  const mins = Math.round(week.reduce((a, w) => a + secs(w), 0) / 60), days = new Set(week.filter(w => w.entries.some(e => e.sets.some(s => s.r))).map(w => w.date)).size;
  list.push({ k: 'mins', name: 'Time training', mins, q: mins / 150, w: 30, say: 'In the last seven days. UK advice is 150 minutes a week of anything that gets you breathing harder, so a walk, a class or a ride all count.', to: 'totals' }, { k: 'lift', name: 'Strength days', text: `${days} of 2`, q: days / 2, w: 20, say: 'In the last seven days. Working every main muscle on two days a week keeps bones and muscle strong at any age.', to: 'train' });
  const weeks = [0, 1, 2, 3].filter(i => new Set(back(7, addDays(date, -7 * i)).map(w => w.date)).size >= 2).length; list.push({ k: 'regular', name: 'Keeping it up', text: `${weeks} of 4 weeks`, q: weeks / 4, w: 20, say: 'Weeks out of the last four with two days of training or more. Turning up counts for more than any one session.', to: 'progress/calendar' });
  const f = lately(S.workouts, date); if (f) list.push({ k: 'felt', name: 'How hard it felt', text: EFFORT[Math.round(f.v) - 1][1], q: along(f.v, [[3.6, 1], [4.2, .6], [5, .1]]), w: 10, say: f.v > 4 ? 'Nearly every session has been hard. Most people do better with more easy ones between.' : `From the last ${f.n} sessions you rated. A mix, with more easy than hard, is what lasts.`, to: 'history' });
  const v = total(list); return { v, list, word: v >= 80 ? 'Strong' : v >= 60 ? 'Good' : v >= 40 ? 'Ticking over' : 'Quiet' };
}
/** A night, with its length alone where nothing else is known. */
export function sleepScore(S, date) {
  const goal = S.profile.sleep || 8, n = night(S.days, date, goal), d = S.days[date]; if (!n && !d?.sleep) return null;
  const m = d.sleep * 60, o = n || { v: total([{ q: (d.sleep / goal - .55) / .4, w: 1 }]), list: [{ k: 'time', name: 'Time asleep', v: m, unit: 'min', q: clamp((d.sleep / goal - .55) / .4), w: 1, lo: goal * 60 - 60, hi: goal * 60 + 60, say: 'From how long you slept. A watch or ring adds the stages.' }] }; return { ...o, word: rate(o.v / 100)[1] };
}
export const SCORES = [['sleep', 'Sleep', 'moon'], ['energy', 'Energy', 'bolt'], ['train', 'Training', 'dumbbell'], ['body', 'Body', 'user']];
/** All four for one morning. */
export function four(S, date, open = true) { return { sleep: sleepScore(S, date), energy: energy(S, date), train: trainScore(S, date, undefined, open), body: bodyScore(S, date) }; }
/** The last stretch of one score: [{ date, v }]. v is null where there was nothing to go by. The body moves slowly, so it is read once a week. */
export function past(S, k, date) {
  const m = k === 'train' && strain(S.workouts, topRate(S.profile)?.v), at = { sleep: d => sleepScore(S, d), energy: d => energy(S, d), train: d => trainScore(S, d, m, d === date), body: d => bodyScore(S, d) }[k], step = k === 'body' ? 7 : 1;
  return Array.from({ length: k === 'body' ? 12 : 14 }, (_, i, n = k === 'body' ? 12 : 14) => { const d = addDays(date, (i - n + 1) * step); return { date: d, v: at(d)?.v ?? null }; });
}
/** What stands out: the lowest of them, and the part that holds it down most. Null when there is only one to go by. */
export function stands(f) {
  const l = SCORES.map(([k, name]) => ({ k, name, x: f[k] })).filter(s => s.x?.v != null); if (l.length < 2) return null; const low = l.reduce((a, s) => s.x.v < a.x.v ? s : a), cost = p => (1 - clamp(p.q)) * p.w, part = low.x.list.reduce((a, p) => cost(p) > cost(a) ? p : a);
  return low.x.v >= 65 ? { well: true, n: l.length } : { k: low.k, name: low.name, part: part.name };
}
