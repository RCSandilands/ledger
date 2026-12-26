// Ready-made programmes, programmes that work towards one number, and running plans.
import { slotOf, build, easyWeek, WEEKDAYS } from './plan.js';
import { STEP, BAR } from './muscles.js';
import { addDays, daysBetween } from './dates.js';
import { MORE, WAVES, RIDES, SWIMS, swimParts, swimWords, swimMetres } from './plans.js';

const GYM = ['barbell', 'dumbbell', 'bench', 'machines', 'bar', 'cardio'];
/** Every programme here is built by the same code as a personal plan, so its weights come from what someone has lifted. */
const FIRST = [
  { id: 'start', name: 'First steps in the gym', tag: 'gym', level: 'new', aim: 'fit', days: 3, weeks: 8, mins: 45, kit: ['dumbbell', 'bench', 'machines', 'cardio'], who: 'New to lifting, or back after a long break', about: 'Machines and dumbbells, so nothing is hard to learn. You repeat the same few movements and add a little when they feel comfortable.' },
  { id: 'barbell', name: 'Barbell basics', tag: 'strength', level: 'some', aim: 'strength', days: 3, weeks: 12, mins: 60, kit: ['barbell', 'bench', 'bar', 'dumbbell'], split: [['Squat and bench', 'squat press row core'], ['Deadlift and press', 'hinge ohp pull core2'], ['Squat and bench, lighter', 'squat press2 row2 hinge2']], who: 'Anyone who wants to get strong on the big lifts', about: 'Squat, bench, deadlift and overhead press, with rows and pull-ups to balance them. Few exercises, long rests, steady progress.' },
  { id: 'upperlower', name: 'Upper and lower', tag: 'muscle', level: 'some', aim: 'muscle', days: 4, weeks: 8, mins: 60, kit: GYM, who: 'Four days a week, some experience', about: 'Two upper body days and two leg days, so every muscle is trained twice a week with time to recover.' },
  { id: 'ppl', name: 'Push, pull, legs', tag: 'muscle', level: 'lots', aim: 'muscle', days: 6, weeks: 8, mins: 60, kit: GYM, who: 'Experienced lifters who like being in the gym', about: 'Six shorter-themed sessions a week. Each muscle is trained twice with different exercises the second time round.' },
  { id: 'ppl3', name: 'Push, pull, legs, three days', tag: 'muscle', level: 'lots', aim: 'muscle', days: 3, weeks: 12, mins: 60, kit: GYM, who: 'The same idea on half the days', about: 'One push, one pull and one leg session a week. More work in each, and four days off to live your life.' },
  { id: 'dumbbells', name: 'Home dumbbells', tag: 'home', level: 'some', aim: 'muscle', days: 3, weeks: 8, mins: 45, kit: ['dumbbell'], who: 'A pair of dumbbells and some floor', about: 'Full body sessions that need no bench or rack. When your dumbbells stop feeling heavy, it moves you up in reps.' },
  { id: 'nokit', name: 'No equipment', tag: 'home', level: 'new', aim: 'fit', days: 3, weeks: 4, mins: 30, kit: [], who: 'Home, a hotel room or the park', about: 'Bodyweight strength and a short burst of cardio. Good for getting started, or for keeping going while you travel.' },
  { id: 'twoday', name: 'Two days a week', tag: 'gym', level: 'some', aim: 'muscle', days: 2, weeks: 12, mins: 60, kit: GYM, who: 'Busy weeks', about: 'Two full body sessions that cover everything. Two done every week beats four done now and then.' },
  { id: 'lunch', name: 'Half-hour sessions', tag: 'gym', level: 'some', aim: 'lean', days: 4, weeks: 8, mins: 30, kit: GYM, who: 'Lunch breaks', about: 'Four compact sessions of the lifts that matter most, with a little cardio to finish.' },
  { id: 'glutes', name: 'Legs and glutes', tag: 'muscle', level: 'some', aim: 'muscle', days: 4, weeks: 8, mins: 60, kit: GYM, focus: ['glutes'], split: [['Glutes and hamstrings', 'thrust hinge lunge hams core'], ['Upper body', 'row press pull2 side tri'], ['Quads and glutes', 'squat lunge thrust quads calves'], ['Whole body', 'hinge2 ohp squat2 row2 core2']], who: 'More work for your lower body', about: 'Three sessions lean on glutes and legs, with enough upper body work to stay balanced.' },
  { id: 'w-lower4', name: 'Glutes, legs and shape, four days', tag: 'hers', level: 'some', aim: 'muscle', days: 4, weeks: 10, mins: 60, kit: GYM, focus: ['glutes'], split: [['Glutes and hamstrings', 'thrust hinge lunge hams core'], ['Upper body', 'pull press row side tri'], ['Quads and glutes', 'squat thrust lunge quads calves'], ['Shoulders, back and core', 'ohp row2 side rear core2']], who: 'Lower body first, with a proper upper body day too', about: 'Three of the four days work your glutes, led by hip thrusts and hinges you can keep adding weight to. Shoulders and back get their own day, which is what gives an even, athletic look.' },
  { id: 'w-strong3', name: 'Strong all over, three days', tag: 'hers', level: 'new', aim: 'strength', days: 3, weeks: 12, mins: 45, kit: GYM, split: [['Squat and row', 'squat row press core'], ['Hinge and press', 'hinge ohp pull lunge'], ['Hips and arms', 'thrust press2 row2 bi tri']], who: 'New to weights, or ready to lift heavier', about: 'Each session leads with one big lift and builds it week by week. Heavier weights for fewer reps make you stronger and help keep bones strong. They do not make you bulky overnight.' },
  { id: 'w-five', name: 'Five-day body split', tag: 'hers', level: 'lots', aim: 'muscle', days: 5, weeks: 8, mins: 60, kit: GYM, focus: ['glutes'], split: [['Glutes, heavy', 'thrust hinge lunge core'], ['Back and biceps', 'pull row row2 rear bi'], ['Quads', 'squat lunge quads calves core2'], ['Shoulders and chest', 'ohp press side side tri'], ['Glutes and hamstrings, lighter', 'hinge2 thrust hams lunge']], who: 'Experienced, and happy in the gym five days a week', about: 'One heavy glute day and one lighter one at the other end of the week, with a day each for back, quads and shoulders in between.' },
  { id: 'w-home', name: 'Sculpt at home', tag: 'hers', level: 'some', aim: 'lean', days: 3, weeks: 8, mins: 45, kit: ['dumbbell'], focus: ['glutes'], split: [['Lower body', 'squat hinge thrust lunge core'], ['Upper body', 'press row ohp bi tri'], ['Whole body', 'lunge thrust row2 side core2']], who: 'A pair of dumbbells and some floor', about: 'Steady strength work with a short burst of cardio to finish. No bench or rack needed.' },
  { id: 'm-ul4', name: 'Size and strength, four days', tag: 'his', level: 'some', aim: 'muscle', days: 4, weeks: 10, mins: 60, kit: GYM, split: [['Chest, shoulders and triceps', 'press ohp fly side tri'], ['Legs, squat day', 'squat lunge hams calves core'], ['Back and biceps', 'pull row row2 rear bi'], ['Legs, deadlift day', 'hinge quads thrust calves core2']], who: 'A big upper body without skipping legs', about: 'Pressing and pulling get a day each and legs get two, so the whole of you grows. Every lift has a weight to beat.' },
  { id: 'm-vtaper', name: 'V shape: back, shoulders and chest', tag: 'his', level: 'some', aim: 'muscle', days: 4, weeks: 8, mins: 60, kit: GYM, focus: ['shoulders'], split: [['Back width', 'pull row pull2 rear bi'], ['Chest and shoulders', 'press ohp press2 side tri'], ['Legs', 'squat hinge2 quads hams calves'], ['Shoulders and arms', 'side row2 fly bi tri']], who: 'Wider shoulders and back, a tighter-looking waist', about: 'Extra work for the sides of your shoulders and your lats, the muscles that make the biggest difference to your outline. One full leg day keeps things level.' },
  { id: 'm-five', name: 'Five-day body part split', tag: 'his', level: 'lots', aim: 'muscle', days: 5, weeks: 8, mins: 60, kit: GYM, split: [['Chest', 'press press2 fly tri core'], ['Back', 'pull row row2 rear bi'], ['Legs', 'squat hinge2 lunge quads calves'], ['Shoulders', 'ohp side rear press2 core2'], ['Arms', 'bi tri bi2 tri2']], who: 'Experienced lifters who like one job a day', about: 'The classic split: each area gets a day to itself and most of a week to recover. Presses and rows overlap enough that nothing is left for seven full days.' },
  { id: 'm-lean3', name: 'Lean and strong, three days', tag: 'his', level: 'new', aim: 'lean', days: 3, weeks: 10, mins: 45, kit: GYM, split: [['Squat, bench, row', 'squat press row core'], ['Deadlift, press, pull', 'hinge ohp pull lunge'], ['Whole body', 'squat2 press2 row2 bi tri']], who: 'Losing fat while keeping the muscle you have', about: 'Big lifts that work everything three times a week, each finished with a little cardio. Pair it with a small calorie deficit in Food.' },
];
export const READY = [...FIRST, ...MORE];
export const TAGS = [['', 'All'], ['phase', 'Phased'], ['class', 'Classes'], ['event', 'Events'], ['hers', 'Women’s splits'], ['his', 'Men’s splits'], ['gym', 'Getting going'], ['strength', 'Strength'], ['muscle', 'Muscle'], ['goal', 'One big goal'], ['home', 'At home'], ['kit', 'Kettlebells and bands'], ['travel', 'Hotels'], ['later', 'Over 50 and menopause'], ['run', 'Running'], ['both', 'Lift and run'], ['ride', 'Cycling'], ['swim', 'Swimming'], ['mobile', 'Mobility']];
export const makeReady = (r, ctx, on7 = WEEKDAYS[r.days]) => ({ name: r.name, prog: r.id, on7, skip: [], ...withThen(r, build({ focus: [], ...r, cardio: r.move }, r.not ? { ...ctx, exercises: ctx.exercises.filter(x => !r.not.test(x.name)) } : ctx)) });
/** Some days end with a short optional class. */
const withThen = (r, b) => { if (r.then) b.days.forEach((d, i) => { if (r.then[i]) d.then = [r.then[i]]; }); return b; };

