import test from 'node:test'; import assert from 'node:assert/strict';
import { PHASED, makePhased, spread, weeksTo } from '../js/lib/phased.js';
import { CLASSES, CLASSPLANS, DO, timeline, secs, spent, entriesOf, classById, classOn, makeClassPlan, minutesOf } from '../js/lib/classes.js';
import { CHALLENGES, DAILY, TYPES, standing, typesOf, starts } from '../js/lib/challenges.js';
import { find, WANT, PLACE } from '../js/lib/finder.js';
import { library } from '../js/lib/muscles.js'; import { MOVES, moveFor } from '../js/lib/moves.js';
import { estimate, inWeek, itemAt, canDo, prescribe, phaseOf, progress } from '../js/lib/plan.js';
const lib = library(), M = new Map(lib.map(x => [x.id, x])), ctx = { exercises: lib, index: new Map(), now: '2026-12-25' };
const at = (d, w) => d.items.filter(i => inWeek(i, w)).map(i => itemAt(i, w));
test('phased programmes fill every session, in the gym and at home, for any number of days and weeks', () => {
  for (const r of PHASED) for (const days of [3, 4, 5]) for (const home of [false, true]) for (const weeks of r.dated ? [4, 7, 12, 24] : [12]) {
    const p = makePhased(r, { days, home, weeks }, ctx), id = `${r.id} ${days} ${home ? 'home' : 'gym'} ${weeks}`; assert.equal(p.days.length, days, id); assert.equal(p.phases[0].from, 0); assert.equal(p.phases.at(-1).to, weeks - 1);
    for (const d of p.days) { if (d.then?.[0]) assert.ok(classById(d.then[0]), id); for (let w = 0; w < weeks; w++) { const l = at(d, w); assert.ok(l.length >= 3, `${id} ${d.name} week ${w} has ${l.length}`); assert.equal(new Set(l.map(i => i.ex)).size, l.length, `${id} ${d.name} repeats`); assert.ok(estimate({ items: l }) <= p.mins + 5, `${id} ${d.name} ${estimate({ items: l })}`); assert.ok(!l.at(-1).pair, `${id} last one paired`); for (const i of l) assert.ok(canDo(M.get(i.ex), p.kit), `${id} ${i.ex}`); } }
  }
});
test('phases change the work and keep the main lifts', () => {
  const p = makePhased(PHASED[0], { days: 4 }, ctx), d = p.days[0], a = at(d, 0), b = at(d, 5), c = at(d, 9); assert.equal(a[0].ex, c[0].ex); assert.ok(a[0].lo > c[0].lo); assert.notDeepEqual(a.map(i => i.ex), b.map(i => i.ex)); assert.equal(phaseOf(p, 5).name, 'Build'); assert.deepEqual(spread(7, 3), [{ from: 0, to: 1 }, { from: 2, to: 4 }, { from: 5, to: 6 }]); assert.equal(weeksTo('2026-12-25', '2027-06-12'), 24); assert.equal(weeksTo('2026-12-25', '2027-01-02'), 4);
});
test('a new phase sets its weight afresh instead of creeping up from high reps', () => {
  const p = makePhased(PHASED[0], { days: 4 }, ctx), it = p.days[0].items[0], x = M.get(it.ex), s = (wid, date, w, r) => ({ wid, date, top: w, e1rm: w * (1 + r / 30), sets: Array.from({ length: 3 }, () => ({ w, r })) });
  const hist = [s('a', '2027-01-20', 80, 12)], mine = new Map([['a', 2]]); const next = prescribe(x, it, p, 8, hist, mine, '2027-01-27'); assert.ok(next.sets[0].w > 85, String(next.sets[0].w)); assert.ok(next.sets[0].r <= 6);
  const same = prescribe(x, it, p, 2, hist, mine, '2027-01-27'); assert.equal(same.sets[0].w, 85);
});
test('class time does not lower the reps a plan asks for', () => { const x = M.get('push ups'), it = { ex: x.id, slot: 'press', sets: 3, lo: 8, hi: 15, rest: 60 }, h = [{ wid: 'a', date: '2026-12-01', top: 0, e1rm: 0, sets: [{ w: 0, r: 14 }] }, { wid: 'b', date: '2026-12-20', top: 0, e1rm: 0, sets: [{ w: 0, r: 0, t: 40 }] }]; assert.equal(prescribe(x, it, { weeks: 8 }, 0, h, new Map(), '2026-12-25').sets[0].r, 14); });
test('classes: known moves, sensible lengths, sides in pairs', () => {
  for (const [k, v] of Object.entries(DO)) { assert.ok(M.has(v[0]), k); assert.ok(MOVES[moveFor(M.get(v[0]))], k); }
  assert.equal(new Set(CLASSES.map(c => c.id)).size, CLASSES.length);
  for (const c of CLASSES) { const l = timeline(c), m = minutesOf(c); assert.ok(m >= 4 && m <= 30, `${c.id} ${m}`); assert.equal(l[0].k, 'G'); assert.equal(l.at(-1).k, 'W'); assert.equal(l.filter(x => x.side === 'Left side').length, l.filter(x => x.side === 'Right side').length); assert.ok(secs(timeline(c, { rest: 10 })) > secs(l)); }
  for (const p of CLASSPLANS) { assert.equal(p.grid.length, p.weeks); for (const w of p.grid) { assert.equal(w.length, p.days); w.forEach(id => assert.ok(classById(id), id)); } const q = { id: 'q', ...makeClassPlan(p, [0]) }; assert.equal(progress(q, []).total, p.days * p.weeks); assert.equal(classOn(q.days[0], 0).id, p.grid[0][0]); assert.equal(classOn(q.days[1], 99).id, p.grid.at(-1)[1]); }
});
test('only time really spent is logged', () => { const l = timeline(classById('f-heart')), all = entriesOf(spent(l, l.length - 1, 99), () => 'i'), sum = r => r.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.t, 0), 0); assert.equal(sum(all), 270); assert.equal(sum(entriesOf(spent(l, 1, 20), () => 'i')), 20); assert.equal(sum(entriesOf(spent(l, 3, 10, { 1: 25 }), () => 'i')), 15); assert.equal(entriesOf(spent(l, 0, 3), () => 'i').length, 0); });
test('challenges count sessions by kind and fill habits in from the log', () => {
  for (const c of CHALLENGES) { assert.ok(M.has(c.x), c.x); c.daily.forEach(h => assert.ok(DAILY[h], h)); Object.keys(c.week).forEach(k => assert.ok(TYPES[k], k)); }
  const w = (date, o) => ({ id: date, date, entries: [{ ex: 'barbell squat', sets: [{ w: 60, r: 5 }] }], ...o }), S = { profile: { water: 2000, steps: 8000 }, days: { '2027-01-05': { water: 2100 } }, diary: {}, workouts: [w('2027-01-04'), w('2027-01-05', { entries: [{ ex: 'running (outdoor)', sets: [{ t: 900 }] }] }), w('2027-01-06', { cls: 'loose10' }), w('2027-01-07'), w('2026-12-30')] };
  const run = { id: 'hybrid', start: '2027-01-04', ticks: { '2027-01-05': { mood: true }, '2027-01-06': { steps: true } } }, s = standing(S, run, M, '2027-01-12'); assert.equal(s.sessions, 4); assert.ok(s.weeks[0].full); assert.ok(!s.weeks[1].full); assert.equal(s.at, 1); assert.equal(s.cells[1].hit, 2); assert.equal(s.habits, 3); assert.equal(s.cells.length, 42); assert.ok(!s.over); assert.ok(standing(S, run, M, '2027-03-01').over);
  assert.deepEqual(typesOf({ cls: 'loose10', entries: [] }, M), ['any', 'class', 'move']); assert.equal(starts('2026-12-28').length, 1); assert.equal(starts('2026-12-25')[1], '2026-12-28');
});
test('the finder always has an answer that fits the place and goal', () => {
  for (const [want] of WANT) for (const [place] of PLACE) for (const days of [2, 3, 4, 5, 6]) for (const mins of [20, 30, 45, 60]) for (const level of ['new', 'some', 'lots']) for (const figure of ['male', 'female']) { const l = find({ want, place, days, mins, level, figure }); assert.ok(l.length >= 1, `${want} ${place}`); for (const { p, why } of l) { assert.ok(p.place.includes(place)); assert.ok(why.length >= 2); } }
  assert.equal(find({ want: 'strength', place: 'gym', days: 4, mins: 60, level: 'some', figure: 'male' })[0].p.id, 'p-strong'); assert.ok(find({ want: 'low', place: 'none', days: 5, mins: 20, level: 'new', figure: 'female' })[0].p.id.startsWith('c-')); assert.equal(find({ want: 'run', place: 'none', days: 3, mins: 45, level: 'new', figure: 'male' })[0].p.id, 'to5k');
});
