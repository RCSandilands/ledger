import test from 'node:test'; import assert from 'node:assert/strict';
import * as H from '../js/lib/heat.js';
const T = 1_800_000_000_000, o = { k: 'sauna', at: T, secs: 600, rounds: 3, gap: 120 };
test('the sauna timer goes in, out and in again, whenever it is looked at', () => {
  assert.equal(H.parts(o).length, 5); assert.deepEqual([H.phase(o, T).i, H.phase(o, T).on], [1, true]); assert.deepEqual([H.phase(o, T + 601e3).i, H.phase(o, T + 601e3).on], [1, false]); assert.deepEqual([H.phase(o, T + 721e3).i, H.phase(o, T + 721e3).on], [2, true]); assert.equal(H.phase(o, T + 2041e3), null);
  assert.deepEqual(H.done(o, T + 300e3), { s: 300, n: 1 }); assert.deepEqual(H.done(o, T + 700e3), { s: 600, n: 1 }); assert.deepEqual(H.done(o, T + 9e9), { s: 1800, n: 3 });
});
test('leaving a round early counts only the time spent in it', () => {
  const a = H.skip(o, T + 400e3); assert.equal(H.phase(a, T + 400e3).on, false); assert.deepEqual(H.done(a, T + 400e3), { s: 400, n: 1 });
  const b = H.skip(a, T + 430e3); assert.equal(H.phase(b, T + 430e3).i, 2); assert.equal(H.phase(b, T + 430e3).on, true); assert.equal(H.done(b, T + 490e3).s, 460);
  const last = H.skip({ ...o, rounds: 1 }, T + 90e3); assert.equal(H.phase(last, T + 90e3), null); assert.equal(H.done(last, T + 90e3).s, 90);
});
test('the lock screen is given this part and all that follow', () => {
  const l = H.onLock(o, T + 5e3); assert.equal(l.what, 'Sauna'); assert.equal(l.hold, T + 600e3); assert.equal(l.say, 'Round 1 of 3'); assert.deepEqual(l.then.map(x => x.what), ['Time out', 'Sauna', 'Time out', 'Sauna']); assert.equal(H.onLock(o, T + 9e9), null); assert.equal(H.onLock(null, T), null);
});
test('sums by day and week leave out anything odd', () => {
  const days = { '2026-12-30': { heat: [{ id: 'a', k: 'plunge', s: 90, at: 2 }, { id: 'b', k: 'sauna', s: 1200, n: 2, at: 1 }, { k: 'oven', s: 5 }, null] }, '2026-12-24': { heat: [{ id: 'c', k: 'steam', s: 600 }] }, '2026-12-23': { heat: 'x' } };
  assert.deepEqual(H.heatOf(days['2026-12-30']).map(x => x.k), ['sauna', 'plunge']); assert.equal(H.dayLine(days['2026-12-30']), 'Sauna, 20 minutes. Cold plunge, 1 minute 30 seconds');
  const w = H.weeks(days, '2026-12-30', 2); assert.deepEqual(w.map(x => [x.hot, x.cold, x.n]), [[600, 0, 1], [1200, 90, 2]]); assert.deepEqual(H.all(days).map(x => x.k), ['plunge', 'sauna', 'steam']);
  assert.deepEqual([30, 60, 90, 605].map(H.lasted), ['30 seconds', '1 minute', '1 minute 30 seconds', '10 minutes']);
});
import fs from 'node:fs'; import { QUICK, quickOf, lockOf, countTo } from '../js/lib/widget.js';
test('quick buttons, lock screen and countdown choices', () => {
  assert.deepEqual(quickOf({}), ['train', 'scan', 'add', 'record']); assert.deepEqual(quickOf({ quickw: ['heat', 'heat', 'nope', 'constructor', 'calm'] }), ['heat', 'calm']); assert.equal(quickOf({ quickw: Object.keys(QUICK) }).length, 4);
  assert.deepEqual(lockOf({}), []); assert.deepEqual(lockOf({ lockDay: { on: true, show: ['steps', 'next', 'x'] } }), ['next', 'steps']);
  const plan = { name: 'Hyrox', kind: 'event', on: true, date: '2027-03-01' }; assert.deepEqual(countTo({ profile: {}, plans: [plan] }, '2026-12-30'), { name: 'Hyrox', date: '2027-03-01' }); assert.equal(countTo({ profile: { countTo: { name: 'Trip', date: '2027-01-02' } }, plans: [plan] }, '2026-12-30').name, 'Trip'); assert.equal(countTo({ profile: { countTo: { name: 'Trip', date: '2026-01-02' } }, plans: [plan] }, '2026-12-30').name, 'Hyrox'); assert.equal(countTo({ profile: {}, plans: [{ ...plan, on: false }] }, '2026-12-30'), null);
});
test('the phone knows every quick button the pages offer', () => { const k = fs.readFileSync(new URL('../android/app/src/main/kotlin/app/ledger/fitness/Panel.kt', import.meta.url), 'utf8'), l = [...k.slice(k.indexOf('val QUICK')).matchAll(/listOf\("([a-z]+)", "([^"]+)", [^,]+, "([^"]+)"\)/g)].map(m => [m[1], [m[2], m[3], m[1]]]); assert.deepEqual(Object.fromEntries(l), QUICK); });
