import test from 'node:test'; import assert from 'node:assert/strict';
import { settleFelt, about, lately } from '../js/lib/felt.js';
import { trend, bodyScore, trainScore, sleepScore, four, past, stands, along } from '../js/lib/scores.js';
import { taps, runToday, pacesFor, widgets } from '../js/lib/widget.js';
import { fromWatch, details } from '../js/lib/wrist.js';
import { addDays } from '../js/lib/dates.js';
import { outgoing } from '../js/lib/health.js';
const now = '2026-12-31', D = n => addDays(now, n), S = o => ({ days: {}, workouts: [], bodyweight: [], plans: [], diary: {}, routines: [], exercises: [], profile: { sleep: 8, water: 2000, glass: 250, steps: 8000, body: {} }, ...o });
const gym = (d, o) => ({ id: 'x' + d, date: d, start: Date.parse(d + 'T10:00Z'), end: Date.parse(d + 'T11:00Z'), entries: [{ ex: 'barbell bench press', sets: [{ w: 60, r: 8 }, { w: 60, r: 8 }] }], ...o });
/** A reading every `gap` days, moving by `m` a month from v. */
const body = (gap, o) => { const days = {}, bodyweight = []; for (let n = -40; n <= 0; n += gap) { const k = (n + 40) / 28; days[D(n)] = { date: D(n), fat: 24 + o.fat * k, smm: 34 + o.smm * k }; bodyweight.push({ date: D(n), v: 80 + o.kg * k }); } return { days, bodyweight }; };

