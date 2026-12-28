// Version 3.0: the open workout as a list, putting it in order, what to add, how it is going, the lock screen, and more machines.
import test from 'node:test'; import assert from 'node:assert/strict';
import { inView, after, takeOut, moveTo, putIn, setCountTo, planText, goesWith, soFar, onLock, allDone } from '../js/lib/session.js';
import { library, alsoCalled } from '../js/lib/muscles.js'; import { taps } from '../js/lib/widget.js'; import { facing } from '../js/lib/guide.js'; import { buildIndex, setText } from '../js/lib/stats.js'; import { moveFor } from '../js/lib/moves.js';
const list = library(), exs = new Map(list.map(e => [e.id, e])), T = Date.UTC(2026, 11, 28, 18), now = '2026-12-28';
const E = (id, n = 3, done = 0, o = {}) => ({ id, ex: id, sets: Array.from({ length: n }, (_, i) => ({ w: 50, r: 10, done: i < done })), ...o });
const W = (...entries) => ({ id: 'w', date: now, start: T, name: 'Test', entries }), ids = w => w.entries.map(e => e.id).join('');
test('one exercise is open at a time, with whatever it is supersetted with', () => {
  const w = W(E('a', 3, 3), E('b', 3, 1, { pair: true }), E('c'), E('d')); assert.deepEqual([...inView(w)], ['b', 'c']); w.open = 'd'; assert.deepEqual([...inView(w)], ['d']); assert.equal(inView(w, true).size, 4); w.open = ''; assert.equal(inView(w).size, 0); w.open = 'gone'; assert.deepEqual([...inView(w)], ['b', 'c']);
});
test('finishing one leads to the next, then back to any that were left', () => {
  const w = W(E('a'), E('b', 2, 2), E('c', 2, 2)); assert.equal(after(w, w.entries[1]).id, 'a'); assert.equal(after(w, w.entries[0]), null); w.entries[0].sets.forEach(s => { s.done = true; }); assert.equal(after(w, w.entries[0]).id, ''); assert.ok(w.entries.every(allDone));
});
test('changing the order never ties the wrong ones together', () => {
  const w = W(E('a', 3, 0, { pair: true }), E('b'), E('c'), E('d')); assert.ok(moveTo(w, 1, 3)); assert.equal(ids(w), 'acdb'); assert.ok(w.entries.every(e => !e.pair)); assert.equal(moveTo(w, 0, 9), false); assert.equal(moveTo(w, 2, 2), false);
  const v = W(E('a', 3, 0, { pair: true }), E('b'), E('c')), back = takeOut(v, v.entries[1]); assert.equal(ids(v), 'ac'); assert.ok(!v.entries[0].pair); back(); assert.equal(ids(v), 'abc'); assert.equal(v.entries[0].pair, true);
});
test('new ones go next or at the end', () => {
  const w = W(E('a', 3, 1), E('b')); putIn(w, [E('x')], true); assert.equal(ids(w), 'axb'); putIn(w, [E('y')]); assert.equal(ids(w), 'axby'); const e = W(); putIn(e, [E('x')], true); assert.equal(ids(e), 'x');
});
test('sets can be added and dropped, but not ones already done', () => {
  const e = E('a', 3, 2); setCountTo(e, 1); assert.equal(e.sets.length, 2); setCountTo(e, 4); assert.equal(e.sets.length, 4); assert.deepEqual(e.sets[3], { w: 50, r: 10, warm: false, done: false }); setCountTo(e, 99); assert.equal(e.sets.length, 20);
  assert.equal(planText(E('a')), '3 sets of 10, 50 kg'); assert.equal(planText({ sets: [{ w: 40, r: 8 }, { w: 50, r: 6 }] }), '2 sets of 6 to 8, up to 50 kg'); assert.equal(planText({ sets: [] }), 'No sets yet');
});
test('it suggests what is usually done alongside', () => {
  const day = (date, ...e) => ({ date, entries: e.map(ex => ({ ex })) }), h = [day('2026-12-01', 'a', 'b', 'c'), day('2026-12-08', 'a', 'b'), day('2026-12-15', 'x', 'y'), day('2026-12-16', 'x', 'y'), day('2020-01-01', 'a', 'z')];
  assert.deepEqual(goesWith(W(E('a')), h, now), ['b']); assert.ok(goesWith(W(), h, now).includes('x')); assert.ok(!goesWith(W(E('b')), h, now).includes('b'));
});
test('so far counts what is done, beside last time', () => {
  const b = 'barbell squat', past = { id: 'p', date: '2026-12-20', start: 1, entries: [{ ex: b, sets: [{ w: 60, r: 10 }, { w: 60, r: 10 }] }] }, w = W(E(b, 4, 4)); w.entries[0].sets[3].done = false; w.entries[0].sets.forEach((s, i) => { if (s.done) s.at = T + (i + 1) * 180e3; });
  const f = soFar(w, buildIndex([past]), exs, T + 10 * 60e3); assert.equal(f.done, 3); assert.equal(f.left, 1); assert.equal(f.lifted, 1500); assert.equal(f.before, 1200); assert.deepEqual(f.line.map(p => p.v), [500, 1000, 1500]); assert.equal(Math.round(f.mins), 10); assert.equal(f.rows[0].date, '2026-12-20'); assert.equal(f.toGo, 0);
  w.entries[0].sets.push({ w: 50, r: 10, done: true, at: T + 720e3 }); assert.equal(soFar(w, buildIndex([past]), exs, T + 12 * 60e3).toGo, 3); assert.equal(soFar(W(), new Map(), exs, T).done, 0);
});
test('the lock screen shows the exercise that is open, and the rest', () => {
  const w = W(E('a', 3, 1), E('b')), name = id => id.toUpperCase(), at = r => onLock(w, r, name, setText, T); assert.equal(at().t, 'A'); assert.match(at().s, /2 of 3.*50/); w.open = 'b'; assert.equal(at().t, 'B'); assert.equal(facing(w).now.e.id, 'b'); assert.equal(facing(w).next.i, 1); assert.equal(at().n, 1); assert.equal(at().of, 6);
  assert.equal(at({ end: T + 60e3 }).rest, T + 60e3); assert.equal(at({ end: T - 1 }).rest, 0); assert.equal(at({ end: T + 30e3, hold: { name: 'Plank' } }).what, 'Plank'); w.entries.forEach(e => e.sets.forEach(s => { s.done = true; })); assert.equal(at().done, true);
  assert.equal(onLock(null), null); assert.equal(onLock(W()), null); assert.equal(onLock({ ...w, duo: {} }), null);
});
test('taps from the lock screen keep their order and stay in bounds', () => {
  const t = (k, o = {}) => ({ k, date: now, at: T + 5, ...o }), r = taps([t('set'), t('rest', { add: 30 }), t('rest', { add: 0 }), t('set'), t('set', { at: T - 5 }), t('rest', { add: 9999 }), t('rest', { date: '2026-12-27' })], now, T); assert.deepEqual(r.moves, ['set', 30, 0, 'set', 120]); assert.equal(r.sets, 2);
});
test('the machines people asked for are here, under the names they go by', () => {
  const by = n => list.find(e => e.name === n), names = ['Plate Loaded Pulldown', 'Machine Pulldown', 'Rear Delt Machine Fly', 'Pec Deck', 'Plate Loaded Row', 'Torso Rotation Machine', 'Back Extension Machine', 'Standing Leg Curl Machine', 'Machine Pullover', 'Plate Loaded Leg Press', 'Air Bike']; for (const n of names) { assert.ok(by(n), n); assert.ok(moveFor(by(n)), n); assert.ok(by(n).equip === 'cardio' || by(n).equip === 'machine', `${n} ${by(n).equip}`); }
  assert.match(alsoCalled(by('Pec Deck')), /pec fly/i); assert.match(alsoCalled(by('Rear Delt Machine Fly')), /rear delt fly/i); assert.equal(new Set(list.map(e => e.id)).size, list.length);
});
