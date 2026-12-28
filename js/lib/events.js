// Plans that count back from a date in the diary. Every session has its own day, so a missed one is simply let go.
import { build, options, spares, nameAt, estimate, inWeek, itemAt } from './plan.js';
import { arrange, layer, canLadder } from './blocks.js';
import { parts, total, phrase, PACES } from './programmes.js';
import { farParts, farWords, metresOf } from './far.js';
import { addDays, daysBetween, weekStart } from './dates.js';

const T = (a, b, c) => ({ new: a, some: b, lots: c });
/** long: the week's longest outing in minutes, where it tops out by experience, and the least that makes the day comfortable. */
export const EVENTS = [
  { id: 'hyrox', name: 'Hyrox', sub: 'Eight 1 km runs, with a station after each', col: 'gold', x: 'sled push', ideal: 12, taper: 2, sport: 'run', long: { what: 'run', top: T(60, 65, 75), need: 35, start: T(20, 35, 45) }, keys: 'mix quality liftA long engine liftB', over90: 1 },
  { id: 'e10k', name: '10K', sub: 'A first one, or a faster one', col: 'blue', x: 'running (outdoor)', km: 10, ideal: 8, taper: 1, sport: 'run', long: { what: 'run', top: T(75, 85, 95), need: 50, start: T(25, 40, 55) }, keys: 'long quality easy liftA easy2 liftB' },
  { id: 'half', name: 'Half marathon', sub: '21.1 km, or 13.1 miles', col: 'green', x: 'running (outdoor)', km: 21.0975, ideal: 12, taper: 2, sport: 'run', long: { what: 'run', top: T(115, 125, 135), need: 90, start: T(30, 50, 65) }, keys: 'long quality easy liftA easy2 liftB', over90: 1 },
  { id: 'marathon', name: 'Marathon', sub: '42.2 km, or 26.2 miles', col: 'violet', x: 'running (outdoor)', km: 42.195, ideal: 16, taper: 3, sport: 'run', long: { what: 'run', top: T(170, 180, 185), need: 145, start: T(45, 60, 80) }, keys: 'long quality easy liftA easy2 liftB', over90: 1 },
  { id: 'ocr', name: 'Obstacle race', sub: 'Mud, hills, walls and a lot of hanging on', col: 'orange', x: 'pull up', ideal: 10, taper: 1, sport: 'run', long: { what: 'run', top: T(70, 80, 90), need: 45, start: T(25, 35, 50) }, keys: 'long liftA mix quality easy liftB' },
  { id: 'tri', name: 'Sprint triathlon', sub: '750 m swim, 20 km bike, 5 km run', col: 'blue', x: 'swimming', ideal: 12, taper: 1, sport: 'ride', long: { what: 'ride', top: T(75, 90, 105), need: 50, start: T(30, 40, 60) }, keys: 'long swim mix quality swim2 liftA' },
  { id: 'hike', name: 'Big hike', sub: 'Three Peaks, a charity trek, a long day in the hills', col: 'green', x: 'step up', ideal: 12, taper: 1, sport: 'hike', long: { what: 'walk', top: T(270, 300, 330), need: 180, start: T(75, 100, 140) }, keys: 'long liftA quality easy liftB easy2', over90: 1 },
  { id: 'sportive', name: 'Long bike ride', sub: 'A sportive or charity ride of 60 to 100 miles', col: 'pink', x: 'cycling (outdoor)', ideal: 12, taper: 1, sport: 'ride', long: { what: 'ride', top: T(180, 210, 240), need: 140, start: T(45, 75, 110) }, keys: 'long quality liftA easy liftB easy2', over90: 1 },
];
export const eventOf = p => EVENTS.find(e => e.id === (p.prog || p));
export const PHASES = { base: ['Base', 'Easy miles and good habits'], build: ['Build', 'The hard work, a little more each week'], peak: ['Peak', 'Closest to the real thing'], taper: ['Taper', 'Less work, so you arrive fresh'] };

