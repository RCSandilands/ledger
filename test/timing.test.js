// Pausing, putting off, skipping, going back and starting again.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as T from '../js/lib/timing.js';
import { progress, dueDate } from '../js/lib/plan.js';
import { schedule } from '../js/lib/week.js';
import * as E from '../js/lib/events.js';
import { library } from '../js/lib/muscles.js'; import { addDays } from '../js/lib/dates.js';
const now = '2026-12-28' /* a Monday */, day = () => ({ name: 'A', items: [] }), plan = () => ({ id: 'p', on: true, name: 'P', weeks: 4, start: '2026-12-14', on7: [0, 2, 4], days: [day(), day(), day()], skip: [] });
const did = (w, d, date, id = 'p') => ({ id: `${w}${d}${date}`, date, start: Date.parse(date + 'T10:00'), end: Date.parse(date + 'T11:00'), plan: { id, w, d }, entries: [] });
const W = [did(0, 0, '2026-12-14'), did(0, 1, '2026-12-16'), did(0, 2, '2026-12-18'), did(1, 0, '2026-12-21')];
test('a pause moves everything after it, and ending it puts it back', () => {
  const p = plan(), was = T.outlook(p, W, now), q = T.pause(p, now, '2027-01-03', now); assert.equal(was.next, now); assert.equal(T.outlook(q, W, now).next, '2027-01-04'); assert.ok(T.outlook(q, W, now).end > was.end); assert.ok(T.paused(q, now)); assert.equal(p.life, undefined);
  assert.equal(T.outlook(T.resume(q, now), W, now).next, now); assert.equal(T.paused(T.resume(q, now), now), null);
});
test('an open pause lasts until someone carries on, and the first week back can be lighter', () => {
  const q = T.pause(plan(), now, null, now); assert.ok(T.paused(q, '2027-03-01').open); const r = T.resume(q, '2027-01-11', { ease: true }); assert.equal(T.paused(r, '2027-01-11'), null); assert.equal(T.outlook(r, W, '2027-01-11').next, '2027-01-11');
  const g = r.life.find(l => l.kind === 'gentle'); assert.deepEqual([g.from, g.to], ['2027-01-11', '2027-01-17']); assert.ok(!T.resume(q, '2027-01-11', {}).life.some(l => l.kind === 'gentle'));
});
test('a new pause takes the place of the one before, with its lighter week', () => {
  let q = T.pause(plan(), now, '2027-01-10', now, { ease: true }); assert.equal(q.life.length, 2); q = T.pause(q, now, '2027-01-17', now, { ease: true }); assert.equal(q.life.filter(l => l.rest).length, 1); assert.deepEqual(q.life.filter(l => l.kind === 'gentle').map(l => l.from), ['2027-01-18']);
  q = T.pause(plan(), '2027-01-04', '2027-01-10', now); assert.equal(T.paused(q, now), null); assert.equal(T.coming(q, now).from, '2027-01-04'); assert.equal(T.coming(T.resume(q, now), now), null);
});
test('putting it off counts from the next session, not from today', () => {
  const tue = '2026-12-29'; assert.equal(T.outlook(plan(), W, tue).next, '2026-12-30'); assert.equal(T.outlook(T.delay(plan(), 1, W, tue), W, tue).next, '2027-01-01'); assert.equal(T.outlook(T.delay(plan(), 7, W, tue), W, tue).next, '2027-01-06');
});
test('skipping a week lets go only of what is not done', () => {
  const q = T.skipWeek(plan(), 1, W, now); assert.deepEqual(q.skip, ['1-1', '1-2']); assert.deepEqual(progress(q, W).next, { w: 2, d: 0 });
});
test('going back does those weeks again, and going on lets go of what is between', () => {
  const at = Date.parse('2026-12-28T09:00'), back = T.goTo(plan(), 0, W, at); assert.deepEqual(progress(back, W).next, { w: 0, d: 0 }); assert.equal(progress(back, W).count, 0); const more = [...W, did(0, 0, '2026-12-28')]; assert.deepEqual(progress(back, more).next, { w: 0, d: 1 });
  const on = T.goTo(plan(), 3, W, at); assert.deepEqual(progress(on, W).next, { w: 3, d: 0 }); assert.equal(progress(on, W).count, 4); assert.ok(!on.redo); const one = T.goTo(on, 1, W, at); assert.deepEqual(progress(one, W).next, { w: 1, d: 0 }); assert.equal(progress(one, W).count, 3); assert.deepEqual(one.skip, []);
});
test('starting again clears the ticks and keeps the log', () => {
  const p = { ...plan(), skip: ['1-1'], calm: [1], life: [{ kind: 'sore', from: now, to: now, spots: [] }] }, q = T.restart(p, W, now, Date.parse('2026-12-28T09:00'), {}); assert.equal(q.start, now); assert.equal(progress(q, W).passed, 0); assert.equal(q.life, undefined); assert.equal(T.outlook(q, W, now).next, now);
});
const ctx = { exercises: library(), index: new Map(), now }, race = () => ({ id: 'e', on: true, ...E.makeEvent({ id: 'e10k', start: '2026-12-07', date: '2027-03-07', level: 'some', kit: ['dumbbell', 'bench'], on7: [0, 2, 4, 6] }, ctx) });
test('an event keeps its date through a break, and what falls in it is not owed', () => {
  const p = race(), all = E.agenda(p).length, q = T.pause(p, '2026-12-28', '2027-01-10', now, { how: 'back', ease: true }); assert.equal(q.date, p.date); assert.ok(E.agenda(q).length < all); assert.ok(!E.agenda(q).some(a => a.date >= '2026-12-28' && a.date <= '2027-01-10')); assert.equal(T.lost(p, '2026-12-28', '2027-01-10'), 2);
  assert.deepEqual(q.back, [5, 5]); assert.deepEqual(q.ease, [5]); assert.equal(E.missedWeek(q, [], '2027-01-11'), null); const r = T.resume(q, '2027-01-04', { how: 'on' }); assert.deepEqual(r.back, []); assert.deepEqual(r.ease, []); assert.ok(E.agenda(r).some(a => a.date === '2027-01-04')); assert.ok(!E.agenda(r).some(a => a.date === '2026-12-30'));
});
test('an event can begin again if there is time, up to the same date', () => {
  const p = race(), w = [did(0, 0, '2026-12-07', 'e'), did(1, 0, '2026-12-14', 'e')], q = T.restart(p, w, now, Date.parse('2026-12-28T09:00'), ctx); assert.equal(q.date, p.date); assert.equal(q.start, now); assert.equal(q.weeks, p.weeks - 3); assert.equal(E.standingOf(q, w, now).done.size, 0); assert.equal(E.standingOf(q, w, now).w, 0); assert.ok(T.canRestart(p, now)); assert.ok(!T.canRestart(p, '2027-02-25'));
});
test('skipping the rest of a race week leaves next week alone', () => { const p = race(), q = T.skipWeek(p, 3, [], '2026-12-30'); assert.ok(q.skip.length && q.skip.every(k => k.startsWith('3-'))); assert.equal(E.standingOf(q, [], '2026-12-30').next.w, 4); });
