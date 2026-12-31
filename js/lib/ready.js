// How recovered someone looks, against their own usual and nobody else's. Plain rules, no score, so each part can be shown.
import { addDays } from './dates.js';
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, sd = l => { const m = mean(l); return Math.sqrt(mean(l.map(v => (v - m) ** 2))); };
const before = (days, date, k, n = 28) => { const out = []; for (let i = 1; i <= n; i++) { const v = days[addDays(date, -i)]?.[k]; if (v > 0) out.push(v); } return out; };
/** Minutes of training a day. A session with no times counts three minutes a set. */
export function loads(workouts) { const m = new Map(); for (const w of workouts) { const t = w.start && w.end ? (w.end - w.start) / 6e4 : 0, c = w.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.t ? s.t / 60 : 3), 0), 0); m.set(w.date, (m.get(w.date) || 0) + (t > 4 && t < 360 ? t : c)); } return m; }
const sum = (m, to, n) => { let a = 0; for (let i = 0; i < n; i++) a += m.get(addDays(to, -i)) || 0; return a; };
/** Each part: {k, name, v, lo, hi, usual, bad (0 fine, 1 off, 2 well off), good, unit}. lo and hi are this person's usual range. */
export function parts(days, load, date, first) {
  const d = days[date] || {}, out = [], part = (k, name, unit, v, list, least, worse, need = 7) => {
    if (!(v > 0) || list.length < need) return; const u = mean(list), w = Math.max(least, sd(list)), off = worse === 'low' ? (u - v) / w : (v - u) / w;
    out.push({ k, name, unit, v, usual: u, lo: u - w, hi: u + w, bad: off >= 2 ? 2 : off > 1 ? 1 : 0, good: off < -1 });
  };
  part('sleep', 'Sleep', 'h', d.sleep, before(days, date, 'sleep'), .75, 'low');
  if (d.sleep && d.sleep < 5) { const s = out.find(p => p.k === 'sleep'); if (s) s.bad = 2; }
  const hr = d.rhr ? 'rhr' : 'nhr'; part(hr, hr === 'rhr' ? 'Resting heart rate' : 'Heart rate asleep', 'bpm', d[hr], before(days, date, hr), 3, 'high');
  part('hrv', 'Heart rate variability', 'ms', d.hrv, before(days, date, 'hrv'), 5, 'low');
  part('br', 'Breathing rate', 'a minute', d.br, before(days, date, 'br'), 1, 'high');
  // This week against the four before it. Someone new, or back from a break, has nothing fair to compare with.
  const y = addDays(date, -1), week = sum(load, y, 7), usual = sum(load, addDays(y, -7), 28) / 4;
  if (first && first <= addDays(date, -35) && usual >= 40) { const w = usual * .35; out.push({ k: 'load', name: 'Training up to yesterday', unit: 'min', v: week, usual, lo: usual - w, hi: usual + w, bad: week > usual * 1.9 ? 2 : week > usual * 1.5 ? 1 : 0, good: false }); }
  return out;
}
export const SAYS = { go: ['Good to go', 'Nothing stands out from your usual.'], mid: ['Go by feel', 'One thing is off your usual. Warm up, then decide.'], easy: ['Take it easier', 'More than one sign points to a lighter day.'], rest: ['Not enough yet', ''] };
/** The state of a day. It needs something measured overnight: training alone does not say how someone recovered. */
export function ready(days, load, date, first) {
  const list = parts(days, load, date, first), night = list.filter(p => p.k !== 'load'); if (!night.length) return { is: 'rest', list };
  const off = list.reduce((a, p) => a + p.bad, 0), body = night.some(p => p.bad); return { is: off >= 2 && body ? 'easy' : off ? 'mid' : 'go', list, off: list.filter(p => p.bad) };
}
/** One sentence on what is off, in plain words. */
export function because(r) {
  if (r.is === 'rest') return ''; const W = { sleep: 'you slept less than usual', rhr: 'your resting heart rate is up', nhr: 'your heart rate was up overnight', hrv: 'your heart rate variability is down', br: 'you were breathing faster than usual', load: 'you have trained a lot more than usual this week' }, l = r.off.map(p => W[p.k]); if (!l.length) return SAYS.go[1];
  const s = l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]; return s[0].toUpperCase() + s.slice(1) + '.';
}
/** Readings that move slowly. [key, name, unit, digits, note] */
export const SIGNS = [['vo2', 'VO2 max', 'ml/kg/min', 1, 'How much oxygen you can use when working hard, estimated by your watch. It climbs with steady cardio over weeks and months.'], ['fat', 'Body fat', '%', 1, 'Scales and watches estimate this from a small electric current. Water, food and time of day move it, so look at the trend.'], ['spo2', 'Blood oxygen', '%', 0, 'Usually 95 to 100% at rest. A loose strap or cold hands can read low. If you feel breathless or unwell, call 111, or 999 in an emergency, whatever the watch says.'], ['br', 'Breathing rate', 'breaths a minute', 1, 'Measured while you sleep. It stays very steady for most people, so a rise can mean a cold, heat or alcohol.'], ['act', 'Active energy', 'kcal', 0, 'What your watch thinks you burned by moving. Watches can be well out on this, so do not eat to match it.'], ['burn', 'Energy burned', 'kcal', 0, 'Movement plus what your body uses at rest. An estimate, and often a generous one.'], ['floors', 'Floors climbed', 'floors', 0, 'About three metres up counts as one floor.'], ['skin', 'Skin temperature', '°C', 1, 'Your wrist while you sleep. The room and your covers move it, so what counts is a change from your own usual. It is not a fever check.'], ['sys', 'Blood pressure, higher', 'mmHg', 0, 'The pressure as your heart beats. At home, 135 or more is usually counted as high. A watch needs setting against a proper cuff every few weeks. Your GP or pharmacy will take a reading if you want to be sure of it.'], ['dia', 'Blood pressure, lower', 'mmHg', 0, 'The pressure between beats. At home, 85 or more is usually counted as high. A watch needs setting against a proper cuff every few weeks. Your GP or pharmacy will take a reading if you want to be sure of it.'], ['sen', 'Samsung energy score', 'out of 100', 0, 'Samsung’s own score for the day, from your sleep, activity and heart rate. Ledger works out its own a different way, so the two will not match.'], ['sls', 'Samsung sleep score', 'out of 100', 0, 'Samsung’s own score for the night. Ledger works out its own a different way, so the two will not match.'], ['bb', 'Body Battery', 'out of 100', 0, 'The highest your Garmin put it that day. It fills while you sleep and rest, and drains with exercise and stress.'], ['str', 'Stress', 'out of 100', 0, 'The day’s average, which your Garmin works out from how your heart rate varies. Up to 25 counts as rest, and over 75 as high. It cannot tell worry from excitement, coffee or a cold.']];
export function series(days, k, from, to) { const l = []; for (let d = from; d <= to; d = addDays(d, 1)) if (days[d]?.[k] > 0) l.push({ date: d, v: days[d][k] }); return l; }