/* ---------- Hyrox ---------- */
// Loads are the 2026/27 figures in kg, sled included. d in km.
const LOAD = { women: { push: 102, pull: 78, carry: 16, bag: 10, ball: 4 }, men: { push: 152, pull: 103, carry: 24, bag: 20, ball: 6 }, menpro: { push: 202, pull: 153, carry: 32, bag: 30, ball: 9 } };
export const DIVISIONS = [['women', 'Women, open'], ['men', 'Men, open'], ['womenpro', 'Women, pro'], ['menpro', 'Men, pro'], ['dwomen', 'Women’s doubles'], ['dmen', 'Men’s doubles'], ['dmixed', 'Mixed doubles']];
export const loadsOf = div => LOAD[{ women: 'women', dwomen: 'women', menpro: 'menpro' }[div] || 'men'];
export const isDouble = div => /^d/.test(div || '');
export const STATIONS = [
  { k: 'ski', n: 'SkiErg', ex: 'ski machine', d: 1, avg: 285 }, { k: 'push', n: 'Sled push', ex: 'sled push', d: .05, avg: 170 }, { k: 'pull', n: 'Sled pull', ex: 'sled pull', d: .05, avg: 270 }, { k: 'jump', n: 'Burpee broad jumps', ex: 'burpee broad jump', d: .08, avg: 330 },
  { k: 'row', n: 'Row', ex: 'rowing machine', d: 1, avg: 300 }, { k: 'carry', n: 'Farmers carry', ex: 'farmers walk', d: .2, avg: 135 }, { k: 'bag', n: 'Sandbag lunges', ex: 'sandbag lunge', d: .1, avg: 320 }, { k: 'ball', n: 'Wall balls', ex: 'wall ball', r: 100, avg: 400 },
];
export const GEAR = [['ski', 'SkiErg'], ['sled', 'Sled'], ['row', 'Rower'], ['bag', 'Sandbag'], ['ball', 'Wall ball']];
// What to do instead when the gym does not have it.
const SUB = { ski: { n: 'Row, for the SkiErg', ex: 'rowing machine', d: 1, need: 'row', or: { n: 'Mountain climbers, for the SkiErg', ex: 'mountain climber', r: 120 } }, push: { n: 'Heavy leg press, for the sled push', ex: 'leg press', r: 40 }, pull: { n: 'Heavy cable row, for the sled pull', ex: 'seated cable row', r: 40 }, row: { n: 'Hard cycling, for the row', ex: 'stationary bike', d: 2.5 }, bag: { n: 'Walking lunges, holding dumbbells', ex: 'walking lunge', d: .1 }, ball: { n: 'Dumbbell thrusters, for wall balls', ex: 'thruster', r: 60 } };
/** One station at a share of its full distance, with whatever the gym has. */
export function station(i, { div, gear }, share = 1, heavy = 1) {
  const s = STATIONS[i], w = loadsOf(div)[s.k], has = !gear || !['ski', 'push', 'pull', 'row', 'bag', 'ball'].includes(s.k) || gear.includes(s.k === 'push' || s.k === 'pull' ? 'sled' : s.k); let q = s;
  if (!has) { q = SUB[s.k]; if (q.need && !gear.includes(q.need)) q = q.or; }
  const step = s.k === 'ball' ? 1 : s.k === 'bag' ? 5 : s.k === 'carry' ? 4 : 5, kg = has && w ? heavy === 1 ? w : Math.max(step, Math.round(w * heavy / step) * step) : 0, o = { k: s.k, n: q.n, ex: q.ex, t: Math.round(s.avg * share), ...(kg && { w: kg }), ...(s.k === 'carry' && { each: 1 }) };
  if (q.d) o.d = Math.round(q.d * share * 1000) / 1000; if (q.r) o.r = Math.round(q.r * share / 2) * 2; return o;
}
export const dist = d => d >= 1 ? `${+d.toFixed(2)} km` : `${Math.round(d * 1000)} m`;
export const stepText = s => [s.d ? dist(s.d) : s.r ? `${s.r} reps` : s.mins ? `${s.mins} minutes` : '', s.w ? s.each ? `2 × ${s.w} kg` : `${s.w} kg` : ''].filter(Boolean).join(', ');
const AVG = STATIONS.reduce((a, s) => a + s.avg, 0);
/** A finish time shared out over the course. `run` is seconds a kilometre; without it, the usual share of the day is used. */
export function splits(goal, run) {
  const rox = Math.round(goal * .075), r = run || Math.round(goal * .475 / 8), left = goal - rox - r * 8, st = STATIONS.map(s => Math.round(s.avg / AVG * left));
  return { goal, run: r, rox, stations: st, left, ok: left >= 1380 ? left >= AVG * .8 ? 'steady' : 'stretch' : 'far' };
}
export function raceSteps(p) {
  if (p.prog === 'tri') return [{ n: 'Swim', ex: 'swimming', d: .75, t: 1080 }, { n: 'Swim to bike', t: 150, gap: 1 }, { n: 'Bike', ex: 'cycling (outdoor)', d: 20, t: 2700 }, { n: 'Bike to run', t: 90, gap: 1 }, { n: 'Run', ex: 'running (outdoor)', d: 5, t: 1800 }];
  if (p.prog !== 'hyrox') return null; const s = splits(p.opts.goal || 5700, p.opts.run); return STATIONS.flatMap((_, i) => [{ n: `Run ${i + 1}`, ex: 'running (outdoor)', d: 1, t: s.run + Math.round(s.rox / 8), run: 1 }, { ...station(i, { div: p.opts.div }), t: s.stations[i] }]);
}
const runStep = (km, p) => ({ n: 'Run', ex: p.opts.in ? 'running (treadmill)' : 'running (outdoor)', d: km, t: Math.round(splits(p.opts.goal || 5700, p.opts.run).run * km), run: 1 });
function hyroxMix(p, ph, i, easy, last) {
  const o = p.opts, pair = (n, km, share, heavy) => n.flatMap(k => [runStep(km, p), station(k, o, share, heavy)]), odd = i % 2 ? [1, 3, 5, 7] : [0, 2, 4, 6];
  if (ph === 'taper') return { name: 'Short and sharp', steps: pair([0, 1, 7], .4, .3, 1), note: 'Just enough to feel quick. Finish wanting more.' };
  if (easy) return { name: 'Station practice, easier', steps: pair(odd.slice(0, 3), .4, .5, .7), note: 'An easier week. Think about how you move, not how fast.' };
  if (ph === 'base') return { name: 'Station practice', steps: [...pair(odd, .4, .5, p.level === 'new' ? .6 : .75), ...pair(odd, .4, .5, p.level === 'new' ? .6 : .75)], note: 'Half distances and lighter loads, twice round. Learn a steady rhythm on each one.' };
  if (ph === 'peak' && last) return { name: 'Dress rehearsal', steps: pair([0, 1, 2, 3, 4, 5, 6, 7], 1, .5, 1), note: 'The whole course with half-length stations. Wear what you will race in, eat what you will eat, and keep the full distance for the day.' };
  if (ph === 'peak') return { name: i % 2 ? 'Second half of the race' : 'First half of the race', steps: pair(i % 2 ? [4, 5, 6, 7] : [0, 1, 2, 3], 1, 1, 1), note: 'Full distance at race weight. Aim to run every kilometre at the same pace.' };
  return { name: 'Runs and stations', steps: pair(odd, 1, .75, p.level === 'new' ? .85 : 1), note: 'Settle your breathing in the first 200 m of each run.' };
}