/* ---------- one big goal ---------- */
export const FAMILY = {
  bench: ['Bench press', ['press', 'press2'], [['Heavy bench', 'row tri side'], ['Legs and back', 'squat hinge2 pull core'], ['Lighter bench', 'press2 row2 bi tri2']]],
  squat: ['Squat', ['squat', 'squat2'], [['Heavy squat', 'press hinge2 core'], ['Upper body', 'press2 row ohp pull2'], ['Lighter squat', 'thrust row2 quads core2']]],
  deadlift: ['Deadlift', ['hinge', 'hinge2'], [['Heavy deadlift', 'press2 squat2 core'], ['Upper body', 'press row ohp pull2'], ['Lighter deadlift', 'lunge pull thrust core2']]],
  ohp: ['Overhead press', ['ohp'], [['Heavy press', 'pull side tri'], ['Legs and back', 'squat hinge2 row core'], ['Lighter press', 'press row2 rear bi']]],
};
export const familyOf = x => Object.keys(FAMILY).find(k => FAMILY[k][1].includes(slotOf(x)));
const ago = (l, now, a, b = 0) => l.filter(s => { const d = daysBetween(s.date, now); return d <= a && d >= b; }), most = (l, k) => Math.max(0, ...l.map(s => s[k] || 0));
/** What someone could lift once today, going by their log, and the best they have ever had. */
export function standing(sessions, now) { const r = most(ago(sessions, now, 90), 'e1rm'), y = most(ago(sessions, now, 400), 'e1rm'), best = most(sessions, 'e1rm'); return { cur: Math.round(r || y * .9 || best * .8), best: Math.round(best), stale: !r && best > 0 }; }
export const repsNow = (sessions, now) => { const R = l => Math.max(0, ...l.flatMap(s => s.sets.filter(q => !q.w).map(q => q.r))); return R(ago(sessions, now, 90)) || Math.floor(R(sessions) * .7); };
const PACE = { new: .015, some: .0075, lots: .004 };
/** Is it realistic? Steady gains by experience, and faster when winning back strength someone already had. */
export function judge({ cur, target, weeks, level, best = 0 }) {
  if (!(cur > 0) || !(target > cur)) return null;
  const at = n => { let v = cur; for (let i = 0; i < n; i++) v *= 1 + (v < best * .97 ? Math.max(.015, PACE[level]) : PACE[level]); return v; };
  let need = 0; while (need < 156 && at(need) < target) need++; const likely = at(weeks);
  return { likely, need, verdict: likely >= target ? 'steady' : at(weeks * 1.7) >= target ? 'stretch' : 'far' };
}
const HEAVY = [[5, 5, .77], [5, 4, .81], [5, 3, .86], [3, 4, .68]], LIGHT = [[4, 8, .65], [4, 7, .68], [4, 6, .72], [3, 6, .58]];
export const planned = (g, w, weeks) => g.cur * (g.target / g.cur) ** ((w + 1) / weeks);
/** Sets, reps and share of max for one week of the goal lift. */
export const wave = (role, w, weeks) => WAVES[role] ? WAVES[role][Math.min(w, WAVES[role].length - 1)] : w === weeks - 1 ? role === 'light' ? null : [3, 3, .7] : (role === 'light' ? LIGHT : HEAVY)[w % 4];
/** The goal behind a lift: some plans have one, some have three. */
export const goalFor = (p, id) => p.goals?.[id] || p.goal;
/** Today's sets for the goal lift. The path is only as steep as the sessions already done allow. */
export function goalSets(x, it, p, w, sessions, mine) {
  const g = goalFor(p, it.ex), step = STEP[x.equip] || 2.5, floor = BAR[x.equip] || step, round = v => Math.max(floor, Math.round(v / step) * step), roleOf = d => p.days[d]?.items.find(i => i.ex === it.ex)?.role;
  let f = 1; for (const s of sessions.filter(s => mine.has(s.wid))) { const v = wave(roleOf(mine.days?.get(s.wid)) || it.role, mine.get(s.wid), p.weeks); if (!v || !s.sets.length) continue; const ask = round(planned(g, mine.get(s.wid), p.weeks) * f * v[2]), did = s.sets.filter(q => q.w >= s.top * .95), low = Math.min(...did.map(q => q.r));
    if (s.top < ask * .95) f *= Math.max(.8, s.top / ask); else if (low < v[1] - 1) f *= .97; else if (low >= v[1] + 3) f *= 1.015; }
  f = Math.min(1.08, Math.max(.6, f)); const max = planned(g, w, p.weeks) * f, v = wave(it.role, w, p.weeks), off = f < .97 ? ' Eased back a little, going by your last sessions.' : f > 1.01 ? ' Nudged up, as you have been beating it.' : '';
  if (!v) { const T = g.level === 'new' ? [[5, .65], [3, .8], [3, .92]] : [[5, .55], [3, .7], [1, .85], [1, .93], [1, 1]]; return { sets: T.map(([r, k], i) => ({ w: i === T.length - 1 && r === 1 && f >= .97 ? g.target : round(max * k), r })), why: 'Test day. Build up through each set and rest 3 to 5 minutes. Use safety bars or a spotter, and stop if the last one moved slowly.', test: true }; }
  return { sets: Array.from({ length: v[0] }, () => ({ w: round(max * v[2]), r: v[1] })), why: `About ${Math.round(v[2] * 100)}% of what you should manage once by now.${off}` };
}
export function makeGoal({ x, cur, target, weeks, level, kit = GYM }, ctx) {
  const F = FAMILY[familyOf(x)], b = build({ aim: 'strength', days: 3, level, mins: 60, weeks, kit, split: F[2] }, { ...ctx, exercises: ctx.exercises.filter(y => y.id !== x.id) });
  b.days.forEach((d, i) => { if (i !== 1) { const role = i ? 'light' : 'heavy', v = wave(role, 0, weeks); d.items = [{ ex: x.id, slot: slotOf(x), role, sets: v[0], lo: v[1], hi: v[1], rest: i ? 150 : 210 }, ...d.items.slice(0, 4)]; } });
  return { ...b, name: `${x.name} ${target} kg`, on7: WEEKDAYS[3], skip: [], goal: { ex: x.id, cur, target, level } };
}
/* Pull-ups and press-ups: from none to a first one, or from some to more. */
export const REPS = { pullup: { name: 'Pull-ups', one: 'pull-up', ex: 'pull up' }, pushup: { name: 'Press-ups', one: 'press-up', ex: 'push ups' } };
const LOWER = 'Step or jump to the top, then take 5 seconds to lower yourself.', ONCE = 'Rest well, then try one from a dead hang. Not there yet? Lower slowly instead.';
const HANDS = ['Hands on a kitchen worktop.', 'Hands on a kitchen worktop.', 'Hands on a sturdy table.', 'Hands on a sturdy table. An easier week.', 'Hands on a sturdy chair or bench.', 'Hands on a sturdy chair or bench.', 'Hands on a low step.', 'Hands on a low step. An easier week.'];
export function makeReps({ kind, cur, target, kit = [], level = 'new' }, ctx) {
  const R = REPS[kind], weeks = 8, has = id => ctx.exercises.some(x => x.id === id), item = (ex, wk, rest = 120) => ({ ex, slot: kind === 'pullup' ? 'pull' : 'press', sets: wk.find(Boolean)[0], lo: wk.find(Boolean)[1], hi: wk.find(Boolean)[1], rest, wk }), up = kind === 'pullup';
  const split = up ? [['Pull A', 'row core bi'], ['Legs and press', 'squat press hinge2 core2'], ['Pull B', 'row2 rear bi2 core']] : [['Press A', 'row tri core'], ['Legs and back', 'squat row2 hinge2 core2'], ['Press B', 'side rear core']];
  const b = build({ aim: 'fit', days: 3, level, mins: 45, weeks, kit, split }, { ...ctx, exercises: ctx.exercises.filter(x => !/pull.?up|chin.?up|push.?up/.test(x.id)) }), lead = [[], [], []];
  if (cur < 1 && up) {
    const help = kit.includes('machines') && has('assisted pull up') ? ['assisted pull up', 'Set the machine so the last rep is hard but clean. Take a little help away each week.'] : ['band assisted pull up', 'Use a band thick enough for clean reps. Move to a thinner one when they feel easy.'];
    lead[0].push(item('negative pull up', [[3, 3], [3, 4], [4, 4], [2, 3], [4, 5], [5, 4], [5, 5], [2, 2]].map(v => [...v, LOWER]))); lead[2].push(item(help[0], [[3, 6], [3, 7], [4, 6], [2, 6], [4, 6], [4, 5], [4, 4], null].map(v => v && [...v, help[1]])), item('pull up', [null, null, null, null, [2, 1], [3, 1], [3, 1], [5, 1]].map(v => v && [...v, ONCE]), 180));
  } else if (cur < 1) {
    const inc = [[3, 6], [3, 8], [4, 6], [2, 6], [4, 6], [4, 8], [4, 6], [2, 6]].map((v, i) => [...v, HANDS[i]]);
    lead[0].push(item('incline push ups', inc)); lead[2].push(item('incline push ups', inc.map((v, i) => i === 7 ? null : v)), item('push ups', [null, null, null, null, [3, 1], [3, 1], [4, 1], [5, 1]].map(v => v && [...v, 'Start at the top and lower for 4 seconds. From here on, try to push back up.']), 150));
  } else {
    const m = w => cur * (target / cur) ** ((w + 1) / weeks), n = v => Math.max(1, Math.round(v)), easy = w => w % 4 === 3, note = 'Stop each set with a rep or two to spare.';
    lead[0].push(item(R.ex, Array.from({ length: 8 }, (_, w) => easy(w) ? [3, n(m(w) * .45), 'An easier week.'] : [5, n(m(w) * .6), note]), 150)); lead[2].push(item(R.ex, Array.from({ length: 8 }, (_, w) => w === 7 ? [1, target, 'Test day. Warm up, rest 3 minutes, then do as many as you can.'] : easy(w) ? [3, n(m(w) * .5), 'An easier week.'] : [3, n(m(w) * .75), note]), 180));
  }
  b.days.forEach((d, i) => { d.items = [...lead[i], ...d.items.slice(0, 4)]; });
  return { ...b, name: cur < 1 ? `First ${R.one}` : `${target} ${R.name.toLowerCase()}`, on7: WEEKDAYS[3], skip: [], goal: { ex: R.ex, reps: 1, cur, target, level } };
}

