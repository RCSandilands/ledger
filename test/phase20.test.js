import test from 'node:test';
import assert from 'node:assert/strict';
import { steps, standing, before, keyOf, placeText } from '../js/lib/guide.js';
const set = (w, r, o) => ({ w, r, ...o });
const wk = () => ({ prep: [{ ex: 'jack', sets: 1, t: 30 }], entries: [{ id: 'a', ex: 'squat', sets: [set(20, 5, { warm: true }), set(60, 5), set(60, 5)] }, { id: 'b', ex: 'row', pair: true, sets: [set(40, 8), set(40, 8)] }, { id: 'c', ex: 'press', sets: [set(20, 8), set(20, 8), set(20, 8)] }] });
test('a guided workout goes warm-up, straight sets, then supersets in turn', () => {
  const w = wk(); assert.deepEqual(steps(w).map(keyOf), ['wjack', 'a:0', 'a:1', 'a:2', 'b:0', 'c:0', 'b:1', 'c:1', 'c:2']);
  assert.equal(placeText(steps(w)[1]), 'Warm-up set 1 of 1'); assert.equal(placeText(steps(w)[4]), 'Superset, round 1 of 2');
});
test('skipping moves on, and going back undoes it', () => {
  const w = wk(); w.passed = ['wjack', 'a:0']; let s = standing(w); assert.equal(keyOf(s.now), 'a:1'); assert.equal(s.passed, 2); assert.equal(keyOf(before(w)), 'a:0');
  w.entries[0].sets.forEach(x => { x.done = true; }); s = standing(w); assert.equal(keyOf(s.now), 'b:0'); assert.equal(s.passed, 1);
});
const body = await import('../js/lib/comp.js'), { homeOf, HOME } = await import('../js/lib/find.js'), { monthStory } = await import('../js/lib/insights.js'), { targets } = await import('../js/lib/food.js');
const day = (date, o) => ({ [date]: { date, ...o } });
test('a scan splits into parts that add up to the weight', () => {
  const S = { profile: {}, days: day('2026-12-20', { fat: 20, smm: 34 }), bodyweight: [{ date: '2026-12-20', v: 80 }] }, x = body.split(S);
  assert.deepEqual(x.parts.map(p => p[2]), [34, 16, 30]); assert.equal(x.parts.reduce((a, p) => a + p[2], 0), 80); assert.equal(body.readings(S, 'lean')[0].v, 64);
  assert.equal(body.split({ profile: {}, days: {}, bodyweight: [] }), null); assert.equal(body.split({ ...S, bodyweight: [{ date: '2026-10-01', v: 80 }] }), null, 'an old weight is not used');
});
test('food targets are only offered again when the body has really changed', () => {
  const b = { sex: 'male', born: 1990, cm: 180, act: 1.5, goal: 'keep', pace: 'steady' }, t = { ...targets({ ...b, age: 36, kg: 80 }), by: 'calc', kg: 80, burn: undefined }, S = v => ({ profile: { body: b, target: t }, days: {}, bodyweight: [{ date: '2026-12-25', v }] });
  assert.equal(body.refresh(S(80.6), '2026-12-26'), null); const n = body.refresh(S(75), '2026-12-26'); assert.ok(n.kcal < t.kcal); assert.equal(n.was, t);
  const own = S(75); own.profile.target = { ...t, by: 'own' }; assert.equal(body.refresh(own, '2026-12-26'), null, 'targets typed by hand are left alone'); const care = S(75); care.profile.body = { ...b, care: true }; assert.equal(body.refresh(care, '2026-12-26'), null);
});
test('Today starts short, and keeps what someone chose', () => {
  assert.deepEqual(homeOf({}).off, ['ready', 'week', 'well']); assert.deepEqual(homeOf({ home: { order: [], off: ['food'] } }).off, ['food']); assert.equal(homeOf({ home: { order: ['nope', 'food', 'food'] } }).order.length, HOME.length);
});
test('a month is counted by day, against the one before', () => {
  const x = new Map([['s', { id: 's', name: 'Squat', type: 'wr', muscles: { p: ['quads'], s: [] } }]]), w = (date, id) => ({ id, date, entries: [{ ex: 's', sets: [{ w: 100, r: 5, done: true }] }] });
  const S = { workouts: [w('2026-10-31', 'a'), w('2026-11-01', 'b'), w('2026-11-01', 'c'), w('2026-11-30', 'd')], days: {}, diary: {} }, r = monthStory(S, x, new Map(), '2026-11');
  assert.equal(r.days, 2); assert.equal(r.sessions, 3); assert.equal(r.prevDays, 1); assert.equal(r.on.length, 30); assert.ok(r.on[0] && r.on[29]); assert.equal(monthStory(S, x, new Map(), '2028-02').len, 29);
});
test('a body scan from Health Connect lands on its day, and nonsense does not', async () => {
  const { readBridge } = await import('../js/lib/watch.js'), r = readBridge({ comp: [['2026-12-24', { fat: 21.34, lean: 63, water: 46, bone: 3.2, bmr: 1712, kg: 80.1 }], ['2026-12-25', { fat: 400, bmr: 3 }]] }), d = r.days instanceof Map ? r.days.get('2026-12-24') : r.days['2026-12-24'];
  assert.equal(d.fat, 21.3); assert.equal(d.lean, 63); assert.equal(d.bmr, 1712); const bad = r.days instanceof Map ? r.days.get('2026-12-25') : r.days['2026-12-25']; assert.ok(!bad?.fat && !bad?.bmr);
});