/* ---------- session content ---------- */
const FIVE = { base: ['E10 (F1 E1.5)x6 E5', 'E10 (S5 E2)x3 E5', 'E10 (F1 E1.5)x8 E5'], build: ['E10 (S6 E2)x3 E5', 'E10 (F2 E2)x6 E5', 'E10 S20 E5', 'E10 (F3 E2)x5 E5'], peak: ['E10 (S8 E2)x3 E5', 'E10 (F4 E2.5)x4 E5', 'E10 S25 E5'], taper: ['E10 (F1 E2)x5 E5'] };
const QUAL = {
  e10k: FIVE, tri: { ...FIVE, peak: ['E10 (S8 E2)x2 E5', 'E10 (F3 E2)x4 E5'] },
  half: { base: FIVE.base, build: ['E10 (S8 E2)x3 E5', 'E10 (F3 E2)x5 E5', 'E10 S25 E5'], peak: ['E10 (S12 E3)x3 E5', 'E10 S35 E5', 'E10 (F4 E2)x5 E5'], taper: ['E10 (S5 E2)x3 E5', 'E10 (F1 E2)x4 E5'] },
  marathon: { base: FIVE.base, build: ['E10 (S10 E2)x3 E5', 'E10 (F3 E2)x5 E5', 'E10 S30 E5'], peak: ['E10 (S15 E3)x3 E5', 'E10 (F4 E2)x6 E5', 'E10 S45 E5'], taper: ['E10 (S8 E2)x3 E5', 'E10 (S5 E2)x3 E5', 'E10 (F1 E2)x4 E5'] },
  hyrox: { base: ['E10 (F1 E1.5)x8 E5', 'E10 (S5 E2)x3 E5'], build: ['E10 (S5 W1)x4 E5', 'E10 (F3 E2)x5 E5', 'E10 (S5 W1)x5 E5'], peak: ['E10 (S5 W1)x6 E5', 'E10 (F4 W2)x4 E5'], taper: ['E10 (F1 E2)x5 E5'] },
  ocr: { base: ['E10 (F1 W2)x6 E5', 'E10 (S5 E2)x3 E5'], build: ['E10 (F1.5 W2.5)x6 E5', 'E10 S20 E5'], peak: ['E10 (F2 W3)x6 E5', 'E10 S25 E5'], taper: ['E10 (F1 W2)x4 E5'] },
  sportive: { base: ['E15 (S6 E3)x3 E10', 'E15 (F1 E2)x8 E10'], build: ['E15 (S10 E4)x3 E10', 'E15 (F3 E3)x5 E10'], peak: ['E15 (S15 E5)x3 E10', 'E15 (F4 E3)x5 E10'], taper: ['E15 (F1 E3)x4 E10'] },
  hike: { base: ['W5 (S5 W2)x3 W5', 'W5 (S5 W2)x4 W5'], build: ['W5 (S8 W2)x3 W5', 'W5 (S8 W2)x4 W5'], peak: ['W5 (S12 W3)x3 W5', 'W5 (S15 W3)x3 W5'], taper: ['W5 (S5 W2)x2 W5'] },
};
const five = v => Math.max(10, Math.round(v / 5) * 5);
const NAME = { run: ['Long run', 'Easy run', 'Quick run'], ride: ['Long ride', 'Easy ride', 'Hard ride'], hike: ['Long walk', 'Easy walk', 'Stairs or a steep hill'] };
/** Same intervals, different sport: what each part is called. */
export const SPORT = {
  ride: { W: ['Spin', 'Barely any effort'], E: ['Easy ride', 'You could hold a conversation'], S: ['Steady ride', 'Comfortably hard. A few words at a time'], F: ['Hard ride', 'Quick but controlled'] },
  hike: { W: ['Easy walk', 'On the flat, getting your breath back'], E: ['Walk', 'A pace you could keep up all day'], S: ['Climb', 'Steady steps, hands off the rails'], F: ['Climb hard', 'Quick but controlled'] },
  erg: { W: ['Rest', 'Get off, shake out, breathe'], E: ['Easy', 'Long, light strokes'], S: ['Steady', 'Strong strokes you could repeat all day'], F: ['Fast', 'Quick but controlled'] },
};
export const paceName = (k, sport) => SPORT[sport]?.[k] || PACES[k];
function swim(p, ph, i, second, easy) {
  const m = { new: { base: 300, build: 500, peak: 700, taper: 300 }, some: { base: 600, build: 900, peak: 1100, taper: 500 }, lots: { base: 900, build: 1300, peak: 1600, taper: 700 } }[p.level][ph] * (easy ? .7 : 1), rep = p.level === 'new' && ph === 'base' ? 50 : second ? 50 : ph === 'peak' ? 200 : 100, n = Math.max(3, Math.round((m + i * rep * .5) / rep)), warm = p.level === 'new' ? 100 : 200;
  const list = [`${warm} m easy, any stroke`, `4 × 25 m thinking about one thing: ${['long, relaxed arms', 'breathing out under water', 'a still, flat body', 'looking at the bottom, not ahead'][(i + (second ? 2 : 0)) % 4]}`, `${n} × ${rep} m front crawl, resting ${rep === 50 ? 20 : 30} seconds after each`, ...(ph === 'peak' && second ? ['Every fourth length, look up to sight as you would in open water'] : []), '100 m easy to finish'];
  return { name: second ? 'Swim, shorter repeats' : 'Swim', kind: 'swim', m: warm + 200 + n * rep, list, mins: five((warm + 200 + n * rep) / 100 * ({ new: 3.6, some: 3, lots: 2.5 }[p.level])) };
}
const circuit = (p, ph, easy) => { const n = easy || ph === 'taper' ? 2 : { base: 3, build: 4, peak: 5 }[ph], round = [{ n: 'Run', ex: 'running (outdoor)', d: .4, t: 150, run: 1 }, { n: 'Burpees', ex: 'burpee', r: 10, t: 50 }, { n: 'Heavy carry', ex: 'farmers walk', d: .1, t: 60 }, ...(p.kit.includes('bar') ? [{ n: 'Pull-ups, or hang for as long', ex: 'pull up', r: 5, t: 40 }] : [{ n: 'Press-ups', ex: 'push ups', r: 12, t: 40 }]), { n: 'Walking lunges', ex: 'walking lunge', r: 20, t: 60 }]; return { name: 'Obstacle circuit', steps: Array.from({ length: n }, () => round).flat(), note: `${n} times round with as little rest as you can manage. Run, then work while you are out of breath: that is the race.` }; };
const brick = (p, ph, easy) => { const [b, r] = easy || ph === 'taper' ? [20, 8] : { base: [30, 8], build: [40, 12], peak: [50, 18] }[ph]; return { name: 'Bike, then run', steps: [{ n: 'Bike', ex: 'cycling (outdoor)', mins: b, t: b * 60 }, { n: 'Change shoes', t: 120, gap: 1 }, { n: 'Run', ex: 'running (outdoor)', mins: r, t: r * 60, run: 1 }], note: 'Your legs will feel odd for the first few minutes of the run. That is what this one is for.' }; };