test('how hard it was finds its workout, or waits for it', () => {
  const run = { id: 'wr-1790000000000', date: now, start: 1790000000000, end: 1790001800000, entries: [] }, list = [{ id: 'w1790000000000', v: 2, date: now }, { id: 'w1790000000000', v: 4, date: now }, { id: 'g1790000009999', v: 3, date: now }, { id: 'd1790000000001', v: 3, date: D(-5) }];
  const r = settleFelt(list, [run], now); assert.deepEqual(r.put.map(w => [w.id, w.felt]), [['wr-1790000000000', 4], ['wr-1790000000000', 3]].slice(0, 1).map(x => [x[0], 3])); assert.equal(r.wait.length, 0);
  const none = settleFelt(list, [], now); assert.equal(none.put.length, 0); assert.deepEqual(none.wait.map(t => [t.id[0], t.v]), [['w', 4], ['g', 3]]);
  assert.equal(about({ id: 'w1790000060000' }, [{ ...run, id: 'mine' }]).id, 'mine', 'folded into the phone’s own record of it'); assert.equal(about({ id: 'd1790000060000' }, [run]), null);
  assert.equal(settleFelt([{ id: 'w1790000000000', v: 0, date: now }], [{ ...run, felt: 3 }], now).put[0].felt, undefined);
  assert.equal(lately([gym(D(-1), { felt: 4 }), gym(D(-2), { felt: 5 })], now), null); assert.equal(lately([1, 2, 3].map(i => gym(D(-i), { felt: 4 })), now).v, 4);
});
test('taps for mood and effort are let in, and odd ones are not', () => {
  const r = taps([{ k: 'mood', v: 4, date: now }, { k: 'mood', v: 9, date: now }, { k: 'mood', v: 0, date: D(-1) }, { k: 'felt', id: 'w1790000000000', v: 5, date: now }, { k: 'felt', id: 'zz', v: 5, date: now }, { k: 'felt', id: 'g1790000000000', v: 7, date: now }], now);
  assert.deepEqual(r.moods, [[now, 4], [D(-1), 0]]); assert.deepEqual(r.felt, [{ id: 'w1790000000000', v: 5, date: now }]);
});
test('paces for the watch come from recent runs, and nothing is made up without one', () => {
  const run = { id: 'r', date: D(-10), start: 1, end: 2, entries: [{ ex: 'running (outdoor)', sets: [{ d: 5, t: 1500 }] }] }, s = S({ workouts: [run] });
  const p = pacesFor(s, now); assert.deepEqual(p.F, [288, 300]); assert.ok(p.E[0] > p.S[1]); assert.equal(pacesFor(S(), now), null); assert.deepEqual(pacesFor(S(), now, { opts: { t5: 1500 } }), p);
  const w = widgets({ ...s, days: { [now]: { date: now, mood: 4 } } }, now, { title: () => 'x', muscles: [] }); assert.equal(JSON.stringify(w).includes('"paces":[{"n":"Easy"'), true); assert.equal(JSON.stringify(w).includes('"mood":4'), true); assert.equal(runToday(s, now), null);
});
test('time on pace comes back from the watch', () => {
  const j = { id: 'w1790000000000', kind: 'run', start: 1790000000000, end: 1790001800000, secs: 1800, m: 5000, pace: { ok: 900, all: 1500, p: [325, 340] } }, w = fromWatch(j); assert.deepEqual(w.run.pace, { ok: 900, all: 1500, p: [325, 340] });
  const d = Object.fromEntries(details(w).map(x => [x[0], x[1]])); assert.equal(d['Time on pace'], '60%'); assert.equal(d['Pace you aimed for'], '5:25 to 5:40'); assert.equal(fromWatch({ ...j, pace: { ok: 9000, all: 1500 } }).run.pace, undefined);
  assert.equal(outgoing(S({ workouts: [w] }), { workouts: true }, '2026-01-01', j.end + 1000).length, 1, 'a run from Ledger on the watch is sent on');
});
test('a trend takes no notice of one odd scan', () => {
  const l = [-35, -28, -21, -14, -7, 0].map((n, i) => ({ date: D(n), v: 24 - i * .25 })); assert.ok(Math.abs(trend(l, now).d + 1) < .01); const odd = l.map((x, i) => i === 5 ? { ...x, v: 29 } : x); assert.ok(trend(odd, now).d < -.4, String(trend(odd, now).d));
  assert.equal(trend(l.slice(-2), now), null); assert.equal(trend(l.slice(-3).map((x, i) => ({ ...x, date: D(-i) })).reverse(), now), null, 'three days running say nothing about a month'); assert.equal(trend(l, D(30)), null, 'too old');
});
test('the body score follows the aim, and never how much there is', () => {
  const g = (goal, o, b) => bodyScore(S({ ...body(7, o), profile: { body: { cm: 178, born: 1988, goal, ...b } } }), now);
  const cut = { fat: -1, smm: 0, kg: -1.6 }; assert.ok(g('lose', cut).v >= 90); assert.ok(g('gain', cut).v < 75); assert.ok(g('lose', { fat: 1.5, smm: -1, kg: 2 }).v < 30); assert.ok(g('keep', { fat: 0, smm: 0, kg: 0 }).v >= 90); assert.ok(g('gain', { fat: .3, smm: .3, kg: 1 }).v >= 85);
  assert.ok(g('lose', { fat: -2, smm: -1.2, kg: -6 }).v < g('lose', cut).v, 'faster is not better'); assert.deepEqual(g('lose', cut).list.map(p => p.k), ['fat', 'smm', 'kg']);
  assert.equal(g('lose', cut, { care: true }).stop, 'care'); assert.equal(g('lose', cut, { born: 2011 }).stop, 'young'); assert.equal(g('lose', cut, { cm: 215 }).stop, 'low'); assert.deepEqual(bodyScore(S(), now).need, ['fat', 'smm', 'kg']);
  const light = S({ ...body(7, cut), profile: { body: { cm: 200, born: 1988, goal: 'lose' } } }); light.bodyweight.forEach(b => { b.v -= 2; }); assert.equal(bodyScore(light, now).goal, 'keep');
});
test('training counts both kinds and keeping it up', () => {
  const busy = S({ workouts: Array.from({ length: 24 }, (_, i) => gym(D(-i * 2))) }), t = trainScore(busy, now); assert.ok(t.v >= 80, String(t.v)); assert.equal(t.list.find(p => p.k === 'regular').text, '4 of 4 weeks'); assert.equal(trainScore(S(), now), null);
  const hard = trainScore({ ...busy, workouts: busy.workouts.map(w => ({ ...w, felt: 5 })) }, now); assert.ok(hard.v < t.v); assert.ok(hard.list.some(p => p.k === 'felt')); assert.ok(trainScore(S({ workouts: [gym(D(-20))] }), now).v < 40);
});
test('the four stand together', () => {
  const days = {}; for (let n = -20; n <= 0; n++) days[D(n)] = { date: D(n), sleep: 5, rhr: 55 }; const s = S({ days, workouts: Array.from({ length: 24 }, (_, i) => gym(D(-i * 2))) }), f = four(s, now);
  assert.ok(f.sleep.v < 40); assert.equal(f.sleep.list.length, 1); assert.ok(f.energy); assert.equal(stands(f).k, 'sleep'); assert.equal(past(s, 'sleep', now).length, 14); assert.equal(past(s, 'body', now).length, 12); assert.equal(past(s, 'train', now).at(-1).v, trainScore(s, now, undefined, true).v); assert.equal(stands({ sleep: f.sleep }), null);
  assert.equal(sleepScore(s, D(-50)), null); assert.equal(along(5, [[0, 0], [10, 1]]), .5);
});
