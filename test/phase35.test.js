// Version 3.5: runs from the watch, missed weeks, the 5 km test and simulations side by side.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../js/lib/events.js'; import * as M from '../js/lib/sims.js'; import { fromWatch, settle } from '../js/lib/wrist.js'; import { library } from '../js/lib/muscles.js'; import { buildIndex } from '../js/lib/stats.js'; import { plan as bring } from '../js/lib/watch.js'; import { sample } from '../js/lib/sample.js'; import { addDays } from '../js/lib/dates.js';
const start = '2026-11-16', ctx = { exercises: library(), index: buildIndex([]), now: start }, KIT = ['barbell', 'dumbbell', 'cable', 'machine', 'bar', 'bench', 'cardio'];
const plan = (id = 'hyrox', o = {}) => ({ id: 'p', on: true, ...E.makeEvent({ id, start, date: addDays(start, 83), on7: E.daysFor(5), level: 'some', kit: KIT, easyOn: [], gear: ['ski', 'sled', 'row', 'bag', 'ball'], div: 'men', goal: 5700, ...o }, ctx) });
const done = (p, a, o = {}) => ({ id: `${a.w}-${a.d}`, date: a.date, start: 1, end: 2, plan: { id: 'p', w: a.w, d: a.d }, entries: [], ...o });
const upto = (p, n) => E.agenda(p).filter(a => a.w < n && a.d < p.on7.length).map(a => done(p, a));
const work = (p, w) => p.keys.map((_, d) => { const s = E.sess(p, w, d); return [s.type, s.mins, s.seq ?? s.steps?.length]; });
test('a missed week is noticed once, and only while this week is empty', () => {
  const p = plan(), now = addDays(start, 35), l = upto(p, 4), m = E.missedWeek(p, l, now); assert.deepEqual([m.w, m.n, m.did], [5, 1, 0]); assert.equal(E.missedWeek(p, upto(p, 5), now), null); assert.equal(E.missedWeek(p, upto(p, 3), now).n, 2);
  const a = E.agenda(p).find(x => x.w === 5); assert.equal(E.missedWeek(p, [...l, done(p, a)], now), null); for (const how of ['on', 'ease', 'back']) assert.equal(E.missedWeek(E.afterMiss(p, m, how), l, now), null, how); assert.equal(E.missedWeek(p, [], addDays(start, 77)), null); assert.equal(E.missedWeek({ ...p, on: false }, l, now), null);
});
test('going back repeats the work, keeps the date and leaves the taper alone', () => {
  for (const id of ['hyrox', 'e10k', 'half']) { const p = plan(id), q = E.afterMiss(p, { w: 5, n: 1 }, 'back'); for (let w = 0; w < 5; w++) assert.deepEqual(work(q, w), work(p, w)); const last = p.weeks - 1; assert.deepEqual(work(q, last), work(p, last)); assert.equal(E.phaseOf(q, last), 'taper'); assert.equal(E.phaseOf(q, 5), E.phaseOf(p, 4)); const run = p.keys.findIndex((_, d) => E.sess(p, 4, d).kind !== 'lift'); assert.equal(E.sess(q, 5, run).type, E.sess(p, 4, run).type); assert.equal(q.date, p.date); }
});
test('an easier week is no longer than the week it replaces', () => { for (const id of ['hyrox', 'e10k', 'half']) { const p = plan(id), w = [4, 5, 6].find(x => !E.easyAt(p, x)), q = E.afterMiss(p, { w, n: 1 }, 'ease'), sum = x => p.keys.reduce((a, _, d) => { const s = E.sess(x, w, d); return a + (s.kind === 'lift' ? 0 : s.mins); }, 0); assert.ok(E.easyAt(q, w)); assert.ok(sum(q) < sum(p), `${id} ${sum(q)} ${sum(p)}`); } });
test('the 5 km test is found, timed and asked about once', () => {
  const p = plan('e10k'), a = E.agenda(p).find(x => x.d < p.keys.length && E.sess(p, x.w, x.d).type === 'test'), W = o => done(p, a, o); assert.ok(a); assert.equal(E.tested(p, [W({ test: 1500 })]).t, 1500); assert.equal(E.tested({ ...p, opts: { ...p.opts, t5w: `${a.w}-${a.d}` } }, [W({ test: 1500 })]), null);
  assert.equal(E.testTime(W({ run: { parts: [{ k: 'E', s: 700, m: 2000 }, { k: 'F', s: 1530, m: 5100 }] } })), 1500); assert.equal(E.testTime(W({ entries: [{ sets: [{ t: 1500, d: 5 }] }] })), 1500); assert.equal(E.testTime(W({ entries: [{ sets: [{ t: 3000, d: 9 }] }] })), null); assert.equal(E.testTime(W({ test: 200 })), null);
});
const simW = (id, date, k) => ({ id, date, name: 'Race simulation', start: 0, end: 24e5, entries: [{ ex: 'running (outdoor)', sets: [{ t: 300 * k, d: 1 }, { t: 160 * k, d: .5 }] }, ...E.STATIONS.slice(0, 3).map(s => ({ ex: s.ex, sets: [{ t: s.avg * k, ...(s.d ? { d: s.d } : { r: s.r }) }] }))] });
test('simulations give a likely finish that falls as they get quicker', () => {
  const o = M.overview([simW('b', '2026-12-01', 1), simW('a', '2026-11-20', 1.2)], 5700); assert.equal(o.l.length, 2); assert.equal(o.l[0].id, 'a'); assert.ok(o.line[1].v < o.line[0].v); assert.ok(o.finish > 3600 && o.finish < 9000); assert.equal(o.left.length, 5); assert.equal(o.run.last, Math.round((300 + 320) / 2)); assert.equal(M.overview([]), null); assert.equal(M.simOf({ ...simW('c', '2026-12-01', 1), entries: simW('c', '', 1).entries.slice(0, 2) }), null);
});
const rec = (o = {}) => ({ id: 'w1790000000000', kind: 'run', start: 1790000000000, end: 1790001800000, secs: 1800, m: 5000, hr: Array.from({ length: 60 }, (_, i) => [i * 30, 140 + i % 9]).flat(), d: Array.from({ length: 61 }, (_, i) => [i * 30, i * 83.3]).flat(), steps: 4900, ...o });
test('a watch recording becomes one workout, and nonsense becomes nothing', () => {
  const w = fromWatch(rec()); assert.equal(w.entries[0].sets[0].d, 5); assert.ok(w.pulse.top >= 148); assert.equal(w.run.steps, 4900); for (const bad of [null, {}, rec({ id: 'x' }), rec({ kind: 'nap' }), rec({ end: 1 }), rec({ secs: 5 })]) assert.equal(fromWatch(bad), null);
  const S = { workouts: [], plans: [], active: null }; assert.equal(settle(w, S).is, 'new'); assert.equal(settle(w, { ...S, workouts: [w] }).is, 'had'); assert.deepEqual(settle(w, { ...S, workouts: [{ ...w, id: 'wt-1' }] }).old, ['wt-1']); assert.equal(settle(w, { ...S, workouts: [{ ...w, id: 'mine', run: undefined }] }).is, 'join');
});
test('a copy of a watch recording that arrives later from Samsung Health is not a second workout', () => {
  const want = { nights: 1, steps: 1, heart: 1, signs: 1, weights: 1, workouts: 1, walks: 1 }, state = w => ({ days: {}, bodyweight: [], workouts: w }), copy = (w, x, o = {}) => ({ id: 'wt-9', date: w.date, start: w.start + 9000, end: w.end + 4000, name: 'Run', watch: 'run', entries: [{ id: 'q', ex: x, sets: [{ w: 0, r: 0, t: 1800, d: 5 }] }], ...o });
  const run = fromWatch(rec()), gym = fromWatch(rec({ kind: 'gym', m: 0, d: [], hr: [] })), from = (w, c) => bring(state(w), { src: 'x', days: [], weights: [], workouts: [c] }, want).workouts; assert.equal(from([], copy(run, 'running (outdoor)')).length, 1);
  assert.equal(from([run], copy(run, 'running (outdoor)')).length, 0); assert.equal(from([gym], copy(gym, 'weights')).length, 0); const later = from([run], copy(run, 'running (outdoor)', { pulse: { c: [1, 2, 3], step: 60, top: 3 } })); assert.ok(later.every(w => w.id === run.id && w.pulse.top === run.pulse.top));
});
test('made-up runs in the tour agree with their own maps', () => { for (const w of sample({}).workouts.filter(w => w.track)) assert.ok(Math.abs(w.track.km / w.entries[0].sets[0].d - 1) < .03, `${w.track.km} ${w.entries[0].sets[0].d}`); });