/* ---------- the calendar ---------- */
export const weeksTo = (start, date) => Math.round(daysBetween(weekStart(start), weekStart(date)) / 7) + 1;
const taperOf = (e, weeks) => weeks >= 8 ? e.taper : 1;
export function phaseOf(p, w) { const e = eventOf(p), t = taperOf(e, p.weeks), B = p.weeks - t; if (w >= B) return 'taper'; const peak = Math.max(1, Math.round(B * .25)), build = Math.round(B * .4); return w >= B - peak ? 'peak' : w >= B - peak - build ? 'build' : 'base'; }
export const easyOf = (e, weeks) => { const B = weeks - taperOf(e, weeks); return Array.from({ length: weeks }, (_, w) => w).filter(w => w < B - 1 && (w + 1) % 4 === 0); };
/** Minutes for each week's long one. Climbs no faster than about an eighth a week, eases every fourth, then tapers. */
export function longs(e, weeks, level, from) {
  const L = e.long, B = weeks - taperOf(e, weeks), ez = easyOf(e, weeks), a = Math.max(15, from || L.start[level]), top = Math.max(L.top[level], a), n = B - ez.length - 1, cap = L.what === 'run' ? .125 : .2, g = n > 0 ? Math.min(cap, (top / a) ** (1 / n) - 1) : 0, out = []; let cur = a, k = 0;
  for (let w = 0; w < weeks; w++) { if (w >= B) out.push(five(Math.min(cur * (.6 - (w - B) * .15), 100))); else if (ez.includes(w)) out.push(five(cur * .7)); else { if (k++) cur = Math.min(top, Math.max(cur * (1 + g), g > .02 ? cur + (L.what === 'run' ? 4 : 8) : 0)); out.push(five(cur)); } } return out;
}
/** Is there time? Goes by how long the longest outing will be, not by the calendar alone. */
export function ready(e, { start, date, level, last }) {
  const weeks = weeksTo(start, date), at = n => n < 2 ? 0 : Math.max(...longs(e, n, level, last)), peak = at(weeks), need = e.long.need, ok = n => at(n) >= need && n >= e.ideal * .65; let first = weeks; while (first < 52 && !ok(first)) first++;
  return { weeks, peak, need, verdict: weeks < 2 ? 'far' : ok(weeks) ? 'steady' : peak >= need * .72 ? 'stretch' : 'far', first, by: addDays(date, (first - weeks) * 7) };
}
const HARD = { long: 2, mix: 2, quality: 2, engine: 1, liftA: 1, liftB: 1, swim: 0, swim2: 0, easy: 0, easy2: 0 };
/** Which session goes on which day: hard ones apart, the long one at the weekend. */
export function place(keys, on7) {
  let best = keys, bs = -1e9; const go = (left, at) => { if (!left.length) { let s = 0; at.forEach((k, i) => { const j = (i + 1) % at.length, n = at[j], next = (on7[j] - on7[i] + 7) % 7 === 1; if (next && at.length > 1) { if (HARD[k] === 2 && HARD[n] === 2) s -= 4; if (/lift/.test(k) && n === 'long') s -= 2; if (/lift/.test(k) && /lift/.test(n)) s -= 4; if (k.replace('2', '') === n.replace('2', '')) s -= 2; } if (k === 'long') s += on7[i] === 6 ? 5 : on7[i] === 5 ? 4.6 : 0; }); if (s > bs) { bs = s; best = at; } return; } left.forEach((k, i) => go([...left.slice(0, i), ...left.slice(i + 1)], [...at, k])); };
  go(keys, []); return best;
}
const LIFTS = { ocr: [['Pull and grip', 'pull hinge row2 bi core'], ['Legs and push', 'squat press lunge calves core2']], tri: [['Strength', 'squat pull hinge2 press core'], []], hike: [['Legs for hills', 'lunge squat hinge2 calves row'], ['Whole body', 'hinge press lunge pull2 core2']], sportive: [['Strength for cycling', 'squat hinge2 lunge row core'], ['Whole body', 'hinge press thrust pull2 core2']] };
const RUNLIFT = [['Strength for runners', 'squat hinge2 lunge calves core'], ['Whole body', 'hinge press thrust row core2']];
/* Hyrox strength days: a main lift, a superset or two, then stations done as a circuit. What changes from phase to phase is the weight, the reps and the rounds. */
const HX = { base: { main: { reps: [10, 8, 8, 6] }, rest: 120, a: [3, 10], rounds: 3, share: .75 }, build: { main: { sets: 5, lo: 5, hi: 5 }, rest: 150, a: [3, 8], rounds: 4, share: 1 }, peak: { main: { reps: [6, 5, 4, 4] }, rest: 150, a: [3, 8], rounds: 4, share: 1 }, taper: { main: { sets: 3, lo: 5, hi: 5 }, rest: 120, a: [2, 8], rounds: 2, share: .75 } };
function hyroxLift(upper, o, spans, weeks, ctx) {
  const kit = [...new Set([...o.kit, 'cardio'])], used = new Set(), by = new Map(ctx.exercises.map(x => [x.id, x])), fresh = o.level === 'new', best = slot => { const x = options(slot, { ...ctx, kit, level: o.level, easyOn: o.easyOn, never: o.never }).find(x => !used.has(x.id)); if (x) used.add(x.id); return x; };
  const S = Object.fromEntries((upper ? 'press ohp row2 core' : 'squat lunge hinge2 thrust').split(' ').map(k => [k, best(k)])), st = (i, share) => { const s = station(i, o, share, fresh ? .7 : 1), x = by.get(s.ex); return x && spares(x, o.easyOn || []) && !used.has(x.id) ? { ex: x.id, slot: 'fin', ...(s.d ? { lo: 1, hi: 1, d: s.d >= .1 ? Math.round(s.d * 20) / 20 : Math.round(s.d * 200) / 200 } : { lo: s.r, hi: s.r }), ...(s.w && { w: s.w }) } : null; }, move = (id, q) => by.has(id) && spares(by.get(id), o.easyOn || []) && !used.has(id) ? { ex: id, slot: 'fin', lo: 1, hi: 1, ...q } : null;
  return layer(Object.keys(spans).map(ph => {
    const H = HX[ph], lift = (slot, n, r) => S[slot] && { ex: S[slot].id, slot, sets: n, lo: r, hi: r + 2, rest: 75 }, m = S[upper ? 'press' : 'squat'], easyMain = fresh || !canLadder(m) ? { sets: 3, lo: 8, hi: canLadder(m) ? 10 : 15 } : H.main.reps ? { sets: H.main.reps.length, reps: H.main.reps, lo: Math.min(...H.main.reps), hi: Math.max(...H.main.reps) } : H.main, run = p => ({ ex: o.in ? 'running (treadmill)' : 'running (outdoor)', slot: 'fin', lo: 1, hi: 1, d: p });
    const join = l => { l = l.filter(Boolean); return l.map((x, i) => i < l.length - 1 ? { ...x, pair: true } : x); }, [n, r] = H.a, k = H.share;
    const loop = (upper ? [st(0, .3 * k), move('plank', { secs: 40 }), st(4, .3 * k), st(5, .2 * k)].map((x, i, l) => x && i && l[0]?.ex === x.ex ? move('stationary bike', { d: .5 }) : x) : [run(k > .9 ? .4 : .25), st(7, .16 * k), move('burpee', { lo: 8, hi: 8 }), st(6, .3 * k)]).filter(Boolean);
    return [m && { ex: m.id, slot: upper ? 'press' : 'squat', rest: H.rest, ...easyMain }, ...(upper ? join([lift('ohp', n, r), lift('row2', n, r)]) : [lift('lunge', n, r)]), ...(upper ? join([move('push ups', { sets: n, lo: 10, hi: 10, rest: 75 }), st(1, .3) && { ...st(1, .3), sets: n, rest: 75 }]) : join([lift('hinge2', n, r), lift('thrust', n, r)])), ...join(loop.map(x => ({ ...x, sets: Math.max(2, H.rounds - (fresh ? 1 : 0)), rest: 90, fin: true })))].filter(Boolean);
  }), Object.values(spans), weeks - 1);
}
export function makeEvent(o, ctx) {
  const e = EVENTS.find(x => x.id === o.id), weeks = weeksTo(o.start, o.date), on7 = [...o.on7].sort((a, b) => a - b), keys = place(e.keys.split(' ').slice(0, on7.length), on7), L = LIFTS[e.id] || RUNLIFT, kit = o.kit, easy = easyOf(e, weeks);
  const lift = k => build({ aim: 'fit', days: 1, level: o.level, mins: 45, weeks, kit: kit.filter(x => x !== 'cardio'), split: [L[k]], easyOn: o.easyOn, never: o.never, lay: (l, q, c) => arrange(l, { ...q, finish: false }, c) }, ctx).days[0];
  const spans = {}; for (let w = 0; w < weeks; w++) { const ph = phaseOf({ prog: e.id, weeks }, w); (spans[ph] ||= { from: w, to: w }).to = w; } const hx = u => ({ name: u ? 'Upper body' : 'Lower body', items: hyroxLift(u, o, spans, weeks, ctx) });
  const days = keys.map(k => k === 'liftA' ? e.id === 'hyrox' ? hx(false) : lift(0) : k === 'liftB' ? e.id === 'hyrox' ? hx(true) : lift(1) : { name: k, items: [] });
  return { kind: 'event', prog: e.id, name: o.name || e.name, date: o.date, start: o.start, weeks, on7, keys, days, ...(e.id === 'hyrox' && { num: true }), skip: [], level: o.level, kit, mins: 45, aim: 'fit', focus: [], easy, opts: { last: o.last, goal: o.goal, run: o.run, div: o.div, gear: o.gear, t5: o.t5, by: o.by } };
}
export const dateOf = (p, w, d) => d >= p.keys.length ? p.date : addDays(weekStart(p.start), w * 7 + p.on7[d]);
/** Everything about one session. */
export function sess(p, w, d) {
  const e = eventOf(p); if (d >= p.keys.length) return { key: 'race', name: p.name, kind: 'race', mins: 0 };
  const ph = phaseOf(p, w), final = w === p.weeks - 1, ez = p.easy.includes(w); let i = 0; for (let k = 0; k < w; k++) if (phaseOf(p, k) === ph && !p.easy.includes(k)) i++; let key = p.keys[d]; const away = daysBetween(dateOf(p, w, d), p.date);
  if (final && (key === 'long' || key === 'mix' && e.id !== 'hyrox')) key = 'easy'; if (final && key === 'quality' && away < 3) key = 'easy';
  // Hill repeats stay in minutes, as nobody knows how long the hill is.
  const nm = NAME[e.sport], run = (name, s, note, sport = e.sport) => { const P = sport === 'run' && p.opts?.by === 'km' && name !== 'Hill repeats' && pacesFrom(p.opts.t5 || 1680), segs = P ? farParts(s, P) : parts(s); return { key, name, kind: sport, run: s, segs, say: f => P ? farWords(s, P, f) : phrase(s, f), note, mins: Math.round(total(segs) / 60), ...(P && { km: Math.round(metresOf(segs) / 100) / 10, paces: P }) }; };
  if (/lift/.test(key)) return { key, name: nameAt(p, w, d), kind: 'lift', mins: estimate({ items: p.days[d].items.filter(i => inWeek(i, w)).map(i => itemAt(i, w)) }), note: '' };
  if (key === 'long') { const m = longs(e, p.weeks, p.level, p.opts.last)[w], pick = p.prog === 'marathon' && ph === 'peak' && i % 2 && m > 100; return run(nm[0], pick ? `E${m - 50} S40 E10` : `E${m}`, e.id === 'hike' ? 'Wear the boots and carry the pack you will use on the day. Find hills if you can.' : e.id === 'sportive' || e.id === 'tri' ? 'Easy enough to talk. Practise eating and drinking as you go.' : pick ? 'The steady part is the pace you hope to hold on the day.' : m > 75 ? 'Slow enough to talk. Practise with the food and drink you will use on the day.' : 'Slow enough to talk in sentences.'); }
  if (key === 'quality') { const s = ez ? e.id === 'hike' ? 'W5 (S5 W2)x2 W5' : e.id === 'sportive' ? 'E45' : 'E25' : QUAL[e.id][ph][(w === p.weeks - 1 ? QUAL[e.id][ph].length - 1 : i) % QUAL[e.id][ph].length], sp = e.id === 'tri' ? 'run' : e.sport, hill = e.id === 'ocr' && /W/.test(s); return run(ez && e.id !== 'hike' ? NAME[sp][1] : hill ? 'Hill repeats' : NAME[sp][2], s, hill ? 'Find a hill that takes about as long as the fast part. Run up, walk down.' : e.id === 'hike' ? 'Stairs, a step machine, a steep treadmill or a real hill. Coming down slowly counts too.' : '', sp); }
  if (key === 'swim' || key === 'swim2') return { key, ...swim(p, ph, i, key === 'swim2', ez) };
  if (key === 'engine') { const n = { base: 4, build: 5, peak: 6, taper: 3 }[ph] - (ez ? 1 : 0); return run('SkiErg and rower', `E5 (S4 W1.5)x${n} E5`, 'Swap machines every other round. No SkiErg or rower? Use a bike.', 'erg'); }
  if (key === 'mix') { const last = ph === 'peak' && phaseOf(p, w + 1) === 'taper', x = e.id === 'hyrox' ? hyroxMix(p, ph, i, ez, last) : e.id === 'tri' ? brick(p, ph, ez) : circuit(p, ph, ez); return { key, kind: 'mix', ...x, mins: five(x.steps.reduce((a, s) => a + s.t, 0) / 60 + (e.id === 'hyrox' ? 5 : 3)) }; }
  const b = { new: 25, some: 35, lots: 45 }[p.level] * (e.sport === 'run' ? 1 : 1.5) + (/half|marathon/.test(e.id) && ph !== 'base' ? 10 : 0), m = final ? away <= 2 ? 15 : 20 : five(b * (ph === 'taper' ? .7 : ez ? .8 : 1)); return run(nm[1], `E${m}`, final && away <= 2 ? 'Just to loosen up. If you would rather rest, rest.' : 'Properly easy. This is what lets the hard days be hard.', e.id === 'tri' ? 'ride' : e.sport);
}
/** Every session with its date. The last few days before the event are kept clear. */
export function agenda(p) {
  const out = []; for (let w = 0; w < p.weeks; w++) for (let d = 0; d < p.keys.length; d++) { const date = dateOf(p, w, d), away = daysBetween(date, p.date); if (date < p.start || away < (p.prog === 'marathon' ? 2 : 1)) continue; if (away < 5 && /lift|mix|engine/.test(p.keys[d])) continue; out.push({ w, d, date }); }
  return [...out, { w: p.weeks - 1, d: p.keys.length, date: p.date }];
}
export function standingOf(p, workouts, now) {
  const all = agenda(p), done = new Map(workouts.filter(w => w.plan?.id === p.id).map(w => [`${w.plan.w}-${w.plan.d}`, w])), skip = new Set(p.skip), k = a => `${a.w}-${a.d}`, next = all.find(a => a.date >= now && !done.has(k(a)) && !skip.has(k(a))) || null, w = Math.max(0, Math.min(p.weeks - 1, Math.floor(daysBetween(weekStart(p.start), now) / 7)));
  return { all, done, skip, next, w, days: daysBetween(now, p.date), past: now > p.date };
}
export const weekLoad = (p, w) => agenda(p).filter(a => a.w === w && a.d < p.keys.length).reduce((a, x) => a + sess(p, x.w, x.d).mins, 0);
export const daysFor = n => n >= 6 ? [0, 1, 2, 3, 5, 6] : n === 5 ? [0, 1, 3, 5, 6] : n === 4 ? [0, 2, 4, 6] : [1, 3, 6];

/* ---------- times ---------- */
/** Riegel's rule: how a time at one distance usually carries to another. */
export const predict = (t, from, to) => t * (to / from) ** 1.06;
/** Training paces, in seconds a kilometre, from a recent 5 km time. */
export function pacesFrom(t5) { const k = t5 / 5; return { E: [k * 1.25, k * 1.4], S: [k * 1.05, k * 1.11], F: [k * .96, k * 1.0] }; }
