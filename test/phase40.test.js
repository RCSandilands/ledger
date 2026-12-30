import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as W from '../js/lib/watch.js'; import { totals } from '../js/lib/food.js'; import { outgoing } from '../js/lib/health.js';
const f = (n, t) => new File([t], n), want = Object.fromEntries(W.PARTS.map(p => [p[0], true])), st = o => ({ days: {}, bodyweight: [], workouts: [], diary: {}, ...o }), top = (n, cols) => `${n},6311013,3\n${cols}\n`, E = '20261230101112.csv', N = 'com.samsung.health.';
const NUT = 'title,meal_type,calorie,total_fat,saturated_fat,carbohydrate,sugar,dietary_fiber,protein,sodium,start_time,time_offset,datauuid', sum = l => l.reduce((a, i) => a + i.f.per[0], 0);
const file = () => W.readFiles([
  f(`${N}nutrition.${E}`, top(`${N}nutrition`, NUT) + ',100001,500,10,2,70,20,8,30,400,2019-03-04 08:00:00.000,UTC+0000,m1\nPub lunch,100002,900,-1,-1,-1,-1,-1,-1,-1,2019-03-04 12:00:00.000,UTC+0000,m2\n,100003,800,30,9,80,10,6,40,1000,2019-03-04 19:00:00.000,UTC+0000,m3\n,100004,0,0,0,0,0,0,0,0,2019-03-04 10:00:00.000,UTC+0000,m4\n'),
  f(`${N}food_intake.${E}`, top(`${N}food_intake`, 'name,meal_type,amount,unit,calorie,food_info_id,start_time,time_offset,datauuid') + ',100001,1.5,120001,300,oats,2019-03-04 08:00:00.000,UTC+0000,a\nToast,100001,2,120001,200,meal_x,2019-03-04 08:00:00.000,UTC+0000,b\nPeas,100003,1,120001,80,peas,2019-03-04 19:00:00.000,UTC+0000,c\n'),
  f(`${N}food_info.${E}`, top(`${N}food_info`, 'datauuid,name,calorie,total_fat,saturated_fat,carbohydrate,sugar,dietary_fiber,protein,sodium') + 'oats,"Porridge oats, Tesco",200,4,1,30,1,5,8,0\npeas,Garden peas,80,1,0,10,4,4,5,0\n')]);
test('a Samsung download gives back meals by name, and each meal still adds up', async () => {
  const r = await file(), l = r.food.get('2019-03-04'); assert.equal(r.found.food, 1); assert.equal(r.from, '2019-03-04');
  const b = l.filter(i => i.meal === 'b'), [oats, toast] = b; assert.equal(oats.f.name, 'Porridge oats, Tesco'); assert.equal(oats.f.per[6], 12, 'one and a half servings'); assert.equal(toast.f.per[6], 18, 'the rest of the meal'); const n = totals(b); assert.deepEqual([n[0], n[1], n[3], n[6], n[7]], [500, 10, 70, 30, 1]);
  const [pub] = l.filter(i => i.meal === 'l'); assert.equal(pub.f.name, 'Pub lunch'); assert.deepEqual(pub.f.per, [900, null, null, null, null, null, null, null]);
  const d = l.filter(i => i.meal === 'd'); assert.equal(d.length, 1); assert.equal(d[0].f.name, 'Peas', 'most of it was not listed, so the total stands'); assert.equal(sum(d), 800); assert.ok(!l.some(i => i.meal === 's'), 'a skipped meal is nothing');
});
const s = Date.UTC(2018, 2, 4, 12, 30), row = (id, o) => ({ id, s, off: 60, name: 'Chicken wrap', meal: 'lunch', kcal: 420, fat: 12, carb: 40, prot: 31, na: 800, ...o });
test('food read directly, and through Health Connect, is never counted twice', () => {
  const one = W.readSam({ food: [row('1'), row('2', { name: 'Apple', kcal: 60, prot: 0 })] }).food.get('2018-03-04'); assert.equal(one.length, 2); assert.equal(one[0].f.per[7], 2); assert.equal(one[0].from, 'Samsung Health');
  const both = W.readBridge({ food: [row('9', { name: '', kcal: 480, app: 'Samsung Health' }), row('8', { app: 'MyFitnessPal' })] }, { food: [row('1'), row('2', { name: 'Apple', kcal: 60 })] }); assert.equal(sum(both.food.get('2018-03-04')), 480); assert.equal(both.found.food, 1);
  assert.equal(W.readSam({ food: [row('1', { meal: 'undefined', s: Date.UTC(2018, 2, 4, 7) })] }).food.get('2018-03-04')[0].meal, 'b', 'no meal named, so the time decides'); assert.equal(W.readSam({ food: [row('1', { kcal: 0 })] }).food.size, 0);
});
test('meals typed into Ledger stay, a second read adds nothing, and it can all be taken out', async () => {
  const mine = { id: 'z', meal: 'l', g: 100, f: { id: 'q', src: 'q', name: 'Soup', per: [200, 1, null, 1, null, null, 1, null], unit: 'portion' } }, S = st({ diary: { '2019-03-04': { date: '2019-03-04', items: [mine], note: 'x' } } }), r = await file(), p = W.plan(S, r, want);
  assert.equal(p.n.food, 1); assert.equal(p.total, 1); const d = p.diary[0]; assert.deepEqual(d.items.filter(i => i.meal === 'l'), [mine]); assert.equal(d.note, 'x'); assert.ok(d.items.some(i => i.meal === 'b')); assert.equal(W.plan(S, r, { ...want, food: false }).total, 0);
  const after = st({ diary: { [d.date]: d } }); assert.equal(W.plan(after, await file(), want).total, 0); const out = W.without(after).diary; assert.deepEqual(out[0].items, [mine]);
});
test('meals from another app are not shared back to it', () => {
  const now = Date.parse('2026-06-02T20:00:00Z'), it = from => ({ id: '1', meal: 'l', g: 100, ...(from && { from }), f: { name: 'x', per: [400, 1, 1, 1, 1, 1, 1, 1], unit: 'portion' } }), S = from => st({ exercises: [], profile: {}, diary: { '2026-06-01': { date: '2026-06-01', items: [it(from)] } } });
  assert.equal(outgoing(S(), { food: true }, '2026-05-20', now, () => '').length, 1); assert.equal(outgoing(S('Samsung Health'), { food: true }, '2026-05-20', now, () => '').length, 0);
});
