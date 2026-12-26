import test from 'node:test'; import assert from 'node:assert/strict';
import * as W from '../js/lib/watch.js'; import * as H from '../js/lib/health.js'; import * as R from '../js/lib/ready.js'; import { addDays } from '../js/lib/dates.js';
const f = (n, t) => new File([typeof t === 'string' ? t : JSON.stringify(t)], n), here = ms => -new Date(ms).getTimezoneOffset() * 6e4;
// Made-up data in the layout Google's export is known to use.
const google = () => [
  f('sleep-2026-03-01.json', [{ logId: 1, dateOfSleep: '2026-03-02', startTime: '2026-03-01T23:00:00.000', endTime: '2026-03-02T07:00:00.000', minutesAsleep: 420, type: 'stages', levels: { data: [{ dateTime: '2026-03-01T23:00:00.000', level: 'light', seconds: 14400 }, { dateTime: '2026-03-02T03:00:00.000', level: 'deep', seconds: 7200 }, { dateTime: '2026-03-02T05:00:00.000', level: 'rem', seconds: 5400 }, { dateTime: '2026-03-02T06:30:00.000', level: 'wake', seconds: 1800 }] } }]),
  f('steps-2026-03-02.json', [{ dateTime: '03/02/26 11:00:00', value: '4000' }, { dateTime: '03/02/26 12:01:00', value: '3500' }]),
  f('resting_heart_rate-2026-01-01.json', [{ dateTime: '03/02/26 00:00:00', value: { date: '03/02/26', value: 57.6, error: 1 } }, { dateTime: '03/03/26 00:00:00', value: { date: null, value: 0, error: 0 } }]),
  f('weight-2026-03-01.json', [{ logId: 9, weight: 160.9, bmi: 23.8, fat: 21.4, date: '03/02/26', time: '07:10:00' }]),
  f('exercise-0.json', [{ logId: 5, activityName: 'Run', averageHeartRate: 151, calories: 320, activeDuration: 1800000, duration: 1860000, startTime: '03/02/26 17:00:00', distance: 3.1, distanceUnit: 'Mile' }, { logId: 6, activityName: 'Weights', activeDuration: 2400000, startTime: '03/03/26 17:00:00' }]),
  f('Daily Heart Rate Variability Summary - 2026-03-(1).csv', 'timestamp,rmssd,nremhr,entropy\n2026-03-02T00:00:00,44.7,55,2\n'), f('Daily SpO2 - 2026-03-01-2026-03-31.csv', 'timestamp,average_value,lower_bound,upper_bound\n2026-03-02T00:00:00Z,96.4,94,99\n'),
];
test('a Google Health export gives nights, steps, heart rate, weight and runs', async () => {
  const r = await W.readFiles(google()), d = r.days.get('2026-03-02'); assert.equal(r.src, 'Google Health'); assert.deepEqual(d.night.st, [30, 90, 240, 120]); assert.equal(d.sleep, 7.5); assert.equal(d.steps, 7500); assert.equal(d.rhr, 58); assert.equal(d.hrv, 45); assert.equal(d.spo2, 96); assert.equal(d.fat, 21.4);
  assert.equal(r.weights.get('2026-03-02'), 72.98); assert.equal(r.workouts.length, 1); assert.equal(r.workouts[0].entries[0].sets[0].d, 4.99); assert.equal(r.days.get('2026-03-03')?.rhr, undefined);
});
test('weight in a Google file is read in the right unit, and Google Fit days are read', async () => {
  assert.equal(H.ZONES.length, 5); assert.equal(W.fbKg(73, 23.8), 73); assert.equal(Math.round(W.fbKg(160.9, 23.8)), 73); assert.equal(Math.round(W.fbKg(330, 47)), 150); assert.equal(W.fbKg(150, 47), 150);
  const r = await W.readFiles([f('Daily activity metrics.csv', 'Date,Move Minutes count,Calories (kcal),Distance (m),Step count,Average weight (kg)\n2026-02-01,40,2100,3000,6400,70.2\n')]); assert.equal(r.src, 'Google Fit'); assert.equal(r.days.get('2026-02-01').steps, 6400); assert.equal(r.weights.get('2026-02-01'), 70.2);
});
test('extra readings arrive, impossible ones do not, and removing watch data takes them out', () => {
  const r = W.readBridge({ steps: [['2026-06-02', 7000]], spo2: [['2026-06-02', 97.2], ['2026-06-03', 12]], vo2: [['2026-06-02', 43.21]], br: [['2026-06-02', 14.04]], act: [['2026-06-02', 512.7]], floors: [['2026-06-02', 0.2]] }), all = Object.fromEntries(W.PARTS.map(([k]) => [k, true])), s = { days: { '2026-06-02': { date: '2026-06-02', mood: 4 } }, bodyweight: [], workouts: [{ id: 'm', pulse: { c: [1] }, entries: [] }] }, p = W.plan(s, r, all);
  const d = p.days[0]; assert.equal(p.days.length, 1); assert.deepEqual([d.spo2, d.vo2, d.br, d.act, d.floors], [97, 43.2, 14, 513, undefined]); const o = W.without({ ...s, days: { [d.date]: d } }); assert.deepEqual(o.days, [{ date: '2026-06-02', mood: 4 }]); assert.deepEqual(o.workouts, [{ id: 'm', entries: [] }]);
});
const now = new Date('2026-06-10T18:00:00').getTime(), t0 = new Date('2026-06-10T09:00:00').getTime(), set = (w, r, o) => ({ w, r, ...o });
const S = () => ({ workouts: [{ id: 'a', date: '2026-06-10', start: t0, end: t0 + 36e5, entries: [{ ex: 'flat barbell bench press', sets: [set(60, 8)] }] }, { id: 'r', date: '2026-06-09', start: t0 - 864e5, end: t0 - 864e5 + 18e5, entries: [{ ex: 'running (outdoor)', sets: [set(0, 0, { t: 1800, d: 5 })] }] }, { id: 'wt-1', watch: 'run', date: '2026-06-09', start: 1, end: 9e6, entries: [] }, { id: 'old', date: '2026-06-08', entries: [] }], bodyweight: [{ date: '2026-06-10', v: 70 }, { date: '2026-06-09', v: 71, src: 'Garmin' }], days: { '2026-06-10': { date: '2026-06-10', water: 750 }, '2026-06-09': { date: '2026-06-09', steps: 4000 } }, diary: { '2026-06-10': { date: '2026-06-10', items: [{ id: 'i', meal: 'b', g: 200, f: { per: [100, 2, 1, 15, 5, 3, 6, .5] } }, { id: 'j', meal: 'd', g: 100, f: { per: [200, 10, 3, 20, 2, 2, 9, 1] } }] } } });
const ALL = { workouts: true, weight: true, water: true, food: true };
test('sharing sends what Ledger holds, never what came from a watch', () => {
  const l = H.outgoing(S(), ALL, '2026-05-11', now), by = Object.fromEntries(l.map(o => [o.id, o])); assert.deepEqual(Object.keys(by).sort(), ['f-2026-06-10-b', 'f-2026-06-10-d', 'kg-2026-06-10', 'ml-2026-06-10', 'w-a', 'w-r']);
  assert.equal(by['w-a'].type, 'strength'); assert.equal(by['w-r'].type, 'run'); assert.equal(by['w-r'].km, 5); assert.equal(by['f-2026-06-10-b'].kcal, 200); assert.equal(by['f-2026-06-10-b'].sodium, .4); for (const o of l) assert.ok(o.e > o.s && o.e <= now, o.id + ' ends in the past');
  assert.equal(H.outgoing(S(), { water: true }, '2026-05-11', now).length, 1);
});
test('only changes are sent, deletions follow, and a kind switched off is left alone', () => {
  const from = '2026-05-11', s = S(), l = H.outgoing(s, ALL, from, now); let sent = H.sentAfter({}, l, [], from); assert.deepEqual(H.changes(H.outgoing(s, ALL, from, now + 9e5), sent, from, ALL), { put: [], gone: [] }, 'nothing changes as time passes');
  s.days['2026-06-10'].water = 1000; s.workouts.shift(); s.diary = {}; const c = H.changes(H.outgoing(s, ALL, from, now), sent, from, ALL); assert.deepEqual(c.put.map(o => o.id), ['ml-2026-06-10']); assert.deepEqual(c.gone.map(g => g[1]).sort(), ['f-2026-06-10-b', 'f-2026-06-10-d', 'w-a']);
  assert.equal(H.changes(H.outgoing(s, { water: true }, from, now), sent, from, { water: true }).gone.length, 0); sent = H.sentAfter(sent, c.put, c.gone, from); assert.equal(H.changes(H.outgoing(s, ALL, from, now), sent, from, ALL).put.length, 0);
  assert.equal(H.changes([], sent, '2026-08-01', ALL).gone.length, 0, 'old entries stay where they are'); assert.deepEqual(H.sentAfter(sent, [], [], '2026-08-01'), {});
});
test('heart rate zones add up, and gaps are not counted', () => {
  assert.deepEqual(H.topRate({ body: { born: 1986 } }, 2026), { v: 180, own: false }); assert.equal(H.topRate({ topRate: 191, body: { born: 1986 } }).v, 191); assert.equal(H.topRate({}), null);
  const p = { step: 30, top: 175, c: [85, 100, 0, 120, 140, 160, 175, 150, 130] }, s = H.pulseSums(p, 180); assert.deepEqual(s.z, [30, 30, 60, 60, 30]); assert.equal(s.below, 30); assert.equal(Math.round(s.seen * 9), 8); assert.equal(H.drop(p), 45); assert.equal(H.drop({ step: 30, c: [100, 170] }), null);
});
test('a reading a minute is joined up, and a long gap is not', () => {
  const p = { step: 20, c: [0, 100, 0, 0, 130, 0, 0, 0, 0, 0, 0, 150, 0] }, j = H.joined(p); assert.deepEqual(j.c, [100, 100, 110, 120, 130, 0, 0, 0, 0, 0, 0, 150, 150]); assert.equal(j.step, 20); assert.deepEqual(p.c[0], 0, 'the original is left alone');
  const l = H.outgoing(S(), ALL, '2026-05-11', now); assert.deepEqual(H.recheck(l, [], now).map(o => o.id).sort(), ['w-a', 'w-r']); assert.equal(H.recheck(l, l, now).length, 0); assert.equal(H.recheck(l, [], now + 3 * 864e5).length, 0);
});
test('recovery compares with a person’s own usual, and says nothing without enough to go on', () => {
  const D = '2026-06-30', days = {}; for (let i = 1; i <= 28; i++) days[addDays(D, -i)] = { sleep: 7.5 + (i % 3 - 1) * .4, rhr: 56 + i % 3, hrv: 50 + (i % 5) * 2 }; const none = new Map();
  assert.equal(R.ready(days, none, D).is, 'rest'); assert.equal(R.ready({ [D]: { sleep: 8 } }, none, D).is, 'rest');
  days[D] = { sleep: 7.4, rhr: 57, hrv: 53 }; assert.equal(R.ready(days, none, D).is, 'go'); assert.equal(R.because(R.ready(days, none, D)), 'Nothing stands out from your usual.');
  days[D] = { sleep: 6.5, rhr: 57, hrv: 53 }; assert.equal(R.ready(days, none, D).is, 'mid'); days[D] = { sleep: 6.4, rhr: 66, hrv: 33 }; const r = R.ready(days, none, D); assert.equal(r.is, 'easy'); assert.match(R.because(r), /^You slept less than usual, your resting heart rate is up and your heart rate variability is down\.$/);
  const w = []; for (let i = 1; i < 60; i++) if (i % 2) w.push({ date: addDays(D, -i), start: 1, end: 1 + (i <= 7 ? 100 : 40) * 6e4, entries: [] }); days[D] = { sleep: 7.5, rhr: 57, hrv: 53 }; const load = R.ready(days, R.loads(w), D, addDays(D, -59)); assert.equal(load.off[0].k, 'load'); assert.equal(R.ready(days, R.loads(w), D, addDays(D, -20)).is, 'go', 'too new to compare training');
});
