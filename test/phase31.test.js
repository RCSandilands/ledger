// Version 3.1: runs set by distance instead of time.
import test from 'node:test'; import assert from 'node:assert/strict';
import { farParts, farWords, metresOf, placeIn, onward, moved, freshFar, toCome, timeOf, guess5, farText } from '../js/lib/far.js';
import { EVENTS, makeEvent, sess, agenda, pacesFrom, daysFor, weekLoad } from '../js/lib/events.js'; import { rejoin, invite, newPair } from '../js/lib/pair.js'; import { parts, total } from '../js/lib/programmes.js';
import { library } from '../js/lib/muscles.js'; import { buildIndex } from '../js/lib/stats.js';
const exercises = library(), ctx = { exercises, index: buildIndex([]), now: '2026-12-28' }, P = pacesFrom(1500);
const plan = (id, o = {}) => ({ id: 'p', ...makeEvent({ id, start: '2026-12-28', date: '2027-03-21', on7: daysFor(6), level: 'some', kit: ['barbell', 'dumbbell', 'cable', 'machine', 'bar', 'bench', 'cardio'], easyOn: [], gear: ['ski', 'sled', 'row', 'bag', 'ball'], div: 'men', goal: 5700, ...o }, ctx) });
const runs = p => agenda(p).filter(a => a.d < p.keys.length).map(a => sess(p, a.w, a.d)).filter(s => s.kind === 'run' && s.run); // a test or a practice is a set distance either way
test('minutes become distances people run, and walks stay in minutes', () => {
  const l = farParts('E10 (S5 W1)x4 E5', P); assert.deepEqual(l.map(x => x.k + (x.m || x.s + 's')), ['E1500', 'S1000', 'W60s', 'S1000', 'W60s', 'S1000', 'W60s', 'S1000', 'W60s', 'E1000']); assert.deepEqual(farWords('E10 (S5 W1)x4 E5', P), ['1.5 km easy run', '4 times: 1 km steady, then 1 min walk', '1 km easy run']); assert.equal(metresOf(l), 6500);
});
test('a Hyrox plan by distance keeps the size of every session', () => {
  for (const id of ['hyrox', 'e10k', 'half', 'marathon', 'ocr', 'tri']) for (const t5 of [1100, 1680, 2600]) {
    const a = plan(id), b = plan(id, { by: 'km', t5 }), A = runs(a), B = runs(b); assert.ok(A.length > 5, id); assert.equal(A.length, B.length);
    B.forEach((s, i) => { if (s.name === 'Hill repeats') return assert.ok(!s.km); assert.ok(s.km > 0 && s.segs.some(x => x.m), id + s.name); assert.ok(!A[i].km); assert.ok(Math.abs(s.mins - A[i].mins) <= Math.max(7, A[i].mins * .3), `${id} ${t5} ${s.run} ${s.mins} for ${A[i].mins}`); for (const x of s.segs) if (x.k !== 'W') assert.ok(x.m >= 100 && x.m % 100 === 0); });
    for (let w = 0; w < a.weeks; w++) assert.ok(Math.abs(weekLoad(a, w) - weekLoad(b, w)) < Math.max(20, weekLoad(a, w) * .2), `${id} ${t5} week ${w}`);
  }
});
test('by time is as it was, and only running changes', () => { const a = plan('hyrox'), b = plan('hyrox', { by: 'km', t5: 1500 }); for (const s of runs(a)) assert.deepEqual(s.segs, parts(s.run)); const other = p => agenda(p).map(x => sess(p, x.w, x.d)).filter(s => s.kind !== 'run').map(s => s.name + s.mins); assert.deepEqual(other(a), other(b)); });
test('your own choice survives a change from the other phone', () => { const p = { ...plan('hyrox', { by: 'km', t5: 1500 }), pair: newPair('Sam', 'abc123', 'a') }, v = { ...invite(p, 'Me'), from: 'Sam' }, q = rejoin(p, { ...v, event: { ...v.event, date: '2027-03-28' } }, ctx); assert.equal(q.opts.by, 'km'); assert.equal(q.opts.t5, 1500); assert.ok(!('by' in v.event)); });
const T0 = 1e12, start = () => { const segs = farParts('(S5 W1)x2', P); return { segs, base: 0, at: T0, ...freshFar(segs) }; };
test('GPS moves a run on, and a walk goes by the clock', () => {
  let r = start(); assert.equal(moved(r, 200, 700), null); let q = placeIn(r, 200, 700); assert.equal(q.left, 300); assert.equal(q.by, 'm');
  r = moved(r, 310, 1008); assert.equal(r.i, 1); assert.equal(r.from, 1000); q = placeIn(r, 330, 1030); assert.equal(q.by, 's'); assert.equal(q.left, 40); assert.equal(moved(r, 369, 1080), null);
  r = moved(r, 372, 1090); assert.equal(r.i, 2); assert.equal(r.at0, 370); assert.equal(r.from, 1090); r = moved(r, 700, 2095); assert.equal(r.i, 3); r = moved(r, 765, 2150); assert.equal(r.i, 4); assert.equal(r.at, null); assert.equal(r.base, 765); assert.equal(placeIn(r, 765, 2150).i, 4); assert.deepEqual(r.laps.filter(l => l.of).map(l => l.m), [1000, 1000]);
});
test('without GPS it waits for a tap, and a part passed over does not count', () => {
  let r = start(); assert.equal(moved(r, 4000), null); assert.equal(placeIn(r, 100).left, null); r = onward(r, 320); assert.equal(r.laps[0].m, 1000); r = moved(r, 381); assert.equal(r.i, 2); r = onward(r, 385); assert.equal(r.laps[2].m, 0); assert.ok(toCome(r, placeIn(r, 385)) <= 60); assert.equal(moved({ ...r, at: null }, 9999), null);
});
test('runs by time still work from the clock', () => { const r = { segs: parts('W5 R1'), base: 330, at: null }; assert.deepEqual(freshFar(r.segs), {}); assert.equal(timeOf({ ...r, base: 900 }), total(r.segs)); const q = placeIn(r, 330); assert.equal(q.i, 1); assert.equal(q.left, 30); assert.equal(q.part, .5); assert.equal(moved(r, 330), null); });
test('a 5 km time comes from recent runs, if there are any', () => { const w = (d, t, date = '2026-12-01') => ({ date, entries: [{ ex: 'running (outdoor)', sets: [{ d, t }] }] }); assert.equal(guess5([], '2026-09-01'), null); assert.equal(guess5([w(5, 1503), w(10, 3600), w(1, 200)], '2026-09-01'), 1500); assert.equal(guess5([w(5, 1500, '2026-01-01')], '2026-09-01'), null); assert.equal(farText(1500), '1.5 km'); assert.equal(farText(400), '400 m'); });
