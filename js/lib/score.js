// Scores out of 100 for a night and for a morning, and how hard training has been on the heart. Plain sums, each part shown, nothing hidden. Pure, so it can be tested.
import { addDays } from './dates.js';
import { topRate, zoneOf } from './health.js';
import { nightList } from './sleep.js';
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, clamp = v => Math.max(0, Math.min(1, v)), sd = l => { const m = mean(l); return Math.sqrt(mean(l.map(v => (v - m) ** 2))); };
/** 0 to 1 as a word. */
export const RATE = [[.85, 'Very good', 3], [.65, 'Good', 2], [.4, 'Fair', 1], [-1, 'Needs attention', 0]];
export const rate = q => RATE.find(r => q >= r[0]);
const total = list => { const w = list.reduce((a, p) => a + p.w, 0); return w ? Math.round(list.reduce((a, p) => a + p.q * p.w, 0) / w * 100) : null; };
/** The middle of a night in minutes from midnight. */
const mid = n => (n.on + n.off) / 2;
/** A night: {v, list: [{k, name, v, unit, q (0 to 1), w, lo, hi (what is typical), say}]}. Null for a night with only its length known. */
export function night(days, date, goal = 8) {
  const d = days[date], n = d?.night; if (!d?.sleep || !n) return null; const m = d.sleep * 60, list = [], add = (k, name, v, unit, q, w, lo, hi, say) => list.push({ k, name, v, unit, q: clamp(q), w, lo, hi, say }), G = goal * 60;
  add('time', 'Time asleep', m, 'min', (m / G - .55) / .4, 45, Math.max(360, G - 60), G + 60, m >= G * .95 ? 'You got the sleep you aim for.' : `That is ${Math.round(G - m)} minutes short of your goal.`);
  if (n.st) { const [up, rem, light, deep] = n.st, all = light + deep + rem || 1;
    add('deep', 'Deep', deep, 'min', deep / all / .13, 15, all * .13, all * .23, 'Most comes in the first half of the night, and it is when the body does much of its repair. Regular training and a cool room help.'); add('rem', 'REM', rem, 'min', rem / all / .2, 15, all * .2, all * .25, 'Mostly towards morning, so a short night costs you more of this than anything else. Alcohol cuts it too.');
    add('awake', 'Awake in the night', up, 'min', 1 - (up / (all + up) - .06) / .16, 10, 0, (all + up) * .1, 'Everyone wakes a few times, and most of it is forgotten.'); }
  const was = nightList(days, addDays(date, -14), addDays(date, -1)).filter(x => x.night); if (was.length >= 5) { const off = Math.abs(mid(n) - mean(was.map(x => mid(x.night)))); add('timing', 'Timing', off, 'min', 1 - (off - 20) / 110, 15, 0, 45, off <= 45 ? 'Close to your usual hours.' : 'Your hours were well away from your usual. The body clock likes the same ones each night.'); }
  return { v: total(list), list };
}
/** How hard each day was on the heart. A minute counts once in the lightest zone and five times in the hardest. Without a heart rate, a minute of cardio counts as moderate and a minute of lifting as light. */
export function strain(workouts, top) {
  const m = new Map(); for (const w of workouts) { let v = 0; const mins = w.start && w.end ? (w.end - w.start) / 6e4 : 0;
    if (top && w.pulse?.c.length) for (const b of w.pulse.c) { const z = b ? zoneOf(b, top) : -1; if (z >= 0) v += (z + 1) * w.pulse.step / 60; }
    if (!v) { const s = w.entries.reduce((a, e) => a + e.sets.reduce((b, x) => b + (x.t || 0), 0), 0) / 60, far = w.entries.length && w.entries.every(e => e.sets.some(x => x.d)); v = far ? (s || mins) * 3 : (mins > 4 && mins < 300 ? mins : w.entries.reduce((a, e) => a + e.sets.length, 0) * 3) * 1.5; }
    m.set(w.date, (m.get(w.date) || 0) + v); } return m;
}
export const STATE = { new: ['Finding your usual', 'It takes about four weeks of training to know what is normal for you.'], rest: ['Resting', 'Very little this week. Fine for a few days, and fitness starts to fade after about two weeks.'], low: ['Easing off', 'Less than you usually do. Good before an event or after a hard block.'], keep: ['Steady', 'About what you are used to. This keeps your fitness where it is.'], up: ['Building', 'A bit more than you are used to, which is how fitness grows.'], high: ['A big jump', 'Far more than you are used to. Follow it with a few easier days.'] };
/** The last seven days against the four weeks before: {v, usual, lo, hi, is, days (28 of them)}. */
/** `open` is true for today: until something is logged, the week ends yesterday, so a day still to come does not count as rest. */
export function load(m, date, first, open) {
  const end = open && !m.get(date) ? addDays(date, -1) : date, sum = (to, n) => { let a = 0; for (let i = 0; i < n; i++) a += m.get(addDays(to, -i)) || 0; return a; }, v = sum(end, 7), usual = sum(addDays(end, -7), 28) / 4, days = Array.from({ length: 28 }, (_, i) => { const d = addDays(date, i - 27); return { date: d, v: Math.round(m.get(d) || 0) }; }), k = usual ? v / usual : 0;
  return { v: Math.round(v), usual: Math.round(usual), lo: Math.round(usual * .8), hi: Math.round(usual * 1.3), days, is: !first || first > addDays(date, -28) || usual < 30 ? 'new' : k < .25 ? 'rest' : k < .8 ? 'low' : k <= 1.3 ? 'keep' : k <= 1.6 ? 'up' : 'high' };
}
/** How charged someone is likely to be this morning. It needs last night and at least one reading of the heart. */
export function energy(S, date) {
  const days = S.days, d = days[date]; if (!d?.sleep) return null; const goal = S.profile.sleep || 8, list = [], back = (k, n = 28) => { const l = []; for (let i = 1; i <= n; i++) { const v = days[addDays(date, -i)]?.[k]; if (v > 0) l.push(v); } return l; }, add = (k, name, show, q, w, say, to) => list.push({ k, name, show, q: clamp(q), w, say, to });
  const n = night(days, date, goal); add('night', 'Last night', { sleep: d.sleep }, n ? n.v / 100 : (d.sleep / goal - .55) / .4, 30, n ? `Your night scored ${n.v} out of 100.` : 'From how long you slept.', 'sleep/' + date);
  const week = [d.sleep, ...back('sleep', 6)]; if (week.length >= 4) { const a = mean(week); add('week', 'Sleep this week', { sleep: a }, (a / goal - .6) / .35, 15, 'One late night matters less than a run of them.', 'sleep'); }
  const beds = nightList(days, addDays(date, -7), date).filter(x => x.night).map(x => mid(x.night)); if (beds.length >= 5) { const s = sd(beds); add('regular', 'Regular hours', { mins: s }, 1 - (s - 25) / 80, 10, 'How much the middle of your night moved about this week.', 'sleep'); }
  const hr = d.nhr ? 'nhr' : 'rhr', h = back(hr); if (d[hr] && h.length >= 7) { const u = mean(h), w = Math.max(3, sd(h)); add('heart', hr === 'nhr' ? 'Heart rate asleep' : 'Resting heart rate', { bpm: d[hr], usual: u }, .75 - (d[hr] - u) / (w * 2.6), 17, 'Lower than your usual is a good sign. Hard training, alcohol, heat or a cold push it up.', 'years/' + hr); }
  const v = back('hrv'); if (d.hrv && v.length >= 7) { const u = mean(v), w = Math.max(5, sd(v)); add('hrv', 'Heart rate variability', { ms: d.hrv, usual: u }, .75 - (u - d.hrv) / (w * 2.6), 17, 'Higher than your usual means your body has settled.', 'years/hrv'); }
  if (!list.some(p => p.k === 'heart' || p.k === 'hrv')) return null;
  const m = strain(S.workouts, topRate(S.profile)?.v), l = load(m, addDays(date, -1), S.workouts.at(-1)?.date), y = m.get(addDays(date, -1)) || 0, daily = l.usual / 7; if (l.is !== 'new') add('load', 'Training', { load: l.is }, 1 - clamp((l.v / l.usual - 1.25) / .8) * .8 - clamp((y - daily * 2.5) / (daily * 4 || 1)) * .3, 11, y > daily * 2.5 ? 'Yesterday was a hard day for you.' : STATE[l.is][1], 'ready');
  const x = total(list); return { v: x, list, word: x >= 80 ? 'High' : x >= 60 ? 'Good' : x >= 40 ? 'Low' : 'Very low' };
}
/** Minutes on the move: training, and walking at about a hundred steps a minute. Steps taken in a recorded run or walk are not counted twice. */
export function moving(S, date) {
  const d = S.days[date] || {}, w = S.workouts.filter(x => x.date === date), top = topRate(S.profile)?.v; let mins = 0, foot = 0, hard = 0, kcal = 0, km = 0; for (const x of w) { const t = x.run?.secs ? x.run.secs / 60 : x.start && x.end ? Math.min(300, (x.end - x.start) / 6e4) : x.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.t || 0), 0), 0) / 60; mins += t; const far = /^(running|walking|hiking)/.test(x.entries[0]?.ex || ''); if (far) foot += x.run?.steps || t * 150; for (const e of x.entries) for (const s of e.sets) if (far) km += s.d || 0; if (x.pulse) { kcal += x.pulse.kcal || 0; if (top) for (const b of x.pulse.c) if (b && zoneOf(b, top) >= 2) hard += x.pulse.step / 60; } }
  const walk = Math.max(0, (d.steps || 0) - foot) / 100, cm = S.profile.body?.cm || 170; return { steps: d.steps || 0, mins: Math.round(mins + walk), train: Math.round(mins), hard: Math.round(hard), kcal: Math.round(d.act || kcal), known: !!d.act, burn: d.burn || 0, floors: d.floors || 0, km: +(km + Math.max(0, (d.steps || 0) - foot) * cm * .414 / 1e5).toFixed(1), n: w.length };
}
