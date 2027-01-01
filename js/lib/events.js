// Plans that count back from a date in the diary. Every session has its own day, so a missed one is simply let go.
import { build, nameAt, estimate, inWeek, itemAt, setsIn, owns } from './plan.js';
import { arrange } from './blocks.js';
import { strength, keepMine } from './strong.js';
import { fitDay, stretch, runKnob, lapsOf, lapKnob, lapWords } from './fit.js';
import { quick, isRace, cardio, mixOf, guide } from './races.js';
import { parts, total, phrase, PACES } from './programmes.js';
import { farParts, farWords, farText, metresOf } from './far.js';
import { quickest } from './route.js';
import { addDays, daysBetween, weekStart } from './dates.js';

const T = (a, b, c) => ({ new: a, some: b, lots: c });
/** long: the week's longest outing in minutes, where it tops out by experience, and the least that makes the day comfortable. */
export const EVENTS = [
  { id: 'hyrox', name: 'Hyrox', sub: 'Eight 1 km runs, with a station after each', col: 'gold', x: 'sled push', ideal: 12, taper: 2, sport: 'run', long: { what: 'run', top: T(60, 65, 75), need: 35, start: T(20, 35, 45) }, keys: 'mix quality liftA liftB combo long', few: { 3: 'mix quality liftC' }, over90: 1 },
  { id: 'e5k', name: '5K', sub: 'A quicker parkrun, or a first race', col: 'orange', x: 'sprint intervals', km: 5, ideal: 8, taper: 1, sport: 'run', long: { what: 'run', top: T(50, 65, 80), need: 35, start: T(20, 30, 45) }, keys: 'long quality easy liftA easy2 liftB' },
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
  if (q.d) o.d = share === 1 ? q.d : q.d < .3 ? Math.max(1, Math.round(q.d * share * 200)) / 200 : Math.round(q.d * share * 20) / 20; if (q.r) o.r = Math.max(1, Math.round(q.r * share / 5)) * 5; return o;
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
const hyroxMix = (p, T, easy) => { const m = mixOf(T, easy, p.level); return { name: m.name, type: m.type || 'mix', note: m.note, about: m.about, steps: m.l.flatMap(k => typeof k === 'number' ? [runStep(m.km, p), station(k, p.opts, m.share, m.load)] : k.run ? [runStep(k.run, p)] : k.s != null ? [station(k.s, p.opts, k.share, m.load)] : [k]) }; };

/* ---------- session content ---------- */
const QUAL = {
  tri: { base: ['E10 (F1 E1.5)x6 E5', 'E10 (S5 E2)x3 E5', 'E10 (F1 E1.5)x8 E5'], build: ['E10 (S6 E2)x3 E5', 'E10 (F2 E2)x6 E5', 'E10 S20 E5', 'E10 (F3 E2)x5 E5'], peak: ['E10 (S8 E2)x2 E5', 'E10 (F3 E2)x4 E5'], taper: ['E10 (F1 E2)x5 E5'] },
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
/** Each week's race practice carries its number, and says underneath which sort it is. The big ones keep their own names. */
const simName = (x, w) => x.type === 'sim' ? x : { ...x, name: `Race simulation ${w + 1}`, about: x.name };
const circuit = (p, ph, easy) => { const n = easy || ph === 'taper' ? 2 : { base: 3, build: 4, peak: 5 }[ph], round = [{ n: 'Run', ex: 'running (outdoor)', d: .4, t: 150, run: 1 }, { n: 'Burpees', ex: 'burpee', r: 10, t: 50 }, { n: 'Heavy carry', ex: 'farmers walk', d: .1, t: 60 }, ...(p.kit.includes('bar') ? [{ n: 'Pull-ups, or hang for as long', ex: 'pull up', r: 5, t: 40 }] : [{ n: 'Press-ups', ex: 'push ups', r: 12, t: 40 }]), { n: 'Walking lunges', ex: 'walking lunge', r: 20, t: 60 }]; return { name: 'Obstacle circuit', steps: Array.from({ length: n }, () => round).flat(), note: `${n} times round with as little rest as you can manage. Run, then work while you are out of breath: that is the race.` }; };
const brick = (p, ph, easy) => { const [b, r] = easy || ph === 'taper' ? [20, 8] : { base: [30, 8], build: [40, 12], peak: [50, 18] }[ph]; return { name: 'Bike, then run', steps: [{ n: 'Bike', ex: 'cycling (outdoor)', mins: b, t: b * 60 }, { n: 'Change shoes', t: 120, gap: 1 }, { n: 'Run', ex: 'running (outdoor)', mins: r, t: r * 60, run: 1 }], note: 'Your legs will feel odd for the first few minutes of the run. That is what this one is for.' }; };

/* ---------- the calendar ---------- */
export const weeksTo = (start, date) => Math.round(daysBetween(weekStart(start), weekStart(date)) / 7) + 1;
const taperOf = (e, weeks) => weeks >= 8 ? e.taper : 1;
/** Which week's work a week holds. After going back over a missed week, everything sits one later until the taper. */
const heldBy = (p, w) => !p.back?.length || w >= p.weeks - taperOf(eventOf(p), p.weeks) ? w : Math.max(0, w - p.back.filter(b => b <= w).length);
export const easyAt = (p, w) => !!(p.easy.includes(heldBy(p, w)) || p.ease?.includes(w));
export const phaseOf = (p, w) => phase0(p, heldBy(p, w));
function phase0(p, w) { const e = eventOf(p), t = taperOf(e, p.weeks), B = p.weeks - t; if (w >= B) return 'taper'; const peak = Math.max(1, Math.round(B * .25)), build = Math.round(B * .4); return w >= B - peak ? 'peak' : w >= B - peak - build ? 'build' : 'base'; }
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
const HARD = { long: 2, mix: 2, quality: 2, quality2: 2, easy3: 0, engine: 1, combo: 1, liftA: 1, liftB: 1, liftC: 1, swim: 0, swim2: 0, easy: 0, easy2: 0 };
/** Short sessions on top of the training days, for anyone who wants more: what they are, and which event they suit. */
export const EXTRAS = [['xrun', 'An easy run', '20 to 35 minutes, on your upper body day'], ['engine', 'Cardio on the machines', '30 to 45 minutes, on your lower body day'], ['core', 'Core and mobility', '15 minutes, on a rest day if you have one']];
export const extrasFor = e => EXTRAS.filter(x => e.id === 'hyrox' || x[0] === 'core' && isRace(e.id));
/** The runs and strength days someone asked for, as the keys a plan is made of. */
export const mixFor = (runs, lifts, level) => [...['long', 'quality', 'easy', ...(level === 'new' ? ['easy2', 'easy3'] : runs > 4 ? ['quality2', 'easy2'] : ['easy2']), 'easy3'].filter((k, i, a) => a.indexOf(k) === i).slice(0, runs), ...['liftA', 'liftB'].slice(0, lifts)].join(' ');
/** The same mix over more days or fewer. What matters least goes first. */
export function fitMix(mix, n) { let l = mix.split(' '); for (const k of ['easy3', 'liftB', 'easy2', 'quality2', 'liftA', 'easy', 'quality']) if (l.length > n) l = l.filter(x => x !== k); for (const k of ['long', 'quality', 'easy', 'liftA', 'easy2', 'liftB', 'easy3']) if (l.length < n && !l.includes(k)) l.push(k); return l; }
/** Which session goes on which day: hard ones apart, the long one at the weekend. */
export function place(keys, on7) {
  const wk = keys.includes('mix') && keys.includes('quality') && keys.some(k => /liftC|combo|liftB/.test(k)) && !keys.includes('swim') && !keys.includes('easy') ? 'mix' : 'long'; let best = keys, bs = -1e9; const go = (left, at) => { if (!left.length) { let s = 0; at.forEach((k, i) => { const j = (i + 1) % at.length, n = at[j], next = (on7[j] - on7[i] + 7) % 7 === 1; if (next && at.length > 1) { if (HARD[k] === 2 && HARD[n] === 2) s -= 4; if (/lift/.test(k) && n === 'long') s -= 2; if (/lift|combo/.test(k) && /lift|combo/.test(n)) s -= 4; if (k.replace('2', '') === n.replace('2', '')) s -= 2; } if (wk === 'mix' && (k === 'liftA' && n === 'mix' && next)) s -= 3; if (k === wk) s += on7[i] === 6 ? 5 : on7[i] === 5 ? 4.6 : 0; }); if (s > bs) { bs = s; best = at; } return; } left.forEach((k, i) => go([...left.slice(0, i), ...left.slice(i + 1)], [...at, k])); };
  go(keys, []); return best;
}
const LIFTS = { ocr: [['Pull and grip', 'pull hinge row2 bi core'], ['Legs and push', 'squat press lunge calves core2']], tri: [['Strength', 'squat pull hinge2 press core'], []], hike: [['Legs for hills', 'lunge squat hinge2 calves row'], ['Whole body', 'hinge press lunge pull2 core2']], sportive: [['Strength for cycling', 'squat hinge2 lunge row core'], ['Whole body', 'hinge press thrust pull2 core2']] };
/* Which strength session each slot holds, week by week. Someone with one strength day a week gets them in turn. */
const CALLED = { lower: 'Lower body', upper: 'Upper body', full: 'Full body', legs: 'Strength for runners', body: 'Whole body', core: 'Core and mobility' };
const kindOf = (id, key, n, w) => key === 'core' ? 'core' : id !== 'hyrox' ? key === 'liftA' ? 'legs' : 'body' : key === 'liftC' || key === 'combo' ? 'full' : key === 'liftB' ? n === 4 && w % 2 ? 'full' : 'upper' : 'lower';
/** How far into its phase a week is: i counts from 0 and leaves out easier weeks, n is how many there are, last is the final one before the next phase. */
export function turnOf(p, w0) {
  const w = heldBy(p, w0), ph = phase0(p, w), easy = p.easy.includes(w), all = Array.from({ length: p.weeks }, (_, k) => k).filter(k => phase0(p, k) === ph && !p.easy.includes(k)), before = all.filter(k => k < w).length; return { ph, i: easy ? Math.max(0, before - 1) : before, n: all.length, last: all.at(-1) === w };
}
/** The week with the long run on the weekday someone asked for, and the rest placed around it. */
function longOn(keys, on7, day) { const i = on7.indexOf(day), j = keys.indexOf('long'); if (day == null || i < 0 || j < 0 || i === j) return keys; const rest = place(keys.filter(k => k !== 'long'), on7.filter(d => d !== day)); return [...rest.slice(0, i), 'long', ...rest.slice(i)]; }
export function makeEvent(o, ctx) {
  const e = EVENTS.find(x => x.id === o.id), weeks = weeksTo(o.start, o.date), on7 = [...o.on7].sort((a, b) => a - b), base = longOn(place(o.mix && isRace(e.id) ? fitMix(o.mix, on7.length) : (e.few?.[on7.length] || e.keys).split(' ').slice(0, on7.length), on7), on7, o.longOn), more = (o.also || []).filter(k => extrasFor(e).some(x => x[0] === k)), rest = [2, 4, 1, 3, 0, 5, 6].filter(d => !on7.includes(d)), also = more.map(k => k === 'xrun' ? on7[base.indexOf('liftB')] ?? rest[0] ?? on7[0] : k === 'engine' ? on7[base.indexOf('liftA')] ?? rest[1] ?? rest[0] ?? on7[0] : rest[0] ?? on7[base.indexOf('quality')] ?? on7[0]), keys = [...base, ...more], L = LIFTS[e.id], kit = o.kit, easy = easyOf(e, weeks), stub = { prog: e.id, weeks, easy };
  const lift = k => build({ aim: 'fit', days: 1, level: o.level, mins: 45, weeks, kit: kit.filter(x => x !== 'cardio'), split: [L[k]], easyOn: o.easyOn, never: o.never, lay: (l, q, c) => arrange(l, { ...q, finish: false }, c) }, ctx).days[0];
  const written = k => { const l = Array.from({ length: weeks }, (_, w) => ({ ...turnOf(stub, w), kind: kindOf(e.id, k, on7.length, w) })); return { name: CALLED[l.find(x => x.kind)?.kind] || 'Strength', names: l.map(x => x.kind && CALLED[x.kind]), items: strength(l, o, ctx, station) }; };
  const days = keys.map(k => !/lift|combo|core/.test(k) ? { name: k, items: [] } : L ? lift(k === 'liftA' ? 0 : 1) : written(k));
  return { kind: 'event', v: e.id === 'hyrox' ? 3 : 2, prog: e.id, name: o.name || e.name, date: o.date, start: o.start, weeks, on7, ...(also.length && { also }), keys, days, ...(e.id === 'hyrox' && { num: true }), skip: [], level: o.level, kit, mins: 45, aim: 'fit', focus: [], easy, opts: { last: o.last, goal: o.goal, run: o.run, div: o.div, gear: o.gear, t5: o.t5, by: o.by, in: o.in, side: o.side, open: o.open, also: more, len: o.len, rounds: o.rounds, ...(o.mix && { mix: o.mix }), ...(o.longOn != null && { longOn: o.longOn }) } };
}
export { isRace };
/** Whether a plan was laid out before strength days changed from week to week. */
export const isOld = p => p.kind === 'event' && isRace(p.prog) && (p.v || 1) < (p.prog === 'hyrox' ? 3 : 2);
/** The strength days for a plan laid out again as n, with the changes someone made to them kept. */
const written = (p, n) => n.keys.map((k, i) => { const was = p.days[p.keys.indexOf(k)]; return n.days[i].names ? keepMine(was, n.days[i]) : was && !isRace(p.prog) ? was : n.days[i]; });
export function refit(p, n) { const days = written(p, n); for (const [k, v] of Object.entries(fitsFor(p, n) || {})) { const [w, d] = k.split('-').map(Number); if (days[d]?.names?.[w] && (v.mins || v.rounds)) days[d] = fitDay(days[d], w, v, { drop: true, own: true }); } return days; }
/** Lengths chosen for single sessions, pointed at the same sessions in a plan laid out again as n. */
export const fitsFor = (p, n) => p.fit && Object.fromEntries(Object.entries(p.fit).map(([k, v]) => { const [w, d] = k.split('-').map(Number); return [`${w}-${n.keys.indexOf(p.keys[d])}`, v]; }).filter(([k]) => !k.includes('--')));
const again = (p, o, ctx) => makeEvent({ id: p.prog, name: p.name, start: p.start, level: p.level, kit: p.kit, easyOn: p.easyOn, ...p.opts, date: p.date, on7: p.on7, ...o }, ctx);
/** Sets the length, rounds or repeats of one session, or puts it back with null. Everything else in the plan stays. */
export function setFit(p, w, d, v, ctx) {
  const { [`${w}-${d}`]: _, ...rest } = p.fit || {}, q = { ...p, fit: v ? { ...rest, [`${w}-${d}`]: v } : rest }; if (!p.days[d]?.names) return q;
  const n = again(p, {}, ctx), day = refit(q, n)[n.keys.indexOf(p.keys[d])]; return day ? { ...q, days: p.days.map((x, i) => i === d ? { ...day, name: x.name, names: x.names } : x) } : q;
}
/** Sets the length and rounds of every strength day. */
export function setAll(p, v, ctx) { const q = { ...p, opts: { ...p.opts, ...v } }, days = refit(q, again(q, {}, ctx)); return { ...q, days: p.days.map((x, i) => x.names && days[i] ? { ...days[i], name: x.name, names: x.names } : x) }; }
/** The same plan laid out again, with a new date, days or extras if given. Sessions it did not have before count from today, so nobody is shown as behind. */
export function renew(p, ctx, { date = p.date, on7 = p.on7, also = p.opts?.also, len = p.opts?.len, rounds = p.opts?.rounds } = {}) {
  const n = makeEvent({ id: p.prog, name: p.name, start: p.start, level: p.level, kit: p.kit, easyOn: p.easyOn, ...p.opts, date, on7, also, len, rounds }, ctx), fresh = n.keys.filter(k => !p.keys.includes(k)), at = d => d === p.keys.length ? n.keys.length : n.keys.indexOf(p.keys[d]), { also: _, since, moved, alt, slots, ...rest } = p;
  return { ...rest, v: n.v, num: n.num, date, weeks: n.weeks, on7: n.on7, ...(n.also && { also: n.also }), keys: n.keys, days: refit(p, n), ...(p.fit && { fit: fitsFor(p, n) }), easy: n.easy, opts: { ...p.opts, also: n.opts.also, len, rounds }, skip: (p.skip || []).map(k => k.split('-').map(Number)).filter(([, d]) => at(d) >= 0).map(([w, d]) => `${w}-${at(d)}`), since: Object.fromEntries([...Object.entries(since || {}).filter(([k]) => n.keys.includes(k)), ...fresh.map(k => [k, ctx.now])]) };
}
/** Workouts already logged against a plan, pointed at the same sessions after it was laid out again. Only the ones that change. */
export function follow(p, n, workouts) { const at = d => d === p.keys.length ? n.keys.length : n.keys.indexOf(p.keys[d]); return workouts.filter(w => w.plan?.id === p.id && at(w.plan.d) !== w.plan.d).map(w => { const { plan, ...rest } = w, d = at(plan.d); return d < 0 ? rest : { ...rest, plan: { ...plan, d } }; }); }
/** A shorter race on the way: the week it falls in, and the session it takes the place of. */
export const SIDES = [['5K', 5], ['10K', 10], ['Half marathon', 21.0975]];
export function sideOf(p) { const s = p.opts?.side; if (!s || s.date < p.start) return null; const w = Math.floor(daysBetween(weekStart(p.start), s.date) / 7), d = [p.keys.indexOf('long'), p.keys.indexOf('quality')].find(i => i >= 0); return w >= 0 && w < p.weeks - 1 && d !== undefined ? { ...s, w, d } : null; }
export const dateOf = (p, w, d) => { if (d >= p.keys.length) return p.date; const s = sideOf(p); return s && s.w === w && s.d === d ? s.date : planned(p, w, d); };
const planned = (p, w, d) => p.moved?.[`${w}-${d}`] || addDays(weekStart(p.start), w * 7 + (p.on7[d] ?? p.also[d - p.on7.length]));
/** Whether this is one of the short extras rather than a training day. */
export const isExtra = (p, d) => d >= p.on7.length && d < p.keys.length;
/** What a session can be swapped for on a day when the planned one will not work. */
export const ALTS = [['engine', 'Cardio on the machines', 'Rower, SkiErg or bike'], ['easy', 'An easy run', 'Or a brisk walk']];
/** Everything about one session. */
export function sess(p, w, d) {
  const e = eventOf(p); if (d >= p.keys.length) return { key: 'race', name: p.name, kind: 'race', mins: 0 };
  const T = turnOf(p, w), { ph, i } = T, final = w === p.weeks - 1, ez = easyAt(p, w), races = isRace(e.id), side = sideOf(p); let key = p.keys[d]; const away = daysBetween(dateOf(p, w, d), p.date);
  if (final && (key === 'long' || key === 'mix' && e.id !== 'hyrox')) key = 'easy'; if (final && key === 'quality' && away < 3) key = 'easy'; if (key === 'quality2' && (final || ez || ph === 'taper')) key = 'easy2';
  // Hill repeats stay in minutes, as nobody knows how long the hill is.
  const own = p.fit?.[`${w}-${d}`], nm = NAME[e.sport], run = (name, s0, note, sport = e.sport, type = 'easy') => { const s = stretch(s0, own), knob = { ...runKnob(s0), was: runKnob(s0).v, v: runKnob(s).v }; const P = sport === 'run' && p.opts?.by === 'km' && name !== 'Hill repeats' && pacesFrom(p.opts.t5 || 1680), segs = P ? farParts(s, P) : parts(s); return { key, name, kind: sport, type, knob, run: s, segs, say: f => P ? farWords(s, P, f) : phrase(s, f), note, mins: Math.round(total(segs) / 60), ...(P && { km: Math.round(metresOf(segs) / 100) / 10, paces: P }) }; };
  // A distance to cover, whatever the plan counts in: a test, a practice or a race on the way.
  const t5 = p.opts?.t5 || { new: 2000, some: 1680, lots: 1440 }[p.level], cover = (name, km, k, type, note, ends = true) => { const t = Math.round(predict(t5, 5, km) / 5) * 5, by = p.opts?.by === 'km' && pacesFrom(t5), end = m => by ? farParts(`E${m}`, by) : parts(`E${m}`), segs = [...(ends ? end(10) : []), { k, m: km * 1000, s: t }, ...(ends ? end(5) : [])]; return { key, name, kind: 'run', type, segs, say: f => segs.map((x, j) => j === (ends ? 1 : 0) ? `${farText(x.m)}, ${type === 'practice' ? 'at the pace you want on the day' : 'as evenly and as fast as you can'}` : `${x.m ? farText(x.m) : `${x.s / 60} min`} ${f(x.k).toLowerCase()}`), note, mins: Math.round(total(segs) / 60), km, guess: t }; };
  if (side && side.w === w && side.d === d) return cover(`${side.name} race`, side.km, 'S', 'tune', 'A race on the way to the big one. The sessions around it are lighter to make room.', false);
  if (side && (side.w === w || dateOf(p, w, d) > side.date && daysBetween(side.date, dateOf(p, w, d)) < 3) && /^quality/.test(key)) key = 'easy';
  const alt = p.alt?.[`${w}-${d}`]; if (alt) key = alt;
  // With no day set aside for a long run, the running day takes turns between quick and long.
  const turns = e.id === 'hyrox' && key === 'quality' && !p.keys.includes('long'); if (turns && !ez && !T.last && ph !== 'taper' && i % 2) key = 'long';
  if (/lift|combo|core/.test(key)) { const l = p.days[d].items.filter(i => inWeek(i, w)).map(i => { const q = itemAt(i, w); return { ...q, sets: setsIn(q, ez) }; }); if (l.length || key !== 'combo') return { key, name: nameAt(p, w, d), kind: 'lift', type: 'lift', mins: estimate({ items: l }), note: '' }; key = 'engine'; }
  if (key === 'long') { const at = heldBy(p, w), m = five(longs(e, p.weeks, p.level, p.opts.last)[at] * (p.ease?.includes(w) && !p.easy.includes(at) ? .7 : 1)), up = races && e.id !== 'marathon' && (ph === 'build' || ph === 'peak') && i % 2 && !ez && m >= 40, reh = ph === 'peak' && T.last && !ez && { e5k: 3, e10k: 8 }[e.id], pick = p.prog === 'marathon' && ph === 'peak' && i % 2 && m > 100; if (reh) return cover(`Practice run, ${reh} km`, reh, 'S', 'practice', 'Run the middle part as if it were the day.'); return run(up ? 'Long run, quicker finish' : nm[0], up ? `E${m - 15} S10 E5` : pick ? `E${m - 50} S40 E10` : `E${m}`, e.id === 'hike' ? 'Wear the boots and carry the pack you will use on the day. Find hills if you can.' : e.id === 'sportive' || e.id === 'tri' ? 'Easy enough to talk. Practise eating and drinking as you go.' : pick ? 'The steady part is the pace you hope to hold on the day.' : m > 75 ? 'Slow enough to talk. Practise with the food and drink you will use on the day.' : 'Slow enough to talk in sentences.', undefined, up || pick ? 'farfast' : 'far'); }
  if (key === 'quality' && races) { if (ez) return run('Easy run with pick-ups', 'E15 (F0.5 E1)x4 E5', 'An easier week. The quick parts are smooth, not hard.', undefined, 'picks'); const q = quick(e.id, turns && !T.last ? { ...T, i: i >> 1 } : T, p.level, final); return q.km ? cover(q.name, q.km, 'F', 'test', 'Warm up well, then see what you can do.') : run(q.name, q.run, '', undefined, q.type); }
  // A second quicker run for those who run five days or more. It is the steady sort, unless the week already has that.
  if (key === 'quality2') { if (/tempo|steady/.test(quick(e.id, T, p.level, false).type)) return run('Short repeats', 'E10 (F1 E1.5)x8 E5', 'The week’s other quick run is a steady one, so this keeps your legs fast.', undefined, 'short'); const m = Math.min({ base: 16, build: 24, peak: 28 }[ph] || 12, { base: 10, build: 15, peak: 20 }[ph] + i * 2); return run('Steady middle', `E10 S${m} E5`, 'Easy, then steady, then easy. Nothing in it should feel like a race.', undefined, 'tempo'); }
  if (key === 'quality') { const s = ez ? e.id === 'hike' ? 'W5 (S5 W2)x2 W5' : e.id === 'sportive' ? 'E45' : 'E25' : QUAL[e.id][ph][(w === p.weeks - 1 ? QUAL[e.id][ph].length - 1 : i) % QUAL[e.id][ph].length], sp = e.id === 'tri' ? 'run' : e.sport, hill = e.id === 'ocr' && /W/.test(s); return run(ez && e.id !== 'hike' ? NAME[sp][1] : hill ? 'Hill repeats' : NAME[sp][2], s, hill ? 'Find a hill that takes about as long as the fast part. Run up, walk down.' : e.id === 'hike' ? 'Stairs, a step machine, a steep treadmill or a real hill. Coming down slowly counts too.' : '', sp, ez ? 'easy' : /F/.test(s) ? 'long' : 'steady'); }
  if (key === 'swim' || key === 'swim2') return { key, ...swim(p, ph, i, key === 'swim2', ez) };
  if (key === 'engine') { const c = cardio(T, ez, p.level); return run(c.name, c.run, c.note, 'erg', 'erg'); }
  if (key === 'mix') { const x = e.id === 'hyrox' ? simName(hyroxMix(p, T, ez), w) : e.id === 'tri' ? brick(p, ph, ez) : circuit(p, ph, ez);
    // The big practices keep their distance: that is the point of them.
    if (e.id !== 'tri' && x.type !== 'sim') { const { lap, n } = lapsOf(x.steps), v = own?.laps || n; x.knob = { ...lapKnob(x.steps), v, was: n }; if (v !== n) { x.steps = Array.from({ length: v }, () => lap).flat(); x.about = lapWords(x.about, v); x.note = lapWords(x.note, v); } }
    return { key, kind: 'mix', type: 'mix', ...x, mins: five(x.steps.reduce((a, s) => a + s.t, 0) / 60 + (e.id === 'hyrox' ? 5 : 3)) }; }
  const b = { new: 25, some: 35, lots: 45 }[p.level] * (e.sport === 'run' ? 1 : 1.5) + (/half|marathon/.test(e.id) && ph !== 'base' ? 10 : 0), most = races && !final && p.keys.includes('long') ? five(longs(e, p.weeks, p.level, p.opts.last)[heldBy(p, w)]) : 999, m = final ? away <= 2 ? 15 : 20 : Math.min(Math.max(15, most), five(b * (ph === 'taper' ? .7 : ez ? .8 : 1))), rec = races && (key === 'easy2' || key === 'easy3' || key === 'xrun'), picks = races && key === 'easy' && !final && !ez && (ph === 'build' || ph === 'peak') && i % 2 === 1 && m >= 20; return run(picks ? 'Easy run with pick-ups' : rec ? 'Recovery run' : nm[1], picks ? `E${m - 14} (F0.5 E1)x6 E5` : `E${rec ? Math.max(15, m - 5) : m}`, final && away <= 2 ? 'Just to loosen up. If you would rather rest, rest.' : 'Properly easy. This is what lets the hard days be hard.', e.id === 'tri' ? 'ride' : e.sport, picks ? 'picks' : rec ? 'recovery' : 'easy');
}
/** What a session is for, how hard it should feel, and how to get it right. */
export const guideOf = s => guide(s.type, s.kind);
/** What a stretch of the plan holds: each phase with its weeks, how many of each session, and the days that matter most. */
const SORT = s => s.kind === 'lift' ? s.name.replace(/ \d+$/, '') : s.kind === 'mix' ? s.type === 'sim' ? 'Practice race' : /^Race sim/.test(s.name) ? 'Race simulation' : 'Stations' : s.kind === 'erg' ? 'Cardio' : /^(far|farfast)$/.test(s.type) ? 'Long run' : /^(easy|recovery|picks)$/.test(s.type) ? 'Easy run' : /^(test|practice|tune)$/.test(s.type) ? 'Test or practice' : 'Quicker run';
export function roadOf(p) {
  const out = []; for (const a of agenda(p)) { if (a.d >= p.keys.length) continue; const ph = phaseOf(p, a.w), s = sess(p, a.w, a.d); let q = out.at(-1); if (q?.ph !== ph) out.push(q = { ph, from: a.w, to: a.w, start: a.date, end: a.date, mix: new Map(), big: [] }); q.to = a.w; q.end = a.date; const k = SORT(s); q.mix.set(k, (q.mix.get(k) || 0) + 1); if (/^(sim|test|practice|tune)$/.test(s.type)) q.big.push({ ...a, name: s.name, mins: s.mins }); }
  return out.map(q => ({ ...q, mix: [...q.mix].sort((a, b) => b[1] - a[1]) }));
}
/** Every session with its date. The last few days before the event are kept clear. */
export function agenda(p) {
  const out = [], side = sideOf(p); for (let w = 0; w < p.weeks; w++) for (let d = 0; d < p.keys.length; d++) { const mine = side && side.w === w && side.d === d, date = mine ? side.date : planned(p, w, d), away = daysBetween(date, p.date); if (date < p.start || away < (p.prog === 'marathon' ? 2 : 1) || p.since?.[p.keys[d]] > date || p.life?.some(l => l.rest && date >= l.from && date <= l.to)) continue; if (away < 5 && /lift|mix|engine|combo/.test(p.keys[d])) continue; if (side && !mine) { const gap = daysBetween(date, side.date); if (!gap || Math.abs(gap) === 1 && /lift|mix|combo|engine|quality|long/.test(p.keys[d])) continue; } out.push({ w, d, date }); }
  return [...out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0), { w: p.weeks - 1, d: p.keys.length, date: p.date }];
}
export function standingOf(p, workouts, now) {
  const all = agenda(p), done = new Map(workouts.filter(w => owns(p, w)).map(w => [`${w.plan.w}-${w.plan.d}`, w])), skip = new Set(p.skip), k = a => `${a.w}-${a.d}`, next = all.find(a => a.date >= now && !done.has(k(a)) && !skip.has(k(a))) || null, w = Math.max(0, Math.min(p.weeks - 1, Math.floor(daysBetween(weekStart(p.start), now) / 7)));
  return { all, done, skip, next, w, days: daysBetween(now, p.date), past: now > p.date };
}
/** A week that did not happen: last week, or the last few, with most of the training missed and nothing done since. */
export function missedWeek(p, workouts, now) {
  const g = standingOf(p, workouts, now); if (!p.on || g.past || p.asked >= g.w || g.w < 1 || g.w >= p.weeks - taperOf(eventOf(p), p.weeks)) return null; const main = w => g.all.filter(a => a.w === w && a.d < p.on7.length), did = w => main(w).filter(a => g.done.has(`${a.w}-${a.d}`)).length;
  if (did(g.w) || main(g.w - 1).length < 2 || did(g.w - 1) * 2 >= main(g.w - 1).length) return null; let n = 1; while (g.w - n - 1 >= 0 && main(g.w - n - 1).length > 1 && !did(g.w - n - 1)) n++; return { w: g.w, n, did: did(g.w - 1), of: main(g.w - 1).length };
}
/** Three ways on: go back over what was missed, take an easier week, or leave the plan as it is. */
export const afterMiss = (p, m, how) => ({ ...p, asked: m.w, ...(how === 'back' && { back: [...(p.back || []), ...Array(Math.min(m.n, 4)).fill(m.w)] }), ...(how === 'ease' && { ease: [...new Set([...(p.ease || []), m.w])] }) });
/** The latest 5 km test done for a plan that its paces do not know about yet. t is null when the time itself was not measured. */
export function tested(p, workouts) {
  if (!isRace(p.prog)) return null; const w = workouts.find(x => owns(p, x) && x.plan.d < p.keys.length && sess(p, x.plan.w, x.plan.d).type === 'test'); if (!w || p.opts.t5w === w.id) return null; return { w, t: testTime(w) };
}
const okTime = t => t >= 780 && t <= 3300 ? Math.round(t) : null;
/** How long the 5 km itself took: marked as it was run, or the quickest 5 km of the route, or the whole run when that is all it was. */
export function testTime(w) {
  if (w.test) return okTime(w.test); const part = w.run?.parts?.find(x => x.k === 'F' && x.m >= 4900 && x.m <= 5100); if (part) return okTime(part.s / part.m * 5000); const q = w.track && quickest(w.track, 5); if (q) return okTime(q);
  const s = w.entries.flatMap(e => e.sets), d = s.reduce((a, x) => a + (x.d || 0), 0), t = s.reduce((a, x) => a + (x.t || 0), 0); return d >= 4.8 && d <= 5.3 ? okTime(t / d * 5) : null;
}
export const weekLoad = (p, w) => agenda(p).filter(a => a.w === w && a.d < p.keys.length).reduce((a, x) => a + sess(p, x.w, x.d).mins, 0);
export const daysFor = n => n >= 6 ? [0, 1, 2, 3, 5, 6] : n === 5 ? [0, 1, 3, 5, 6] : n === 4 ? [0, 2, 4, 6] : [1, 3, 6];

/* ---------- times ---------- */
/** Riegel's rule: how a time at one distance usually carries to another. */
export const predict = (t, from, to) => t * (to / from) ** 1.06;
/** Training paces, in seconds a kilometre, from a recent 5 km time. */
export function pacesFrom(t5) { const k = t5 / 5; return { E: [k * 1.25, k * 1.4], S: [k * 1.05, k * 1.11], F: [k * .96, k * 1.0] }; }
