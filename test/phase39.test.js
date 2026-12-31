import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as W from '../js/lib/watch.js'; import { MENU, PINS, FIRST, MOST, pinsOf, menuOf } from '../js/lib/menu.js'; import { PLACES } from '../js/lib/find.js';
const f = (n, t) => new File([t], n), H = 36e5, want = Object.fromEntries(W.PARTS.map(p => [p[0], true])), st = o => ({ days: {}, bodyweight: [], workouts: [], ...o });
const top = (n, cols) => `${n},6311013,3\n${cols}\n`, E = '20261230101112.csv';
test('old, combined and orphaned Samsung nights all come in', async () => {
  const r = await W.readFiles([
    f(`com.samsung.health.sleep.${E}`, top('com.samsung.health.sleep', 'start_time,end_time,time_offset,datauuid') + '2016-03-01 23:00:00.000,2016-03-02 06:30:00.000,0,a\n2017-06-01 22:00:00.000,2017-06-02 05:00:00.000,3600000,b\n'),
    f(`com.samsung.shealth.sleep.${E}`, top('com.samsung.shealth.sleep', 'total_rem_duration,total_light_duration,factor_02,factor_05,com.samsung.health.sleep.start_time,com.samsung.health.sleep.end_time,com.samsung.health.sleep.time_offset,com.samsung.health.sleep.datauuid') + '90,240,80,20,2021-01-05 23:00:00.000,2021-01-06 06:10:00.000,UTC+0000,c\n'),
    f(`com.samsung.shealth.sleep_combined.${E}`, top('com.samsung.shealth.sleep_combined', 'sleep_score,total_rem_duration,total_light_duration,factor_02,factor_05,start_time,end_time,time_offset') + '77,80,250,70,30,2023-01-05 23:00:00.000,2023-01-06 06:10:00.000,UTC+0000\n'),
    f(`com.samsung.health.sleep_stage.${E}`, top('com.samsung.health.sleep_stage', 'start_time,sleep_id,stage,time_offset,end_time') + '2019-02-01 23:00:00.000,gone,40002,UTC+0000,2019-02-02 03:00:00.000\n2019-02-02 03:00:00.000,gone,40003,UTC+0000,2019-02-02 05:00:00.000\n')]);
  assert.equal(r.days.get('2016-03-02').sleep, 7.5); assert.equal(r.days.get('2017-06-02').sleep, 7); assert.equal(r.days.get('2017-06-02').night.on, -60, 'an hour ahead');
  assert.deepEqual(r.days.get('2021-01-06').night.st, [20, 90, 240, 80]); assert.equal(r.days.get('2021-01-06').sleep, 6.83); assert.equal(r.days.get('2023-01-06').night.score, 77); assert.equal(r.days.get('2019-02-02').sleep, 6); assert.equal(r.found.nights, 5);
});
test('a night split in two is not counted again from the combined file', async () => {
  const s = t => Date.UTC(2024, 0, 5, t), n = W.nights([{ s: s(23), e: s(27), st: [[2, s(23), s(27)]] }, { s: s(28), e: s(31), st: [[3, s(28), s(31)]] }, { s: s(23), e: s(31), tot: [60, 60, 200, 160], score: 80 }]).get('2024-01-06');
  assert.equal(n.sleep, 7); assert.deepEqual(n.night.st, [60, 0, 240, 180]); assert.equal(n.night.score, 80);
  const half = W.nights([{ s: s(23), e: s(27), st: [[2, s(23), s(27)]] }, { s: s(28), e: s(31), st: [] }]).get('2024-01-06'); assert.equal(half.sleep, 7, 'a part with no stages still counts'); assert.equal(half.night.st, undefined);
});
test('more of what the download holds: energy, blood pressure, skin temperature', async () => {
  const r = await W.readFiles([f(`com.samsung.shealth.vitality_score.${E}`, top('com.samsung.shealth.vitality_score', 'day_time,total_score,shrv_value') + '1780358400000,74,48.2\n'), f(`com.samsung.health.blood_pressure.${E}`, top('com.samsung.health.blood_pressure', 'start_time,time_offset,systolic,diastolic') + '2026-06-02 08:00:00.000,UTC+0100,121,79\n'), f(`com.samsung.health.skin_temperature.${E}`, top('com.samsung.health.skin_temperature', 'start_time,time_offset,temperature') + '2026-06-02 02:00:00.000,UTC+0100,34.2\n'), f(`com.samsung.shealth.calories_burned.details.${E}`, top('com.samsung.shealth.calories_burned.details', 'com.samsung.shealth.calories_burned.day_time,com.samsung.shealth.calories_burned.active_calorie,com.samsung.shealth.calories_burned.rest_calorie') + '1780358400000,410,1600\n')]), d = r.days.get('2026-06-02');
  assert.deepEqual([d.sen, d.hrv, d.sys, d.dia, d.skin, d.act, d.burn], [74, 48, 121, 79, 34.2, 410, 2010]);
});
const t = Date.UTC(2019, 5, 1, 22), night = (st, more) => ({ s: t, e: t + 8 * H, off: 60, st, ...more }), full = [[2, t, t + 6 * H], [3, t + 6 * H, t + 8 * H]], SAM = { sleep: [night(full, { score: 81 })], steps: [['2019-06-02', 9000]], ex: [{ id: 'q', type: 'biking', s: t - 5 * H, e: t - 4 * H, off: 60, secs: 3600, km: 20, app: 'Samsung Health' }] };
test('Samsung Health read directly gives whole nights, steps and workouts from years ago', () => {
  const r = W.readSam(SAM), d = r.days.get('2019-06-02'); assert.equal(d.sleep, 8); assert.deepEqual(d.night.st, [0, 0, 360, 120]); assert.equal(d.night.score, 81); assert.equal(d.steps, 9000); assert.equal(r.workouts[0].watch, 'bike'); assert.equal(r.found.nights, 1);
  const S1 = st(), p = W.plan(S1, r, want), after = st({ days: Object.fromEntries(p.days.map(x => [x.date, x])), workouts: p.workouts }); assert.equal(W.plan(after, W.readSam(SAM, after), want).total, 0, 'nothing twice');
});
test('of two records of a night the fuller one stands, whichever app sent it', () => {
  const hc = { sleep: [night([])], steps: [['2019-06-02', 8800]], ex: [{ ...SAM.ex[0], id: 'z' }] }, r = W.readBridge(hc, SAM), d = r.days.get('2019-06-02'); assert.deepEqual(d.night.st, [0, 0, 360, 120]); assert.equal(d.steps, 8800); assert.equal(r.workouts.length, 1);
  const thin = st({ days: { '2019-06-02': { date: '2019-06-02', sleep: 8, night: { on: -60, off: 420 }, from: { sleep: 'Health Connect' } } } }); assert.ok(W.readSam(SAM, thin).days.get('2019-06-02').night.sg, 'stages are filled in');
  const hand = st({ days: { '2019-06-02': { date: '2019-06-02', sleep: 6 } } }); assert.equal(W.plan(hand, W.readSam(SAM, hand), want).n.nights, 0, 'typed in stays');
});
test('years are joined and counted, with the empty ones shown', () => {
  assert.deepEqual(W.joinedUp([{ sleep: [1], ok: true }, null, { sleep: [2], steps: [3] }]), { sleep: [1, 2], steps: [3] });
  const c = W.coverage([['2024-02-01', { sleep: 7 }], ['2026-01-02', { sleep: 7 }], ['2026-01-03', { steps: 5 }]], 'sleep', '2026-01-10'); assert.deepEqual(c, [{ y: '2026', n: 1, all: 10 }, { y: '2025', n: 0, all: 365 }, { y: '2024', n: 1, all: 366 }]); assert.deepEqual(W.coverage([], 'sleep', '2026-01-10'), []);
});
test('every section in the menus exists, has an icon, and nothing search knows is left out', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), kit = fs.readFileSync(new URL('../js/ui/kit.js', import.meta.url), 'utf8'), all = Object.values(MENU).flatMap(a => a.flatMap(g => g[1]));
  for (const [r, i, n] of all) { assert.match(app, new RegExp(`\\b${r.split('/')[0]}: `), r); assert.match(kit, new RegExp(`[\\s{]${i}: ['\`]`), i); assert.ok(n.length < 27, n); }
  const routes = new Set(all.map(x => x[0])); for (const p of PLACES) assert.ok(routes.has(p[0]) || p[0] === 'heat' || p[0] === 'help', p[0]); for (const a of Object.values(MENU)) { const l = a.flatMap(g => g[1].map(x => x[0])); assert.equal(new Set(l).size, l.length); }
});
test('shortcuts start sensibly, keep the order chosen, and forget what no longer exists', () => {
  assert.deepEqual(pinsOf({}).map(x => x[0]), FIRST); assert.deepEqual(pinsOf({ wellPins: ['years', 'gone', 'calm'] }).map(x => x[0]), ['years', 'calm']); assert.deepEqual(pinsOf({ wellPins: [] }), []); assert.equal(pinsOf({ cycle: true, wellPins: PINS.map(x => x[0]) }).length, MOST);
  assert.ok(!menuOf('Wellbeing', {}).some(g => g[1].some(x => x[0] === 'cycle'))); assert.ok(menuOf('Wellbeing', { cycle: {} }).some(g => g[1].some(x => x[0] === 'cycle')));
});
