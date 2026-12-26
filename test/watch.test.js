import test from 'node:test'; import assert from 'node:assert/strict'; import { deflateRawSync } from 'node:zlib';
import * as W from '../js/lib/watch.js'; import * as Z from '../js/lib/sleep.js'; import * as L from '../js/lib/label.js';
const f = (name, text) => new File([text], name), P = 'com.samsung.health.', END = '20260501101112.csv';
// Made-up data in the layout of real exports.
const SLEEP = `\ufeffcom.samsung.shealth.sleep,6311013,3\nsleep_score,${P}sleep.start_time,${P}sleep.time_offset,${P}sleep.end_time,${P}sleep.datauuid\n82,2026-06-01 22:10:00.000,UTC+0100,2026-06-02 05:40:00.000,n1,\n,2026-06-01 22:12:00.000,UTC+0100,2026-06-02 05:30:00.000,dup,\n,2026-06-02 13:00:00.000,UTC+0100,2026-06-02 13:30:00.000,nap,\n`;
const STAGE = `com.samsung.health.sleep_stage,6311013,4\nstart_time,sleep_id,stage,time_offset,end_time\n2026-06-01 22:10:00.000,n1,40002,UTC+0100,2026-06-02 00:10:00.000,\n2026-06-02 00:10:00.000,n1,40003,UTC+0100,2026-06-02 01:40:00.000,\n2026-06-02 01:40:00.000,n1,40001,UTC+0100,2026-06-02 01:50:00.000,\n2026-06-02 01:50:00.000,n1,40004,UTC+0100,2026-06-02 03:20:00.000,\n2026-06-02 03:20:00.000,n1,40002,UTC+0100,2026-06-02 05:40:00.000,\n`;
const STEPS = `com.samsung.shealth.step_daily_trend,6311013,6\nsource_type,count,deviceuuid,day_time\n0,4000,phone,1780358400000\n-2,9100,VfS0qUERdZ,1780358400000\n1,8000,watch,1780358400000\n`;
const HR = `com.samsung.shealth.tracker.heart_rate,6311013,3\n${P}heart_rate.start_time,${P}heart_rate.time_offset,${P}heart_rate.heart_rate\n2026-06-01 23:00:00.000,UTC+0100,52\n2026-06-02 01:00:00.000,UTC+0100,50\n2026-06-02 03:00:00.000,UTC+0100,54\n2026-06-02 11:00:00.000,UTC+0100,120\n`;
const EX = `com.samsung.shealth.exercise,6311013,17\n${P}exercise.start_time,${P}exercise.time_offset,${P}exercise.end_time,${P}exercise.exercise_type,${P}exercise.duration,${P}exercise.distance,${P}exercise.mean_heart_rate,${P}exercise.calorie,${P}exercise.datauuid,total_calorie\n2026-06-02 17:00:00.000,UTC+0100,2026-06-02 17:30:00.000,1002,1800000,5012.5,151,320,r1,\n2026-06-02 08:00:00.000,UTC+0100,2026-06-02 08:12:00.000,1001,720000,900,98,40,w1,\n2026-06-02 18:00:00.000,UTC+0100,2026-06-02 18:40:00.000,15002,2400000,,110,200,g1,\n`;
const KG = `com.samsung.health.weight,6311013,1\nstart_time,weight,time_offset,body_fat\n2026-06-02 06:30:00.000,71.25,UTC+0100,\n`;
const samsung = () => [f(`com.samsung.shealth.sleep.${END}`, SLEEP), f(`com.samsung.health.sleep_stage.${END}`, STAGE), f(`com.samsung.shealth.step_daily_trend.${END}`, STEPS), f(`com.samsung.shealth.tracker.heart_rate.${END}`, HR), f(`com.samsung.shealth.exercise.${END}`, EX), f(`com.samsung.health.weight.${END}`, KG), f(`com.samsung.shealth.sleep_goal.${END}`, 'x,1,2\na,b\n')];
/** A small zip writer, so the reader is tried on real zip bytes. */
function zip(files) {
  const parts = [], dir = []; let at = 0; for (const [name, text] of files) { const n = Buffer.from(name), raw = Buffer.from(text), c = deflateRawSync(raw), h = Buffer.alloc(30), d = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt16LE(n.length, 26); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(8, 10); d.writeUInt32LE(c.length, 20); d.writeUInt32LE(raw.length, 24); d.writeUInt16LE(n.length, 28); d.writeUInt32LE(at, 42); parts.push(h, n, c); dir.push(d, n); at += 30 + n.length + c.length; }
  const D = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(D.length, 12); e.writeUInt32LE(at, 16); return new File([...parts, D, e], 'export.zip');
}
const ALL = { nights: true, steps: true, heart: true, weights: true, workouts: true, walks: true }, state = o => ({ days: {}, bodyweight: [], workouts: [], ...o });
test('a Samsung export gives nights with stages, steps, heart rate, weight and runs', async () => {
  const r = await W.readFiles(samsung()), d = r.days.get('2026-06-02'); assert.equal(r.src, 'Samsung Health');
  assert.equal(d.sleep, 7.33); assert.equal(Z.clockOf(d.night.on), '23:10'); assert.equal(Z.clockOf(d.night.off), '06:40'); assert.deepEqual(d.night.st, [10, 90, 260, 90]); assert.equal(d.night.sg.length, 5); assert.deepEqual(d.night.sg[1], [3, 120, 90]); assert.equal(d.night.score, 82); assert.equal(d.night.nap, 30);
  assert.equal(d.steps, 9100, 'the joint row, not a sum'); assert.equal(d.nhr, 52); assert.equal(r.weights.get('2026-06-02'), 71.25);
  assert.equal(r.workouts.length, 2, 'gym sessions are left to Ledger'); const run = r.workouts.find(w => w.watch === 'run'); assert.equal(run.entries[0].sets[0].t, 1800); assert.equal(run.entries[0].sets[0].d, 5.01); assert.equal(run.date, '2026-06-02'); assert.match(run.note, /heart rate 151, 320 kcal/);
});
test('the same export in a zip reads the same, and other files are turned away', async () => {
  const z = zip(await Promise.all(samsung().map(async x => ['Samsung Health/' + x.name, await x.text()]))), a = await W.readFiles([z]), b = await W.readFiles(samsung()); assert.deepEqual([...a.days], [...b.days]);
  await assert.rejects(W.readFiles([f('notes.csv', 'a,b\n1,2')]), /did not recognise/); await assert.rejects(W.readFiles([new File(['nope'], 'x.zip')]), /could not be opened/);
});
test('a Garmin export gives nights, steps, resting heart rate and runs', async () => {
  const D = 'DI_CONNECT/', r = await W.readFiles([zip([[D + 'DI-Connect-Wellness/2026_sleepData.json', JSON.stringify([{ calendarDate: '2026-01-10', sleepStartTimestampGMT: '2026-01-09T23:00:00.0', sleepEndTimestampGMT: '2026-01-10T06:30:00.0', deepSleepSeconds: 5400, lightSleepSeconds: 14400, remSleepSeconds: 5400, awakeSleepSeconds: 1800, sleepScores: { overallScore: 77 } }])], [D + 'DI-Connect-Aggregator/UDSFile_a.json', JSON.stringify([{ calendarDate: 'Jan 10, 2026 12:00:00 AM', totalSteps: 11000, restingHeartRate: 48 }])], [D + 'DI-Connect-Wellness/2026_healthStatusData.json', JSON.stringify([{ calendarDate: '2026-01-10', metrics: [{ type: 'HRV', value: 58.4 }] }])], [D + 'DI-Connect-Fitness/me_0_summarizedActivities.json', JSON.stringify([{ summarizedActivitiesExport: [{ activityId: 5, activityType: 'running', startTimeGmt: 1768064400000, startTimeLocal: 1768064400000, duration: 1500000, distance: 500000, avgHr: 149 }] }])]])]);
  const d = r.days.get('2026-01-10'); assert.equal(d.sleep, 7); assert.deepEqual(d.night.st, [30, 90, 240, 90]); assert.equal(d.night.sg, undefined); assert.equal(d.steps, 11000); assert.equal(d.rhr, 48); assert.equal(d.hrv, 58); assert.equal(r.workouts[0].entries[0].sets[0].d, 5);
});
test('Health Connect records go through the same reading', () => {
  const t = Date.UTC(2026, 5, 1, 22), r = W.readBridge({ sleep: [{ s: t, e: t + 8 * 36e5, off: 60, st: [[2, t, t + 6 * 36e5], [3, t + 6 * 36e5, t + 8 * 36e5]], hr: 51.6 }], steps: [['2026-06-02', 7000]], rhr: [], ex: [{ id: 'x', type: 'RUNNING_TREADMILL', s: t - 36e5, e: t, off: 60, km: 8, app: 'Garmin Connect' }] }); const d = r.days.get('2026-06-02'); assert.equal(d.sleep, 8); assert.equal(d.nhr, 52); assert.equal(r.workouts[0].name, 'Running (Treadmill)');
});
test('what was typed in by hand stays, a second import adds nothing, and it can all be taken out', async () => {
  const r = await W.readFiles(samsung()), hand = { '2026-06-02': { date: '2026-06-02', sleep: 6, water: 1500 } }, a = W.plan(state({ days: hand }), r, ALL); assert.equal(a.n.nights, 0); assert.equal(a.kept, 1); assert.equal(a.days[0].sleep, 6); assert.equal(a.days[0].steps, 9100);
  assert.equal(W.plan(state({ days: hand }), r, ALL, true).days[0].sleep, 7.33); const s = state({ days: { '2026-06-02': a.days[0] }, bodyweight: a.bodyweight, workouts: a.workouts }), again = W.plan(s, r, ALL); assert.equal(again.total, 0);
  const own = { id: 'mine', date: '2026-06-02', entries: [{ ex: 'running (outdoor)', sets: [] }] }; assert.equal(W.plan(state({ workouts: [own] }), r, ALL).n.workouts, 0, 'a run already logged is not doubled');
  const w = W.without(s); assert.deepEqual(w.days, [{ date: '2026-06-02', sleep: 6, water: 1500 }]); assert.equal(w.drop.length, 2); assert.equal(w.bodyweight.length, 0);
});
test('a broken night is one night, with the gap counted as awake', () => {
  const D = Date.UTC(2026, 0, 5), h = 36e5, n = W.nights([{ s: D + 22 * h, e: D + 25 * h, st: [[2, D + 22 * h, D + 25 * h]] }, { s: D + 26 * h, e: D + 30 * h, st: [[3, D + 26 * h, D + 30 * h]] }]).get('2026-01-06'); assert.equal(n.sleep, 7); assert.equal(n.night.st[0], 60); assert.deepEqual(n.night.sg.map(s => s[0]), [2, 0, 3]);
});
test('sleep habits and short nights', () => {
  const days = {}; for (let i = 1; i <= 20; i++) { const d = `2026-01-${String(i).padStart(2, '0')}`; days[d] = { date: d, sleep: 7.5, night: { on: i % 2 ? -60 : -30, off: 420, st: [20, 90, 240, 100] }, nhr: 50 }; } const h = Z.habits(Object.values(days)); assert.equal(Z.clockOf(h.bed), '23:15'); assert.equal(Math.round(h.spread), 15); assert.equal(Z.steady(h.spread), 'Very steady');
  days['2026-01-21'] = { date: '2026-01-21', sleep: 5, nhr: 58 }; assert.equal(Z.shortNight(days, '2026-01-21').usual, 7.5); assert.equal(Z.shortNight(days, '2026-01-20'), null); const H = Z.heart(days, '2026-01-01', '2026-01-21'); assert.equal(H.name, 'Heart rate asleep'); assert.equal(H.usual, 50); assert.equal(H.last.v, 58);
});
test('printed nutrition is read from the usual layouts', () => {
  const N = L.readNutrition; assert.deepEqual(N('Per serving: 450kcal, 12g fat (3g saturates), 50g carbs (8g sugars), 6g fibre, 30g protein, 1.2g salt').per, [450, 12, 3, 50, 8, 6, 30, 1.2]);
  assert.deepEqual(N('kcal 432\nfat 12g\nsaturates 3g\ncarbs 50g\nsugars 8g\nfibre 6g\nprotein 30g\nsalt 1.2g').per, [432, 12, 3, 50, 8, 6, 30, 1.2]); assert.deepEqual(N('Calories: 520 | Protein: 41g | Carbohydrates: 44g | Fat: 19g | Saturated Fat: 6g').per, [520, 19, 6, 44, null, null, 41, null]);
  const two = N('Typical values per 100g per serving (40g)\nEnergy 1571kJ 628kJ\n373kcal 149kcal\nFat 8.0g 3.2g\nof which saturates 1.5g 0.6g\nCarbohydrate 60g 24g\nof which sugars 1.1g 0.4g\nFibre 9g 3.6g\nProtein 11g 4.4g\nSalt 0.5g 0.2g'); assert.equal(two.per[0], 149); assert.equal(two.per100[0], 373); assert.equal(two.per100[6], 11); assert.equal(two.g, 40); assert.equal(N('Heat the oil for 10 minutes'), null);
});
test('a pasted recipe splits into its parts', () => {
  const r = L.readRecipe('Easy chicken curry\nServes 4\nPrep: 10 mins\nIngredients\n2 tbsp oil\n1 onion, sliced\nsalt\n400g can chopped tomatoes\nMethod\n1. Heat the oil.\n2. Fry the onion for 10 minutes\nuntil soft.\nNutrition per serving\nkcal 354, fat 16g, protein 30g');
  assert.equal(r.name, 'Easy chicken curry'); assert.equal(r.portions, 4); assert.equal(r.ingredients.length, 4); assert.equal(r.steps.length, 2); assert.deepEqual(r.nutrition.per, [354, 16, null, null, null, null, 30, null]);
});
test('an answer from Claude is checked before it is used', () => {
  assert.equal(L.fromClaude({ kind: 'none' }), null); assert.equal(L.fromClaude('hello'), null); const r = L.fromClaude({ kind: 'recipe', name: 'Stew', portions: 4, nutrition: { basis: 'whole', kcal: 2000, protein: '120', fat: -4, salt: 'lots' }, ingredients: ['400g beef', 7], steps: ['Cook'] });
  assert.deepEqual(r.ingredients, ['400g beef']); assert.deepEqual(L.perPortion(r.nutrition, 4), [500, null, null, null, null, null, 30, null]); assert.equal(L.perPortion({ basis: '100g', per: [100] }, 4, null), null); assert.deepEqual(L.perPortion({ basis: '100g', per: [100, null] }, 4, 350), [350, null]);
});
test('tins and multipacks are added up', () => { const T = L.tidyIng; assert.equal(T('2 x 400g tins of kidney beans'), '800g tinned kidney beans'); assert.equal(T('400g tin chopped tomatoes'), '400g tinned chopped tomatoes'); assert.equal(T('4 x 125g salmon fillets'), '500g salmon fillets'); assert.equal(T('1 tbsp oil'), '1 tbsp oil'); });
test('recipe ingredients are matched as bought, not as cooked', async () => {
  const { split, resolve } = await import('../js/lib/say.js'), { genericFood, fold } = await import('../js/lib/food.js'), fs = await import('node:fs'); const list = JSON.parse(fs.readFileSync(new URL('../data/food/generic.json', import.meta.url))).map(genericFood).map(f => ({ ...f, k: fold(f.name + ' ' + (f.full || '')) })), map = new Map(list.map(f => [f.id, f]));
  const get = t => resolve(split(L.tidyIng(t), true)[0], { list, map, raw: true }), kcal = t => { const r = get(t); return r.f.per[0] * r.g / 100; };
  for (const [t, a, b] of [['200g red lentils', 600, 650], ['250g dried spaghetti', 830, 900], ['300g white rice', 1000, 1100], ['2 x 400g tins of kidney beans', 440, 520], ['500ml chicken stock', 30, 80], ['1 vegetable stock cube', 5, 30], ['200g cooked rice', 220, 340]]) assert.ok(kcal(t) >= a && kcal(t) <= b, `${t}: ${kcal(t)}`);
  for (const t of ['1 tsp ground cumin', 'salt and pepper', '2 bay leaves']) assert.ok(get(t).skip, t);
});
test('the same run from a file and from Health Connect is added once', () => {
  const j = { ex: [{ id: 'a', type: 'running', s: Date.UTC(2026, 5, 1, 7), e: Date.UTC(2026, 5, 1, 7, 30), off: 60, secs: 1800, km: 5 }, { id: 'b', type: 'running', s: Date.UTC(2026, 5, 1, 7, 1), e: Date.UTC(2026, 5, 1, 7, 30), off: 60, secs: 1740, km: 5 }] }, st = { days: {}, bodyweight: [], workouts: [] }, want = { workouts: true };
  const one = W.plan(st, W.readBridge(j), want); assert.equal(one.workouts.length, 1); assert.equal(W.plan({ ...st, workouts: one.workouts.map(w => ({ ...w, id: 'wt-s9' })) }, W.readBridge(j), want).workouts.length, 0);
});
