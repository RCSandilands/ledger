// Longer programmes that change as they go: each phase has its own exercises, sets and reps.
import { build, estimate, KIT, WEEKDAYS } from './plan.js';
import { daysBetween } from './dates.js';
import { circuit, halfOf, ladder, canLadder, layer } from './blocks.js';
const GYM = ['barbell', 'dumbbell', 'bench', 'machines', 'bar', 'cardio'], HOME = ['dumbbell'];
// sets, low reps, high reps, seconds of rest, for main lifts, assistance and small muscles
const D = (a, b, c) => ({ 1: a, 2: b, 3: c });
const BASE = { name: 'Base', note: 'Higher reps while you learn each lift and get used to the work.', dose: D([3, 10, 12, 105], [3, 10, 12, 75], [2, 12, 15, 60]) };
const BUILD = { ladder: true, name: 'Build', note: 'More sets in the range that grows muscle best.', dose: D([4, 8, 10, 120], [3, 8, 12, 90], [3, 10, 15, 60]) };
const STRONG = { name: 'Strength', note: 'Heavier weights, fewer reps and longer rests on the main lifts.', dose: D([4, 4, 6, 180], [3, 6, 8, 120], [3, 8, 12, 75]) };
const SHORT = [
  { name: 'Settle in', note: 'Find your weights and get into the habit.', dose: D([3, 10, 12, 60], [3, 10, 12, 45], [2, 12, 15, 45]) },
  { name: 'Build up', note: 'The same time in the gym, a little more in each session.', dose: D([3, 8, 10, 75], [3, 8, 12, 60], [3, 10, 15, 40]) },
  { name: 'Finish strong', note: 'Your heaviest weights, then an easy last week so you arrive rested.', dose: D([3, 6, 8, 90], [3, 8, 10, 60], [3, 10, 12, 45]) },
];
const FIT = [
  { ladder: true, rounds: 3, name: 'Groundwork', note: 'Learn the lifts and find a circuit pace you can hold for every round.', dose: D([4, 8, 10, 105], [3, 10, 12, 75], [3, 12, 15, 60]) },
  { rounds: 4, name: 'Push', note: 'Heavier main lifts, and one more round in the circuits.', dose: D([4, 5, 7, 135], [3, 8, 10, 75], [3, 10, 12, 60]) },
  { ladder: true, rounds: 4, name: 'Sharpen', note: 'Your best lifts and quickest rounds, with an easy last week.', dose: D([4, 6, 8, 120], [3, 8, 10, 75], [3, 10, 12, 60]) },
];
export const PHASED = [
  { id: 'p-strong', name: 'Twelve weeks to stronger', tag: 'phase', level: 'some', aim: 'strength', goals: ['strength', 'muscle'], weeks: 12, mins: 60, homeMins: 45, who: 'Squats, hinges, presses and pulls, built up in three phases', about: 'Four weeks each of base, build and strength work. The big lifts stay throughout so you can watch them climb. The smaller ones change with each phase to keep things fresh.', phases: [BASE, BUILD, STRONG],
    splits: { 3: [['Squat and press', 'squat press row lunge side core'], ['Hinge and pull', 'hinge pull ohp hams bi core2'], ['Whole body', 'squat2 press2 row2 thrust tri core']], 4: [['Lower, squat', 'squat hinge2 lunge calves core'], ['Upper, press', 'press row ohp side tri'], ['Lower, hinge', 'hinge squat2 thrust hams core2'], ['Upper, pull', 'pull press2 row2 rear bi']], 5: [['Lower, squat', 'squat lunge hinge2 calves core'], ['Push', 'press ohp press2 side tri'], ['Pull', 'pull row rear bi core2'], ['Lower, hinge', 'hinge thrust squat2 hams'], ['Whole body, lighter', 'squat2 press2 row2 side bi2']] } },
  { id: 'p-hybrid', name: 'Strong and fit', tag: 'phase', level: 'some', aim: 'fit', goals: ['fit', 'lean', 'strength'], weeks: 12, mins: 60, homeMins: 45, pairs: true, circ: true, num: true, who: 'A main lift, supersets, then a circuit on the machines', about: 'Every session runs the same way: warm up, one big lift while you are fresh, supersets, then a circuit that mixes the machines with simple moves. Good if you want to be strong and still run up the stairs.', phases: FIT,
    splits: { 3: [['Lower body', 'squat lunge hinge2 thrust core'], ['Upper body', 'press row2 ohp pull2 core2'], ['Whole body', 'hinge press2 row2 lunge side']], 4: [['Lower body', 'squat lunge hinge2 calves core'], ['Upper body', 'press row2 ohp pull2 tri'], ['Hips and hamstrings', 'hinge thrust lunge hams core2'], ['Shoulders and back', 'ohp pull press2 row2 bi']], 5: [['Lower body', 'squat lunge hinge2 calves core'], ['Upper body', 'press row2 ohp pull2 tri'], ['Hips and hamstrings', 'hinge thrust lunge hams core2'], ['Shoulders and back', 'ohp pull press2 row2 bi'], ['Whole body', 'squat2 press2 row2 thrust core']] } },
  { id: 'p-whole', name: 'Whole body in 45', tag: 'phase', level: 'some', aim: 'lean', goals: ['lean', 'fit', 'short'], weeks: 12, mins: 45, homeMins: 45, pairs: true, circ: true, num: true, who: 'Everything, every session, with a short circuit to finish', about: 'For busy weeks. Each session trains your whole body, so missing one costs you little. One lift, one or two supersets and a circuit, all inside 45 minutes.', phases: FIT,
    splits: { 3: [['Squat day', 'squat press row2 core'], ['Hinge day', 'hinge ohp pull core2'], ['Lunge day', 'lunge press2 row2 thrust']], 4: [['Squat day', 'squat press row2 core'], ['Hinge day', 'hinge ohp pull core2'], ['Lunge day', 'lunge press2 row2 thrust'], ['Press day', 'press squat2 pull2 hams']], 5: [['Squat day', 'squat press row2 core'], ['Hinge day', 'hinge ohp pull core2'], ['Lunge day', 'lunge press2 row2 thrust'], ['Press day', 'press squat2 pull2 hams'], ['Pull day', 'row press2 thrust lunge']] } },
  { id: 'p-sweat', name: 'Lift and sweat', tag: 'phase', level: 'some', aim: 'lean', goals: ['lean', 'fit'], weeks: 12, mins: 45, homeMins: 45, pairs: true, then: ['f-heart', 'f-core', 'f-heart', 'f-core', 'f-heart'], who: 'Supersets, then a short finisher if you fancy it', about: 'One big lift to start, then exercises done in pairs so there is little standing about. Every session has an optional finisher of about seven minutes.', phases: [{ ...BASE, name: 'Learn' }, { ...BUILD, name: 'Push on' }, { ...STRONG, name: 'Peak', dose: D([4, 5, 7, 150], [3, 8, 10, 75], [3, 10, 12, 45]) }],
    splits: { 3: [['Legs and shoulders', 'squat hinge2 side lunge core'], ['Chest and back', 'press row press2 pull2 bi'], ['Hips and arms', 'hinge thrust ohp bi2 tri']], 4: [['Legs', 'squat hinge2 calves lunge core'], ['Push and pull', 'press row side tri bi'], ['Glutes and hamstrings', 'hinge thrust lunge hams core2'], ['Shoulders and back', 'ohp pull press2 rear bi2']], 5: [['Legs', 'squat hinge2 calves lunge core'], ['Push', 'press press2 side tri core2'], ['Glutes and hamstrings', 'hinge thrust lunge hams'], ['Pull', 'pull row rear bi core'], ['Whole body', 'squat2 ohp row2 thrust tri2']] } },
  { id: 'p-lower', name: 'Glutes and legs, twelve weeks', tag: 'phase', level: 'some', aim: 'muscle', goals: ['muscle', 'glutes'], weeks: 12, mins: 60, homeMins: 45, pairs: true, focus: ['glutes'], then: ['f-glute', '', 'f-glute', 'f-core', 'f-glute'], who: 'Lower body first, with upper body to match', about: 'Hip thrusts, hinges and split squats that get heavier in three phases, with a glute finisher on leg days when you want one.', phases: [BASE, BUILD, STRONG],
    splits: { 3: [['Glutes', 'thrust hinge lunge hams core'], ['Upper body', 'press row2 ohp pull2 tri'], ['Legs', 'squat hinge2 thrust quads calves']], 4: [['Glutes', 'thrust hinge lunge hams'], ['Upper body', 'press row side bi tri'], ['Legs', 'squat lunge thrust calves'], ['Shoulders and back', 'ohp pull rear row2 core']], 5: [['Glutes, heavy', 'thrust hinge lunge hams'], ['Upper body', 'press row side tri'], ['Quads', 'squat lunge quads calves'], ['Shoulders and back', 'ohp pull rear bi core'], ['Glutes, lighter', 'hinge2 thrust hams core2']] } },
  { id: 'p-day', name: 'Countdown to a big day', tag: 'phase', level: 'some', aim: 'lean', goals: ['lean', 'fit', 'short'], weeks: 12, mins: 30, homeMins: 30, pairs: true, dated: true, then: ['f-core', 'f-heart', 'f-glute', 'f-core', 'f-heart'], who: 'Short sessions that count back from your date', about: 'A wedding, a holiday, a birthday. Give it the date and it spreads three phases over the weeks you have, with an easy last week. Half-hour sessions, with an optional finisher.', phases: SHORT,
    splits: { 3: [['Lower body', 'squat hinge2 lunge core'], ['Upper body', 'press row ohp bi'], ['Whole body', 'thrust press2 row2 core2']], 4: [['Lower body', 'squat hinge2 lunge core'], ['Upper body', 'press row side tri'], ['Glutes and core', 'thrust lunge hams core2'], ['Shoulders and back', 'ohp pull rear bi']], 5: [['Legs', 'squat hinge2 lunge core'], ['Push', 'press ohp side tri'], ['Glutes', 'thrust hinge lunge hams'], ['Pull', 'pull row rear bi'], ['Whole body', 'squat2 press2 row2 core2']] } },
];
/** Shares the weeks between the phases, spare weeks going to the middle first. */
export function spread(weeks, n) { const each = Math.floor(weeks / n), out = Array(n).fill(each); [1, 2, 0].slice(0, weeks - each * n).forEach(i => out[i]++); let at = 0; return out.map(k => ({ from: at, to: (at += k) - 1 })); }
export const weeksTo = (now, date) => Math.max(4, Math.min(24, Math.floor(daysBetween(now, date) / 7)));
const MAIN = /^(squat|hinge|press|ohp|row|pull|thrust)$/;
export function makePhased(r, { days = 4, home = false, weeks = r.weeks, date = null, on7 = WEEKDAYS[days] } = {}, ctx) {
  const kit = home ? HOME : GYM, mins = home ? r.homeMins : r.mins, spans = spread(weeks, r.phases.length), used = new Set(), out = r.splits[days].map(([name]) => ({ name, items: [] }));
  const built = r.phases.map((ph, i) => {
    const o = { aim: r.aim, days, level: r.level, mins: r.circ ? mins > 45 ? 45 : 30 : mins, weeks, kit, focus: r.focus || [], cardio: false, split: r.splits[days], dose: ph.dose }, fresh = build({ ...o, never: [...used] }, ctx), full = build(o, ctx);
    // A home kit can run out of new exercises. Fall back on earlier ones rather than leave a gap.
    const b = { days: fresh.days.map((d, k) => d.items.length >= Math.min(4, full.days[k].items.length) ? d : full.days[k]) };
    b.days.forEach(d => d.items.forEach(it => { if (!MAIN.test(it.slot)) used.add(it.ex); })); return b.days;
  });
  // Circuits come last, with different moves in each phase.
  const laps = r.circ && out.map((_, k) => built.map((b, i) => circuit(halfOf(b[k].items, id => ctx.exercises.find(x => x.id === id)), { rounds: r.phases[i].rounds, n: k + i, taken: b[k].items.map(x => x.ex), kit }, ctx)));
  // Too long for the time: take rounds off, never below two.
  if (laps) laps.forEach((l, k) => l.forEach((c, i) => { while (c.length && c[0].sets > 2 && estimate({ items: [...built[i][k].items.map((x, j) => ({ ...x, pair: r.pairs && j % 2 === 1 && !!built[i][k].items[j + 1] })), ...c] }) > mins) c.forEach(x => x.sets--); }));
  out.forEach((d, k) => {
    const long = Math.max(...built.map(b => b[k].items.length));
    for (let j = 0; j < long; j++) built.forEach((b, i) => {
      const it = b[k].items[j]; if (!it) return; const { ex, slot, sets, lo, hi, rest } = it, next = b[k].items[j + 1], pair = r.pairs && j % 2 === 1 && !!next, up = !j && r.phases[i].ladder && r.level !== 'new' && canLadder(ctx.exercises.find(x => x.id === ex)) ? ladder({ sets }) : null, q = { ...spans[i], sets, lo, hi, rest, ...up, ...(pair && { pair }) };
      if (r.pairs && j) { const mate = pair ? next : j % 2 === 0 ? b[k].items[j - 1] : null; if (mate) q.sets = Math.max(sets, mate.sets); }
      const same = d.items.find(x => x.ex === ex && x.at === j); if (same) same.ph.push(q); else d.items.push({ ex, slot, at: j, sets, lo, hi, rest, ph: [q], end: weeks - 1 });
    });
    d.items.forEach(x => delete x.at); if (laps) d.items.push(...layer(laps[k], spans, weeks - 1)); if (r.then?.some(Boolean)) d.then = Array(1).fill(r.then[k]);
  });
  return { name: r.name, prog: r.id, on7, skip: [], ...(r.num && { num: true }), days: out, weeks, aim: r.aim, level: r.level, kit, mins, focus: r.focus || [], phases: r.phases.map((ph, i) => ({ name: ph.name, note: ph.note, ...spans[i] })), ...(date && { date }) };
}
export const kitText = home => KIT.filter(k => (home ? HOME : GYM).includes(k[0])).map(k => k[1].toLowerCase()).join(', ');
