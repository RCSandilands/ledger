import test from 'node:test'; import assert from 'node:assert/strict';
import { foodsFor, actsFor, lately, vitals, recentFor, eatenOn, didOn, added, markOf } from '../js/lib/wristlog.js';
import { widgets } from '../js/lib/widget.js';
import { loggedAt } from '../js/lib/dayclock.js';
import { addDays, iso } from '../js/lib/dates.js';
import { totals } from '../js/lib/food.js';
const now = '2026-12-26', F = (id, name, kcal, prot) => ({ id, name, src: 'g', brand: '', unit: 'g', per: [kcal, 1, 0, 10, 0, 0, prot, 0] }), oats = F('g:1', 'Porridge', 100, 4), egg = F('g2', 'Egg', 150, 13), soup = F('g3', 'Soup', 50, 2), it = (f, g, meal) => ({ id: 'x' + f.id, meal, f, g });
const base = o => ({ profile: { water: 2000, glass: 250, steps: 8000, sleep: 8, showEnergy: true }, workouts: [], plans: [], days: {}, diary: {}, meals: [], foods: [], bodyweight: [], eat: null, ...o }), O = { title: w => w.name, name: id => id, target: { kcal: 2300, prot: 150, carb: 250, fat: 75 }, accent: '#F4C02E' };
const S = () => base({ diary: { '2026-12-24': { date: '2026-12-24', items: [it(oats, 200, 'b'), it(egg, 60, 'b'), it(soup, 300, 'l')] }, '2026-12-25': { date: '2026-12-25', items: [it(oats, 250, 'b')] }, [now]: { date: now, items: [it(oats, 220, 'b')] } }, meals: [{ id: 'mm', name: 'Big lunch', items: [it(soup, 400, 'l'), it(egg, 120, 'l')] }] });
test('foods to add again carry their usual amount and meal', () => {
  const l = foodsFor(S(), now), by = Object.fromEntries(l.map(x => [x.i, x])); assert.deepEqual(by['f:g:1'].v, [220, 9, 22, 2]); assert.equal(by['f:g:1'].m, 'b'); assert.equal(by['f:g3'].m, 'l');
  assert.equal(by['d:2026-12-24:b'], undefined, 'the last breakfast before today had one thing in it'); assert.deepEqual(by['m:mm'].v.slice(0, 2), [380, 24]); assert.equal(foodsFor(base(), now).length, 0);
  const s = S(); s.diary['2026-12-25'].items.push(it(egg, 60, 'b')); assert.equal(foodsFor(s, now)[0].n, 'Breakfast again');
});
test('what was eaten comes back as the same food, found by its moment', () => {
  const s = S(), at = Date.now(), one = eatenOn({ k: 'eat', id: 'f:g:1', x: 1.5, m: 'l', at, v: [220, 9, 22, 2], n: 'Porridge' }, s); assert.equal(one.length, 1); assert.equal(one[0].g, 330); assert.equal(one[0].meal, 'l'); assert.ok(one[0].id.startsWith(markOf(at))); assert.notEqual(loggedAt(one[0].id, iso(new Date(at))), null);
  assert.equal(eatenOn({ id: 'm:mm', x: 1, m: 'd', at }, s).length, 2); assert.equal(eatenOn({ id: 'd:2026-12-24:b', x: 1, m: 'b', at }, s).length, 2);
  const gone = eatenOn({ id: 'f:nope', n: 'Pie', v: [500, 20, 60, 15], x: .5, m: 'd', at }, s), t = totals(gone); assert.equal(t[0], 250); assert.equal(t[6], 10); assert.equal(gone[0].f.name, 'Pie');
  assert.equal(eatenOn({ id: 'q', n: 'Quick add', v: [300], x: 1, m: 's', at }, s)[0].f.per[0], 300); assert.equal(eatenOn({ id: 'q', v: ['x'], at }, s).length, 0); assert.equal(eatenOn({ id: 'e:d:r9', x: 1, m: 'd', at, v: [1] }, s, id => id === 'd:r9' && { f: { ...soup, rid: 'r9' }, g: 100 })[0].f.rid, 'r9');
});
test('workouts to log start with the ones done most', () => {
  const w = (i, ex, t, d) => ({ id: 'w' + i, date: addDays(now, -i), name: ex, entries: [{ id: 'e', ex, note: '', sets: [{ w: 0, r: 0, t, d }] }] }), s = base({ workouts: [w(1, 'swimming', 2400, 1.5), w(2, 'swimming', 1800, 1), w(3, 'padel', 5400), w(4, 'walking', 1200, 2)] }), l = actsFor(s, now, id => id[0].toUpperCase() + id.slice(1));
  assert.deepEqual(l[0], { i: 'swimming', n: 'Swim', s: 40, d: 1.5 }); assert.ok(l.slice(0, 3).some(x => x.n === 'Padel' && x.s === 90 && !('d' in x))); assert.equal(actsFor(base(), now, x => x)[0].n, 'Run');
  assert.deepEqual(recentFor(s, now, w => w.name)[0], { n: 'swimming', d: '2026-12-25', s: 40, a: '1.5 km' });
});
test('a workout logged on the watch keeps its time', () => {
  const at = Date.parse('2026-12-26T10:00:00'), w = didOn({ id: 'swimming', n: 'Swim', s: 2400, d: 1.5, at }); assert.equal(w.end - w.start, 2400e3); assert.deepEqual(w.entries[0].sets[0], { w: 0, r: 0, t: 2400, d: 1.5 }); assert.equal(w.date, now);
  assert.equal(didOn({ id: 'x', n: 'X', s: 60, at, ago: 3600 }).end, at - 3600e3);
});
test('something added and taken back before it arrives does nothing', () => {
  const e = (o = {}) => ({ k: 'eat', id: 'f:1', at: 5, date: now, ...o }), r = added([e(), e({ off: true }), e({ at: 6 }), e({ at: 7, off: true }), { k: 'say', t: ' two eggs ', m: 'b', at: 8, date: now }, { k: 'eat', id: 'f:1', at: 9, date: '2027-01-01' }, null], now); assert.deepEqual(r.eat.map(x => x.at), [6]); assert.deepEqual(r.eatOff.map(x => x.at), [7]); assert.equal(r.said[0].t, 'two eggs');
});
test('charts and signs leave out what is not there', () => {
  assert.equal(lately(base(), now), null); assert.deepEqual(vitals(base(), now), []); const days = {}; for (let i = 0; i < 30; i++) days[addDays(now, -i)] = { date: addDays(now, -i), steps: 5000 + i, rhr: 55 + i % 3 }; const s = base({ days, profile: { ...base().profile, showEnergy: false }, diary: S().diary });
  const l = lately(s, now); assert.equal(l.steps.length, 14); assert.equal(l.steps[13], 5000); assert.ok(!('kcal' in l)); assert.ok(!('sleep' in l)); assert.equal(l.prot[13], 9); const v = vitals(s, now)[0]; assert.equal(v.k, 'rhr'); assert.equal(v.v, 55); assert.ok(v.lo < 56 && v.hi > 56); assert.equal(v.p.length, 14);
});
test('everything together stays small enough to send', () => {
  const days = {}; for (let i = 0; i < 60; i++) days[addDays(now, -i)] = { date: addDays(now, -i), steps: 9000, sleep: 7.5, water: 2000, rhr: 55, hrv: 60, spo2: 97, br: 14, act: 500 }; const diary = {}; for (let i = 0; i < 40; i++) diary[addDays(now, -i)] = { date: addDays(now, -i), items: Array.from({ length: 6 }, (_, j) => it(F(`g${i}-${j}`, 'A food with rather a long name to it, number ' + j, 200, 10), 100, 'blds'[j % 4])) };
  const n = JSON.stringify(widgets(base({ days, diary }), now, O)).length; assert.ok(n < 16000, n + ' letters');
});