/* ---------- running ---------- */
export const PACES = { W: ['Walk', 'A brisk walk', .3], E: ['Easy run', 'Slow enough to talk in sentences', .58], R: ['Run', 'As slowly as you like, as long as it is a run', .72], S: ['Steady', 'Comfortably hard. A few words at a time', .84], F: ['Fast', 'Quick but controlled', 1] };
/** "W5 (R1 W1.5)x8" becomes a list of parts, in seconds. */
export function parts(s) {
  const out = []; for (const [, group, n, one] of s.matchAll(/\(([^)]+)\)x(\d+)|([A-Z][\d.]+)/g)) for (let i = 0; i < (+n || 1); i++) for (const t of (group || one).split(' ')) { const s = Math.round(+t.slice(1) * 60), l = out.at(-1); if (l?.k === t[0]) l.s += s; else out.push({ k: t[0], s }); }
  return out;
}
const same = s => [s, s, s];
export const RUNS = [
  { id: 'to5k', name: 'Couch to 5K', who: 'Never run before, or not for years', about: 'Nine weeks of short runs with walking breaks that slowly disappear. By the end you run for half an hour without stopping.', at: 'Your first 5 km',
    weeks: [same('W5 (R1 W1.5)x8 W5'), same('W5 (R1.5 W2)x6 W5'), same('W5 (R2 W1.5 R3 W2.5)x2 W5'), same('W5 R3 W1.5 R5 W2.5 R3 W1.5 R5 W5'), ['W5 (R5 W3)x2 R5 W5', 'W5 R8 W4 R8 W5', 'W5 R15 W5'], ['W5 R6 W2 R8 W2 R6 W5', 'W5 R10 W2 R10 W5', 'W5 R20 W5'], ['W5 R20 W5', 'W5 R22 W5', 'W5 R25 W5'], ['W5 R25 W5', 'W5 R25 W5', 'W5 R28 W5'], ['W5 R28 W5', 'W5 R30 W5', 'W5 R35 W5']], last: 'Run until you reach 5 km, however long it takes. Finish early if you get there sooner.' },
  { id: 'to10k', name: '5K to 10K', who: 'You can run for 30 minutes', about: 'Eight weeks with one easy run, one with some effort in it, and one that gets a little longer each time.', at: 'Your first 10 km',
    weeks: [['E25', 'E10 (S4 E2)x3 E5', 'E35'], ['E25', 'E10 (S4 E2)x4 E5', 'E40'], ['E30', 'E10 S15 E5', 'E45'], ['E25', 'E25', 'E35'], ['E30', 'E10 (S6 E2)x3 E5', 'E50'], ['E30', 'E10 S20 E5', 'E55'], ['E35', 'E10 (S8 E2)x3 E5', 'E60'], ['E20', 'E10 S8 E5', 'E70']], last: 'Run until you reach 10 km. Start slower than you think you need to.' },
  { id: 'fast5k', name: 'A faster 5K', who: 'You already run 5 km and want a better time', about: 'Six weeks that mix easy running with short, quick repeats. The easy days really are easy, so the quick ones can be quick.', at: 'A 5 km time trial',
    weeks: [['E30', 'E10 (F1 W1.5)x8 E5', 'E35'], ['E30', 'E10 (F2 E2)x6 E5', 'E40'], ['E35', 'E10 S20 E5', 'E45'], ['E25', 'E10 (F1 W1.5)x6 E5', 'E35'], ['E30', 'E10 (F4 E2.5)x4 E5', 'E45'], ['E25', 'E10 (F1 W2)x5 E5', 'E10 S30 E5']], last: 'Warm up, then run 5 km as evenly as you can. Go through the first kilometre holding back.' },
];
export const runOf = p => RUNS.find(r => r.id === p.prog) || RIDES.find(r => r.id === p.prog) || SWIMS.find(r => r.id === p.prog);
/** What one session of a plan is called: a run or a ride. */
export const nounOf = p => runOf(p)?.sport || 'run';
export { RIDES, SWIMS };
/** The parts of one session, whichever sport it is. */
export const segsOf = (r, s) => typeof s === 'string' ? parts(s) : swimParts(s, r.pace);
export const runParts = (p, w, d) => segsOf(runOf(p), sessionOf(p, w, d));
export const sessionOf = (p, w, d) => runOf(p).weeks[(p.order || [])[w] ?? w][d];
export const total = l => l.reduce((a, x) => a + x.s, 0), moving = l => total(l.filter(x => x.k !== 'W'));
/** Days to run that stay clear of the lifting days where they can, and off each other. */
export function runDays(lifting = []) {
  let best = [0, 2, 5], bs = -1e9; for (let a = 0; a < 5; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 7; c++) { const d = [a, b, c], gaps = [b - a, c - b, a + 7 - c], s = -d.filter(x => lifting.includes(x)).length * 3 - gaps.filter(g => g < 2).length * 4 + (c > 4 ? .5 : 0) - Math.max(...gaps) * .1; if (s > bs) { bs = s; best = d; } } return best;
}
export const makeRun = (r, on7) => ({ kind: 'run', prog: r.id, name: r.name, weeks: r.weeks.length, order: r.weeks.map((_, i) => i), ...(r.sport && { sport: r.sport }), days: [1, 2, 3].map(n => ({ name: `${{ ride: 'Ride', swim: 'Swim' }[r.sport] || 'Run'} ${n}`, items: [] })), on7, skip: [] });
/** Go round a week again: the one just finished, or the one under way. */
export function repeatWeek(p, next) { const w = next.d === 0 && next.w > 0 ? next.w - 1 : next.w, order = [...p.order]; order.splice(w + 1, 0, order[w]); return { ...p, order, weeks: order.length, skip: (p.skip || []).map(k => { const [a, d] = k.split('-').map(Number); return a > w ? `${a + 1}-${d}` : k; }) }; }
/** Where a run is after so many seconds: which part, and what is left of it. */
export function where(l, t) { let a = 0; for (let i = 0; i < l.length; i++) { if (t < a + l[i].s) return { i, left: a + l[i].s - t, start: a, end: a + l[i].s }; a += l[i].s; } return { i: l.length, left: 0, start: a, end: a }; }
export const span = s => s % 60 === 30 && s > 60 ? `${Math.floor(s / 60)}½ minutes` : s % 60 ? s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} ${s === 60 ? 'minute' : 'minutes'}`;
export const spoken = s => { const m = Math.floor(s / 60), r = s % 60, a = m ? `${m} ${m === 1 ? 'minute' : 'minutes'}` : ''; return !r ? a : !m ? `${r} seconds` : r === 30 ? `${m} and a half minutes` : `${a} ${r} seconds`; };
/** The same run in words: ["5 min walk", "8 times: 1 min run, then 1 min 30 s walk"]. */
export function phrase(s, name = k => PACES[k][0]) {
  const word = t => `${span(Math.round(+t.slice(1) * 60)).replace(/ minutes?$/, ' min')} ${name(t[0]).toLowerCase()}`; return [...s.matchAll(/\(([^)]+)\)x(\d+)|([A-Z][\d.]+)/g)].map(([, g, n, one]) => g ? `${n} times: ${g.split(' ').map(word).join(', then ')}` : word(one));
}
const RIDING = { E: 'Easy ride', S: 'Steady ride', F: 'Hard ride', W: 'Spin' };
export const inWords = (p, w, d, pool) => { const s = sessionOf(p, w, d), r = runOf(p); return typeof s !== 'string' ? [`${swimMetres(s, pool).toLocaleString('en-GB')} m in all`, ...swimWords(s, pool)] : r.sport === 'ride' ? phrase(s, k => RIDING[k]) : phrase(s); };
