import test from 'node:test';
import assert from 'node:assert/strict';
import { counts, woken, canReopen, unfinished } from '../js/lib/session.js';
const H = 36e5, T = Date.UTC(2026, 11, 28, 10), set = (done, at) => ({ w: 60, r: 8, done, ...(at && { at }) });
const w = () => ({ id: 'a', date: '2026-12-28', start: T, end: null, src: 'ledger', name: 'Push', held: T + H, entries: [{ id: 'e', ex: 'x', sets: [set(true, T + 6e5), set(false)] }] });

test('a stopped workout carries on without counting the time away', () => {
  const was = w(), a = woken(was, T + 25 * H, '2026-12-29');
  assert.equal(T + 25 * H - a.start, H, 'the clock still says one hour'); assert.equal(a.entries[0].sets[0].at - a.start, 6e5);
  assert.equal(a.date, '2026-12-29'); assert.equal(a.held, undefined); assert.equal(was.held, T + H, 'the stopped copy is untouched');
  assert.deepEqual(counts(a), { all: 2, done: 1 });
});
test('counts take in the other person when two share a workout', () => {
  const a = w(); a.entries[0].mate = { sets: [set(true)] }; assert.deepEqual(counts(a), { all: 2, done: 1 }); a.duo = { name: 'Sam' }; assert.deepEqual(counts(a), { all: 3, done: 2 });
});
test('only recent lifting logged here can be opened again', () => {
  const f = { ...w(), held: undefined, end: T + H };
  assert.ok(canReopen(f, '2026-12-28')); assert.ok(canReopen(f, '2026-12-29')); assert.ok(!canReopen(f, '2026-12-30'));
  for (const no of [{ cls: 'c' }, { track: {} }, { watch: 'run' }, { with: 'Sam' }, { src: 'fitnotes' }, { start: null }]) assert.ok(!canReopen({ ...f, ...no }, '2026-12-28'), JSON.stringify(no));
});
test('opening a finished workout brings back the sets that were left', () => {
  const full = w(), saved = { ...w(), held: undefined, end: T + H, name: 'Push day', entries: [{ id: 'e', ex: 'x', sets: [{ w: 60, r: 8 }] }] };
  const a = unfinished(saved, full); assert.deepEqual(counts(a), { all: 2, done: 1 }); assert.equal(a.name, 'Push day'); assert.ok(a.again); assert.equal(a.held, T + H);
  const b = unfinished(saved, { ...full, id: 'other' }); assert.deepEqual(counts(b), { all: 1, done: 1 }); assert.equal(b.entries[0].sets[0].at, T + H);
  assert.equal(saved.entries[0].sets[0].done, undefined, 'the log is not changed');
});
