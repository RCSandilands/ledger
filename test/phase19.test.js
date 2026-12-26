import test from 'node:test'; import assert from 'node:assert/strict';
import { library } from '../js/lib/muscles.js';
import * as P from '../js/lib/plan.js'; import * as B from '../js/lib/blocks.js';
import { PHASED, makePhased } from '../js/lib/phased.js'; import { makeEvent, sess } from '../js/lib/events.js';
import { planWeek } from '../js/lib/week.js'; import { COVERS, coverAt } from '../js/lib/covers.js'; import { MOVES } from '../js/lib/moves.js';
import { shorten } from '../js/lib/life.js';
const lib = library(), M = new Map(lib.map(x => [x.id, x])), get = id => M.get(id), now = '2026-12-28', ctx = { exercises: lib, index: new Map(), now }, KIT = P.KIT.map(k => k[0]);
const at = (d, w) => d.items.filter(i => P.inWeek(i, w)).map(i => P.itemAt(i, w));
const sound = (l, tag) => { assert.ok(!l.at(-1).pair, tag + ' ends tied to nothing'); for (const b of B.blocksOf(l)) { if (b.l.length > 1) assert.equal(new Set(b.l.map(i => i.sets)).size, 1, `${tag} ${b.kind} has uneven sets: ${b.l.map(i => i.ex + i.sets)}`); assert.equal(new Set(l.map(i => i.ex)).size, l.length, tag + ' repeats an exercise'); } for (const i of l) assert.ok(get(i.ex), i.ex); };
test('blocks are read from pairs, and lone exercises share one heading', () => {
  const l = [{ ex: 'a', slot: 'squat' }, { ex: 'b', pair: true }, { ex: 'c' }, { ex: 'd' }, { ex: 'e' }, { ex: 'f', pair: true }, { ex: 'g', pair: true }, { ex: 'h' }];
  assert.deepEqual(B.blocksOf(l).map(b => b.kind), ['main', 'super', 'single', 'single', 'circuit']); assert.deepEqual(B.bandsOf(l).map(b => b.kind), ['main', 'super', 'single', 'circuit']); assert.equal(B.bandsOf(l)[2].l.length, 2);
  assert.equal(B.sayBlock(B.bandsOf(l)[3], 3)[0], 'Circuit, 3 rounds'); assert.equal(B.sayBlock({ kind: 'single', l: [{ mins: 20 }] })[0], 'Cardio');
});
test('every built plan lays out into sound blocks that fit the time and the kit', () => {
  for (const aim of ['muscle', 'strength', 'lean', 'fit']) for (const level of ['new', 'some', 'lots']) for (const mins of [30, 45, 60, 75]) for (const kit of [KIT, ['dumbbell'], []]) for (const days of [2, 3, 5]) {
    const p = P.build({ aim, level, days, mins, weeks: 8, kit, easyOn: ['knees'], lay: B.arrange }, ctx);
    for (const d of p.days) { const tag = `${aim} ${level} ${mins} ${kit.length} ${d.name}`; if (d.items.length < 2) continue; sound(d.items, tag); assert.ok(P.estimate(d) <= mins + 15, `${tag} ${P.estimate(d)}`); for (const i of d.items.filter(i => i.fin)) assert.ok(P.canDo(get(i.ex), kit), tag + i.ex); }
  }
});
test('programmes and Hyrox days stay sound in every week', () => {
  for (const r of PHASED) for (const days of [3, 4, 5]) for (const home of [false, true]) { const p = makePhased(r, { days, home }, ctx); for (let w = 0; w < p.weeks; w++) p.days.forEach((d, n) => sound(at(d, w), `${r.id} ${days} ${home} w${w} ${n}`)); }
  for (const level of ['new', 'some', 'lots']) for (const gear of [[], ['row'], ['ski', 'sled', 'row', 'bag', 'ball']]) for (const easyOn of [[], ['knees'], ['shoulders']]) { const p = makeEvent({ id: 'hyrox', start: now, date: '2027-03-21', on7: [0, 1, 3, 4, 5, 6], level, kit: KIT, easyOn, goal: 5700, div: 'men', gear }, ctx); for (const k of ['liftA', 'liftB']) { const d = p.keys.indexOf(k); for (let w = 0; w < p.weeks; w++) { const l = at(p.days[d], w), s = sess(p, w, d), tag = `hyrox ${level} ${gear} ${easyOn} ${k} ${w}`; sound(l, tag); assert.ok(s.mins <= 75 && s.mins >= 20, tag + s.mins); assert.match(s.name, /body \d+$/); } } }
});
test('sets that climb go up when every rep is done, and hold when not', () => {
  const it = { ex: 'barbell squat', slot: 'squat', sets: 4, reps: [10, 8, 8, 6], lo: 6, hi: 10 }, p = { weeks: 8, level: 'some' }, h = r => [{ wid: 'a', date: '2026-12-20', top: 70, e1rm: 84, sets: [[60, 10], [65, 8], [65, 8], [70, r]].map(([w, r]) => ({ w, r })) }], run = (r, w = 1) => P.prescribe(get('barbell squat'), it, p, w, h(r), new Map([['a', 0]]), now).sets;
  assert.ok(run(6).at(-1).w > 70); assert.equal(run(4).at(-1).w, 70); assert.ok(run(6).every((s, i, l) => !i || s.w >= l[i - 1].w)); assert.deepEqual(run(6).map(s => s.r), [10, 8, 8, 6]); assert.equal(run(6, 3).length, 3);
});
test('a warm-up is short, easy and never something from the session itself', () => { for (const kit of [KIT, []]) for (const ex of ['barbell squat', 'flat barbell bench press']) { const l = B.warmFor([{ ex }, { ex: 'push ups' }], { kit }, ctx); assert.ok(l.length >= 3); assert.ok(B.warmMins(l) <= 8); assert.ok(l.every(i => i.ex !== 'push ups' && get(i.ex))); } assert.deepEqual(B.warmFor([{ ex: 'running (outdoor)' }], { kit: KIT }, ctx), []); });
test('a short day drops the circuit first and leaves nothing half tied', () => { const p = P.build({ aim: 'fit', level: 'some', days: 3, mins: 60, weeks: 8, kit: KIT, lay: B.arrange }, ctx); for (const d of p.days) { const r = shorten(d.items, 30); sound(r.items || r, 'short'); } });
test('arranging leaves programmes with their own rules alone', () => { const l = [{ ex: 'barbell squat', role: 'main' }, { ex: 'leg press' }]; assert.equal(B.arrange(l, { kit: KIT }, ctx), l); });
test('a week shows each session once, with rest days, and never runs into the next week', () => {
  const p = { id: 'p', on: true, start: now, weeks: 4, on7: [0, 2, 4], days: [1, 2, 3].map(n => ({ name: 'D' + n, items: [] })) };
  const a = planWeek(p, [], now, 0), b = planWeek(p, [], now, 1); assert.deepEqual(a.days.map(d => d.l.length), [1, 0, 1, 0, 1, 0, 0]); assert.ok(a.days.at(-1).date < b.days[0].date); assert.equal(planWeek({ ...p, on: false }, [], now, 0).loose.length, 3);
  const c = planWeek({ ...p, skip: ['0-1'] }, [], now, 0); assert.equal(c.loose.length, 1);
});
test('every big picture is a real move, and common lifts have one', () => { assert.ok(COVERS.every(k => MOVES[k])); for (const id of ['barbell squat', 'deadlift', 'flat barbell bench press', 'overhead press', 'pull up', 'running (outdoor)', 'swimming', 'sled push', 'goblet dumbbell squat', 'push ups']) assert.ok(coverAt(get(id)) >= 0, id); assert.ok(coverAt(get('cable crunch')) < 0); });
test('after a long break the weight is never more than last time', () => {
  const h = [['2026-01-10', 250], ['2026-05-17', 150]].map(([date, w], i) => ({ wid: 'o' + i, date, top: w, e1rm: w * 4 / 3, sets: [{ w, r: 10 }] })), p = { weeks: 8, level: 'some' };
  for (const it of [{ ex: 'leg press', sets: 3, lo: 8, hi: 12 }, { ex: 'leg press', sets: 4, reps: [10, 8, 8, 6], lo: 6, hi: 10 }]) { const r = P.prescribe(get('leg press'), it, p, 0, h, new Map(), now); assert.ok(r.sets.every(s => s.w <= 150 && s.w > 60), JSON.stringify(r.sets)); }
});
