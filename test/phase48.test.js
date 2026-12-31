// What the watch can do by itself: gym sessions, drinks, weight and saunas, on their way there and back.
import test from 'node:test'; import assert from 'node:assert/strict';
import { taps, widgets } from '../js/lib/widget.js';
import { forWatch, fromGym } from '../js/lib/wrist.js';
import { parts, phase, skip, done } from '../js/lib/heat.js';
const X = { squat: { id: 'squat', name: 'Barbell squat', equip: 'barbell', category: 'Legs' }, curl: { id: 'curl', name: 'Dumbbell curl', equip: 'dumbbell', load: 'each', rest: 45 }, plank: { id: 'plank', name: 'Plank', equip: 'bodyweight' } }, o = { get: k => X[k], rest: 120, timed: s => !!(s.t && !s.r) };
const entries = [{ ex: 'squat', pair: true, rest: 150, sets: [{ w: 40, r: 5, warm: true }, { w: 80, r: 5 }] }, { ex: 'curl', sets: [{ w: 12.5, r: 10 }, { w: 12.5, r: 10 }] }, { ex: 'plank', sets: [{ w: 0, r: 0, t: 45 }] }, { ex: 'plank', sets: [] }];
const at = new Date(2026, 11, 30, 18, 0).getTime(), S = () => ({ workouts: [], plans: [{ id: 'p1' }] });
test('a session goes to the watch in few words, with nothing lost', () => {
  const g = forWatch('p-0-1', 'Lower body 1', 'Planned today', entries, o, { id: 'p1', w: 0, d: 1 }); assert.equal(g.items.length, 3); assert.deepEqual(g.items[0], { x: 'squat', n: 'Barbell squat', r: 150, st: 2.5, p: 1, s: [[40, 5, 0, 0, 1], [80, 5]] });
  assert.equal(g.items[1].r, 45); assert.equal(g.items[1].st, 1); assert.equal(g.items[1].ea, 1); assert.deepEqual(g.items[2].s, [[0, 0, 45]]); assert.equal(g.items[2].t, 1); assert.equal(forWatch('x', '', '', [], o), null);
});
const did = { id: 'g' + at, name: 'Lower body 1', plan: { id: 'p1', w: 0, d: 1 }, start: at, end: at + 36e5, items: [{ x: 'squat', p: 1, s: [[40, 5, 0, 0, 1], [82.5, 5]] }, { x: 'curl', s: [] }, { x: 'plank', s: [[0, 0, 50]] }] };
test('what was done on the watch comes back as a workout, once, and ticks off the plan', () => {
  const s = S(), { w, drop } = fromGym(did, s); assert.equal(w.date, '2026-12-30'); assert.deepEqual(w.plan, { id: 'p1', w: 0, d: 1 }); assert.equal(w.entries.length, 2); assert.deepEqual(w.entries[0].sets, [{ w: 40, r: 5, warm: true }, { w: 82.5, r: 5 }]); assert.equal(w.entries[1].sets[0].t, 50); assert.deepEqual(drop, []);
  s.workouts.push(w); assert.equal(fromGym(did, s), null); assert.equal(fromGym({ ...did, id: 'g' + (at + 1) }, s).w.plan, undefined);
});
test('a heart rate recording of the same hour is folded in', () => {
  const s = S(); s.workouts.push({ id: 'wr-1', wrist: 'gym', start: at + 5000, end: at + 35e5, pulse: { avg: 120 }, entries: [] }); const r = fromGym(did, s); assert.deepEqual(r.drop, ['wr-1']); assert.equal(r.w.pulse.avg, 120);
});
test('nonsense from the watch is not saved', () => { for (const j of [null, {}, { ...did, id: 'x' }, { ...did, end: at }, { ...did, items: [] }, { ...did, items: [{ x: 'squat', s: [['a', 'b']] }] }, { ...did, end: at + 9e8 }]) assert.equal(fromGym(j, S()), null); });
test('drinks, weight and saunas add up, and odd ones are dropped', () => {
  const now = '2026-12-30', night = new Date(2026, 11, 30, 1, 30).getTime(), r = taps([{ k: 'caf', id: 'filter', at, date: now }, { k: 'caf', id: 'filter', at: night, date: now }, { k: 'caf', id: 'filter', at, date: now, off: true }, { k: 'caf', id: '__proto__', at, date: now }, { k: 'kg', v: 80.44, at, date: now }, { k: 'kg', v: 4, at, date: now }, { k: 'heat', id: 'sauna', s: 1440, n: 2, at, hr: 141, date: now }, { k: 'heat', id: 'sauna', s: 5, n: 1, at, date: now }, { k: 'heat', id: 'constructor', s: 500, n: 1, at, date: now }, { k: 'gym', v: did, at, date: now }], now);
  assert.equal(r.caf.length, 3); assert.equal(r.caf[0][1].at, 1080); assert.equal(r.caf[1][0], '2026-12-29'); assert.equal(r.caf[1][1].at, 90); assert.equal(r.caf[2][2], true); assert.deepEqual(r.kgs, [[now, 80.4]]); assert.deepEqual(r.heat, [[now, { k: 'sauna', s: 1440, n: 2, at, hr: 141 }]]); assert.equal(r.gyms.length, 1);
});
test('the watch is told the usual drinks and how the last sauna went', () => {
  const w = widgets({ profile: { water: 2000, glass: 250, heat: { k: 'steam', n: 3, g: 4 }, heatLast: { steam: 9 } }, workouts: [], plans: [], days: { '2026-12-29': { heat: [{ id: 'a', k: 'steam', s: 600, n: 1, at }] } }, diary: {}, bodyweight: [], eat: null }, '2026-12-30', { title: w => w.name, target: {}, accent: '', muscles: [], gym: [{ id: 'a' }], name: x => x, say: String });
  const j = { ...w, ...w.now }; assert.deepEqual(j.heat, { k: 'steam', n: 3, g: 4, last: { steam: 9 }, week: [1, 600] }); assert.ok(j.drinks.length >= 4 && j.drinks.every(d => d.length === 3 && d[2] >= 0)); assert.equal(j.gym.length, 1);
});
/* The watch keeps the same sauna sums in Kotlin. These are the figures its own test uses too. */
test('a sauna of three rounds, one cut short', () => {
  const s = { k: 'sauna', at: 0, secs: 600, rounds: 3, gap: 300 }; assert.equal(parts(s).length, 5); assert.equal(phase(s, 700e3).on, false); const t = skip(s, 400e3); assert.equal(phase(t, 400e3).on, false); assert.deepEqual(done(t, 400e3), { s: 400, n: 1 }); assert.deepEqual(done(t, 2100e3), { s: 1500, n: 3 });
});

test('says when the phone itself is off the wifi, and how a watch update stands', async () => {
  const { sendWord, fitState, FIT_WORDS } = await import('../js/lib/sendwatch.js');
  assert.match(sendWord('apart', 'send', ''), /not on wifi/); assert.match(sendWord('apart', 'send', '10.0.0.2'), /different networks/); assert.match(sendWord('apart', 'send'), /different networks/);
  assert.equal(fitState({ app: true, new: 1044 }), ''); assert.equal(fitState({ new: 1044, fits: { v: 1044, can: false, s: '' } }), 'new'); assert.equal(fitState({ new: 1045, fits: { v: 1044, can: false } }), 'allow'); assert.equal(fitState({ new: 1047, fits: { v: 1046, can: false, s: '' } }), 'old');
  assert.equal(fitState({ new: 1045, fits: { v: 1044, can: true, s: '' } }), 'old'); assert.equal(fitState({ new: 1045, fits: { v: 1044, can: true, s: 'tap' } }), 'tap'); assert.equal(fitState({ new: 0, fits: { v: 1044 } }), '');
  for (const s of ['got', 'busy', 'tap', 'room', 'sign', 'no', 'fail', 'new', 'old', 'allow', 'going']) assert.ok(FIT_WORDS[s], s);
});
