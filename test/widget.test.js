import test from 'node:test'; import assert from 'node:assert/strict';
import { widgets, taps } from '../js/lib/widget.js';
const now = '2026-12-26', base = o => ({ profile: { water: 2000, glass: 250, steps: 8000, sleep: 8, showEnergy: true }, workouts: [], plans: [], days: {}, diary: {}, bodyweight: [], eat: null, ...o }), O = { title: w => w.name, target: { kcal: 2300, prot: 150, carb: 250, fat: 75 }, accent: '#F4C02E', muscles: ['Chest'] };
test('an empty app still gives fourteen days and no invented figures', () => {
  const w = widgets(base(), now, O); assert.equal(w.days.length, 14); assert.equal(w.days[0].date, now); assert.ok(w.days.every(d => d.kind === 'rest'));
  for (const k of ['sleep', 'steps', 'weight', 'body', 'habits']) assert.ok(!(k in w.now), k); assert.deepEqual(w.now.water, [0, 2000]);
});
test('sleep stages, scan and weight land where the widgets look', () => {
  const w = widgets(base({ days: { [now]: { date: now, sleep: 6.5, water: 500, night: { on: 23 + 1 / 3, off: 30 + 2 / 3, st: [20, 90, 220, 60], score: 81 } }, '2026-12-24': { date: '2026-12-24', fat: 20, smm: 33.4, bw: 41, bmr: 1700 } }, bodyweight: [{ date: '2026-12-24', v: 80 }] }), now, O).now;
  assert.deepEqual([w.sleep.awake, w.sleep.rem, w.sleep.light, w.sleep.deep, w.sleep.score], [20, 90, 220, 60, 81]); assert.equal(w.body.muscle, 33.4); assert.equal(w.body.water, 41); assert.equal(w.weight.kg, 80);
});
test('calories stay hidden when they are switched off', () => { const s = base(); s.profile.showEnergy = false; assert.ok(!('kcal' in widgets(s, now, O).now)); });
test('taps add up by day and odd ones are dropped', () => {
  const r = taps([{ k: 'water', ml: 250, date: now }, { k: 'water', ml: 250, date: now }, { k: 'water', ml: 9e9, date: now }, { k: 'water', ml: 250, date: '2027-01-01' }, { k: 'habit', id: 'sleep', on: true, date: now }, { k: 'habit', id: '__proto__', on: true, date: now }, null], now);
  assert.equal(r.water.get(now), 500); assert.equal(r.water.size, 1); assert.deepEqual(r.ticks, [[now, 'sleep', true]]); assert.equal(taps('x', now).ticks.length, 0);
});
