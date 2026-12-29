import test from 'node:test'; import assert from 'node:assert/strict';
import { readBridge, readSam, plan, without } from '../js/lib/watch.js'; import { measured, volts, taken, trim, notices } from '../js/lib/spot.js'; import { more } from '../js/lib/widget.js'; import { fromWatch } from '../js/lib/wrist.js'; import * as Y from '../js/lib/years.js';
const D = '2026-12-20', want = { nights: true, steps: true, heart: true, signs: true, weights: true, workouts: true, walks: true }, st = o => ({ days: {}, bodyweight: [], workouts: [], ...o }), SAM = { ok: true, comp: [[D, { kg: 80.24, fat: 20.13, muscle: 35.27, water: 44.1, bmr: 1700, lean: 64 }]], skin: [[D, 34.26]], sys: [[D, 121.6]], dia: [[D, 78.2]], spo2: [[D, 95.4]], score: [[D, 81]], sen: [[D, 77.4]], apnea: [[D, 2], ['2026-12-01', 1]], irr: [[D, 1]] };
test('Samsung Health gives a scan, skin temperature, blood pressure, scores and notices', () => {
  const r = readSam(SAM), x = r.days.get(D); assert.equal(r.src, 'Samsung Health'); assert.deepEqual([x.fat, x.smm, x.bw, x.bmr, x.lean, x.skin, x.sys, x.dia, x.spo2, x.sls, x.sen, x.apnea, x.irr], [20.1, 35.3, 44.1, 1700, 64, 34.3, 122, 78, 95, 81, 77, 2, 1]); assert.equal(r.weights.get(D), 80.24); assert.equal(r.found.signs, 2);
  const odd = readSam({ skin: [[D, 60]], sys: [[D, 900]], dia: [['rubbish', 80]], apnea: [[D, 9]], comp: [[D, null]] }); assert.equal(odd.from, undefined);
});
test('the two sources never take turns to overwrite each other', () => {
  const hc = { comp: [[D, { kg: 80.3, fat: 20.2 }]], spo2: [[D, 97]], weight: [[D, 80.3]] }, one = plan(st(), readBridge(hc, SAM), want), S = st({ days: Object.fromEntries(one.days.map(d => [d.date, d])), bodyweight: one.bodyweight }), d = S.days[D];
  assert.deepEqual([d.fat, d.spo2, d.smm, d.skin], [20.2, 97, 35.3, 34.3]); assert.equal(S.bodyweight[0].v, 80.3); assert.equal(plan(S, readBridge(hc, SAM), want).total, 0, 'nothing changes the second time'); assert.equal(readSam(SAM, S).from, undefined, 'and the long read has nothing to add');
  const half = st({ days: { [D]: { date: D, fat: 20.2, from: { signs: 'Health Connect' } } } }), more = readSam(SAM, half).days.get(D); assert.equal(more.fat, undefined); assert.equal(more.smm, 35.3); assert.equal(readBridge(hc, null).days.get(D).smm, undefined);
  const gone = without(S); assert.equal(gone.days.length, 0); assert.ok(gone.gone.includes(D));
});
test('a scan typed in or taken on the watch is left alone', () => { const S = st({ days: { [D]: { date: D, fat: 25, own: ['fat'] } } }), p = plan(S, readSam(SAM), want); assert.equal(p.days.find(d => d.date === D).fat, 25); });
const b64 = n => Buffer.from(Int8Array.from({ length: n }, (_, i) => i % 125 === 0 ? 127 : i % 125 === 1 ? -127 : 0).buffer).toString('base64');
test('readings from the watch are sorted, and odd ones are dropped', () => {
  const now = '2026-12-26', t = (k, o) => ({ k, date: now, at: 5, ...o }), r = measured([t('read', { v: { fat: 21.16, smm: 35, bw: 44, bmr: 1712.4, lean: 63, kg: 80.5 } }), t('read', { v: { spo2: 97 } }), t('read', { v: { skint: 33.26 } }), t('ecg', { v: b64(3750), uv: 9.4, hz: 125 }), t('read', { v: { spo2: 300 } }), t('read', { v: { fat: 'x' } }), t('read', { v: null }), t('read', { v: { spo2: 97 }, date: '2027-01-01' }), t('read', { v: { spo2: 97 }, at: 0 }), t('ecg', { v: '<b>', uv: 9, hz: 125 }), t('ecg', { v: b64(3750), uv: 0, hz: 125 }), t('water', { ml: 250 }), null], now);
  assert.equal(r.scans.length, 1); assert.deepEqual(r.scans[0].v, { fat: 21.2, smm: 35, bw: 44, bmr: 1712, lean: 63 }); assert.equal(r.scans[0].kg, 80.5); assert.deepEqual(r.spots.map(x => [x.k, x.v]), [['spo2', 97], ['skint', 33.3]]); assert.equal(r.ecg.length, 1);
  const v = volts(r.ecg[0]); assert.equal(v.length, 3750); assert.ok(Math.abs(v[125] - 1.1938) < 1e-9); assert.ok(v[126] < -1.19);
});
test('only the newest traces stay', () => {
  const days = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`2026-12-${10 + i}`, { date: `2026-12-${10 + i}`, spot: [{ at: i, k: 'spo2', v: 97 }], ecg: [{ at: i * 10 + 1 }, { at: i * 10 + 2 }] }])), l = trim(days, 21); assert.equal(taken(days).length, 36);
  assert.deepEqual(l.map(x => [x[0], x[1] && x[1].map(e => e.at)]).sort(), [['2026-12-10', null], ['2026-12-11', [12]]]); assert.deepEqual(trim(days, 99), []);
});
test('notices last a month and go once seen', () => { const days = { a: { date: '2026-12-20', irr: 1 }, b: { date: '2026-12-10', apnea: 2 }, c: { date: '2026-12-22', apnea: 1 } }, now = '2026-12-26'; assert.deepEqual(notices(days, now), [{ k: 'irr', date: '2026-12-20' }, { k: 'apnea', date: '2026-12-10' }]); assert.deepEqual(notices(days, now, '2026-12-20'), []); assert.deepEqual(notices(days, '2027-02-01'), []); });
test('the watch is told what a body scan needs, and only when it is all there', () => {
  const S = { profile: { body: { sex: 'female', born: 1990, cm: 168 } }, bodyweight: [{ date: D, v: 61.26 }], plans: [], workouts: [], days: {}, diary: {}, exercises: [], routines: [] }; assert.deepEqual(more(S, '2026-12-26', {}).me, { cm: 168, sex: 'female', age: 36, kg: 61.3 }); S.profile = { body: { sex: 'female', cm: 168 } }; assert.equal(more(S, '2026-12-26', {}).me, undefined);
});
test('sweat measured on a run is kept, and the new readings are on the Years page', () => {
  const j = { id: 'w1790000000000', kind: 'run', start: 1790000000000, end: 1790001800000, secs: 1800, m: 5000 }; assert.equal(fromWatch({ ...j, sweat: 612.4 }).run.sweat, 612); assert.equal(fromWatch({ ...j, sweat: 12 }).run.sweat, undefined);
  const k = Y.have({ days: { [D]: { date: D, skin: 34, sys: 120, sen: 70, ecg: [5] } }, bodyweight: [], profile: {} }, '2026-12-26').map(x => x[0]); for (const x of ['skin', 'sys', 'sen']) assert.ok(k.includes(x)); assert.ok(!k.includes('ecg'));
});
