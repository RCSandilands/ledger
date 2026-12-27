import test from 'node:test'; import assert from 'node:assert/strict';
import { tell, findLift, eaten } from '../js/lib/tell.js';
import { period, dayIn, before } from '../js/lib/when.js';
import { read, answer } from '../js/lib/ask.js';
import { left, level, lastCall, mgIn, doses, onSleep, bedtime } from '../js/lib/caffeine.js';
import { stand, weightStop, nowAt } from '../js/lib/goals.js';
import { library } from '../js/lib/muscles.js';
import { addDays } from '../js/lib/dates.js';
const now = '2026-12-27', list = library(), t = (s, o) => tell(s, { now, list, ...o }), sets = s => { const a = t(s).acts[0]; return a && [a.name, ...a.sets.map(x => `${x.w ?? ''}x${x.r}`)].join(' '); };
test('lifts are read however they are written', () => {
  const five = 'Flat Barbell Bench Press 80x5 80x5 80x5';
  for (const s of ['bench 80 for 5, 5, 5', 'bench press 80kg 3x5', 'bench 3x5 at 80', 'Bench 80 5 5 5', 'did 3 sets of 5 bench at 80kg', 'bench 80kg x 5 x 3']) assert.equal(sets(s), five, s);
  assert.equal(sets('squat 142.5x3'), 'Barbell Squat 142.5x3'); assert.equal(sets('pull ups 10, 8, 8'), 'Pull Up x10 x8 x8'); assert.equal(sets('20 press ups'), 'Push Ups x20'); assert.equal(sets('deadlift 180 for 3'), 'Deadlift 180x3'); assert.equal(sets('rdl 100 for 8 and 8'), 'Romanian Deadlift 100x8 100x8');
  assert.deepEqual(t('bench 80x5, squat 120x5').acts.map(a => a.name), ['Flat Barbell Bench Press', 'Barbell Squat']); assert.equal(findLift('bench', list, id => id === 'incline barbell bench press' ? 9 : 0).name, 'Incline Barbell Bench Press');
});
test('the body, runs and several things at once', () => {
  assert.deepEqual(t('weighed 74.2').acts, [{ k: 'kg', v: 74.2 }]); assert.equal(Math.round(t('weight 11 st 9').acts[0].v), 70); assert.equal(Math.round(t('weigh 11 st 9 lb').acts[0].v), 74);
  assert.deepEqual(t('slept 7 and a half hours').acts, [{ k: 'sleep', v: 7.5 }]); assert.deepEqual(t('slept 6h 45m').acts, [{ k: 'sleep', v: 6.75 }]); assert.deepEqual(t('8 hours sleep').acts, [{ k: 'sleep', v: 8 }]);
  assert.deepEqual(t('9,400 steps').acts, [{ k: 'steps', v: 9400 }]); assert.deepEqual(t('10k steps').acts, [{ k: 'steps', v: 10000 }]); assert.deepEqual(t('a pint of water').acts, [{ k: 'water', v: 568 }]); assert.deepEqual(t('500ml water').acts, [{ k: 'water', v: 500 }]); assert.deepEqual(t('feeling great').acts, [{ k: 'mood', v: 5 }]);
  assert.deepEqual(t('ran 5k in 28:30').acts[0].sets, [{ d: 5, t: 1710 }]); assert.deepEqual(t('cycled 20 km in 1 hour 5 minutes').acts[0].sets, [{ d: 20, t: 3900 }]); assert.deepEqual(t('walked 3 miles').acts[0].sets, [{ d: 4.83 }]); assert.deepEqual(t('swam 800m').acts[0].sets, [{ d: .8 }]);
  const m = t('yesterday slept 7 hours, 8000 steps and weighed 74.2kg'); assert.equal(m.date, '2026-12-26'); assert.deepEqual(m.acts.map(a => a.k).sort(), ['kg', 'sleep', 'steps']); assert.equal(m.rest, '');
});
test('food is left over with its time, and searches are left alone', () => {
  const c = t('2 coffees at 3pm'); assert.equal(c.clock, 900); assert.equal(c.rest, '2 coffees'); assert.ok(eaten(c.rest)); assert.ok(eaten('had toast for breakfast'));
  for (const s of ['bench', 'sleep', 'water', 'couch to 5k', 'squat', '5x5', 'running', 'body fat', 'chicken curry', 'week 3', 'hyrox', '2026']) assert.deepEqual(t(s).acts, [], s); assert.ok(!eaten('chicken curry'));
});
test('stretches of time in plain words', () => {
  const p = s => { const x = period(s, now); return x && [x.from, x.to]; };
  assert.deepEqual(p('last month'), ['2026-11-01', '2026-11-30']); assert.deepEqual(p('this week'), ['2026-12-21', now]); assert.deepEqual(p('in march'), ['2026-03-01', '2026-03-31']); assert.deepEqual(p('in march 2024'), ['2024-03-01', '2024-03-31']); assert.deepEqual(p('last 2 weeks'), ['2026-12-14', now]); assert.deepEqual(p('in 2025'), ['2025-01-01', '2025-12-31']); assert.deepEqual(p('since september'), ['2026-09-01', now]); assert.deepEqual(p('last year'), ['2025-01-01', '2025-12-31']); assert.equal(p('may i squat'), null); assert.deepEqual(p('the past 3 months'), ['2026-09-28', now]);
  assert.equal(dayIn('on monday', now).date, '2026-12-21'); assert.equal(dayIn('on sunday', now).date, '2026-12-20'); assert.equal(dayIn('3 march', now).date, '2026-03-03'); assert.equal(dayIn('31 feb', now), null);
  assert.deepEqual([before(period('last month', now)).from, before(period('last month', now)).to], ['2026-10-01', '2026-10-31']); assert.equal(before(period('this month', now)).to, '2026-11-27');
});
const days = {}; for (let i = 0; i < 400; i++) { const d = addDays(now, -i); days[d] = { date: d, sleep: d.slice(0, 7) === '2026-11' ? 7 : 8, steps: i === 40 ? 30000 : 9000 }; }
const run = (d, km) => ({ id: 'r' + d, date: d, start: 0, end: 18e5, entries: [{ ex: 'running (outdoor)', sets: [{ d: km, t: km * 330 }] }] }), lift = (d, w, r) => ({ id: 'l' + d, date: d, entries: [{ ex: 'barbell squat', sets: [{ w: 60, r: 8, warm: true }, { w, r }] }] });
const S = { days, diary: {}, bodyweight: [], measures: [], workouts: [run('2026-12-20', 10), run('2026-12-10', 5), run('2026-11-10', 8), lift('2026-12-22', 140, 3), lift('2026-10-01', 150, 2), lift('2025-10-01', 130, 5)] }, M = new Map(list.map(e => [e.id, e])), ask = s => { const q = read(s, { now, list, times: () => 0 }); return q && answer(q, S, M, now); };
test('questions get the right figure', () => {
  let a = ask('how did I sleep last month?'); assert.equal(a.v, 7); assert.equal(a.was.v, 8); assert.equal(a.chart.rows.length, 30); a = ask('how far did i run in december'); assert.equal(a.v, 15); assert.equal(a.op, 'sum');
  a = ask('when did I last squat'); assert.equal(a.date, '2026-12-22'); assert.equal(a.ago, 5); a = ask('best squat'); assert.equal(a.v, 150); assert.equal(a.row.set.r, 2); a = ask('heaviest squat last year'); assert.equal(a.v, 130); a = ask('most steps ever'); assert.equal(a.v, 30000); assert.equal(a.row.date, addDays(now, -40));
  a = ask('how many times did I train this month'); assert.equal(a.v, 3); a = ask('how many days over 10k steps this year'); assert.equal(a.v, 1); a = ask('sleep last month vs this month'); assert.equal(a.v, 7); assert.equal(a.was.v, 8); a = ask('how many runs this year'); assert.equal(a.v, 3); assert.equal(ask('longest run').v, 10);
  assert.ok(ask('how did i sleep in 2019').none); assert.equal(ask('which day do I train most').week.length, 7); for (const s of ['sleep', 'best chest exercises', 'what should i train', 'my plan', 'running plan', 'hyrox']) assert.ok(!read(s, { now, list, times: () => 0 }) || !['best chest exercises', 'my plan', 'running plan', 'sleep', 'hyrox'].includes(s), s);
});
test('caffeine halves on time, stacks up and counts the diary', () => {
  assert.equal(left(100, 0, 5), 0); const a = left(100, 180, 5), b = left(100, 480, 5); assert.ok(Math.abs(b / a - .5) < .01); assert.ok(Math.max(...[30, 45, 60, 90].map(m => left(100, m, 5))) < 100);
  assert.equal(mgIn({ name: 'Tea with semi-skimmed milk', per: [7] }, 260), 75); assert.equal(mgIn({ name: 'Diet cola', per: [0] }, 330), 40); for (const n of ['Decaf coffee', 'Coffee cake', 'Coffee, powder, instant', 'Tea, herbal, infusion', 'Colander', 'Steak']) assert.equal(mgIn({ name: n, per: [50] }, 200), 0, n);
  const C = { days: { [now]: { date: now, caf: [{ id: 'a', at: 540, mg: 100, n: 'Instant coffee' }] } }, diary: {} }; assert.equal(doses(C, now).length, 1); assert.ok(level(C, now, 1380) < 30 && level(C, now, 1380) > 5); assert.ok(level(C, addDays(now, 1), 540) > 0);
  const l = lastCall(C, now, 100, 1380); assert.ok(l > 600 && l < 1200); const full = { ...C, days: { [now]: { caf: [{ at: 1200, mg: 200 }] } } }; assert.equal(lastCall(full, now, 100, 1380), null); assert.deepEqual(bedtime({}, now), { at: 1380, known: false });
  const dd = {}; for (let i = 0; i < 40; i++) { const d = addDays(now, -i); dd[d] = { date: d, sleep: (i % 2 ? 7.5 : 6.5) + (i % 3) * .05, caf: [{ at: i % 2 ? 1200 : 480, mg: 150 }] }; } const o = onSleep({ days: dd, diary: {} }, now); assert.ok(o.ready && o.clear && o.a < o.b); assert.equal(onSleep(C, now).ready, false);
});
test('goals know where they stand', () => {
  let g = { k: 'run', to: 100, from: '2026-12-01', by: '2026-12-31' }, s = stand(g, S, M, now); assert.equal(s.v, 15); assert.equal(s.on, false); assert.ok(s.need > 0); g = { k: 'lift', ex: 'barbell squat', start: 130, to: 150, from: '2025-10-02', by: '2027-01-01' }; s = stand(g, S, M, now); assert.equal(s.done, '2026-10-01'); assert.equal(s.f, 1);
  s = stand({ k: 'steps', to: 8000, from: '2026-11-01' }, S, M, now); assert.ok(s.done && s.on); const B = { ...S, bodyweight: Array.from({ length: 30 }, (_, i) => ({ date: addDays(now, i * 2 - 58), v: 80 - i * .1 })) }; s = stand({ k: 'kg', start: 80, to: 75, from: addDays(now, -58), by: addDays(now, 60) }, B, M, now); assert.ok(s.f > .4 && s.f < .7); assert.ok(s.due > now); assert.equal(s.on, true); assert.ok(nowAt('kg', null, B, M, now) < 78);
  assert.match(weightStop({ start: 60, to: 45, weeks: 40, cm: 170 }), /healthy range/); assert.match(weightStop({ start: 80, to: 70, weeks: 6, cm: 180 }), /a week/); assert.equal(weightStop({ start: 80, to: 76, weeks: 12, cm: 180 }), null); assert.match(weightStop({ start: 80, to: 76, weeks: 12, care: true }), /midwife/);
});
test('a year so far goes with the same stretch of the year before', () => { const b = before(period('this year', now)); assert.deepEqual([b.from, b.to], ['2025-01-01', '2025-12-27']); assert.equal(before(period('last year', now)).name, 'in 2024'); });
