import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { genericFood, fold, portionOf, amountText } from '../js/lib/food.js'; import { WORDS, RAWS, split, resolve, amount } from '../js/lib/say.js'; import { room, ideas, trueBurn, timers, fridge, dishFood } from '../js/lib/fuel.js'; import { recipeFood } from '../js/lib/eat.js'; import { addDays } from '../js/lib/dates.js';
const list = JSON.parse(fs.readFileSync(new URL('../data/food/generic.json', import.meta.url))).map(genericFood).map(f => ({ ...f, k: fold(f.name + ' ' + (f.full || '')) })), map = new Map(list.map(f => [f.id, f])), book = JSON.parse(fs.readFileSync(new URL('../data/food/recipes.json', import.meta.url)));
const say = (t, raw) => split(t, raw).map(i => resolve(i, { map, list, raw })).filter(x => !x.skip).map(x => `${x.f ? x.f.id.slice(1) : '?'}:${x.g}`);
test('every word leads to a real food', () => { for (const m of [WORDS, RAWS]) for (const [k, w] of m) assert.ok(w.code === '0' || map.has('g' + w.code), `${k} ${w.code}`); });
test('and to the food it says', () => {
  // Everyday words whose food goes by another name in the UK tables.
  const other = /^(oxo cube|fusilli|lasagne sheet|linguine|tagliatelle|rigatoni|orzo|petits? poi|cornflour|granary|margarine|yoghurt|beefburger|hummu?s?|salad leave|mixed berry|coke|beer|nutella|flora|marmite|vegemite|philadelphia|soft cheese|cream cheese|cereal|wheat biscuit|bap|bun|barm|cob|rasher|banger|lorne|granola|roti|tattie|tatty|drumstick|steak|sirloin|burger|haggis|cod|battered fish|fish supper|houmou|fry|wedge|roastie|salad leaf|clementine|satsuma|tangerine|mandarin|nectarine|berry|cherry|nut|popcorn|nacho|dorito|cracker|ryvita|bourbon|custard cream|cookie|donut|mar|dairy milk|margherita|pepperoni|meat feast|yorkie|red sauce|dressing|vinaigrette|oj|brew|cuppa|coke zero|pepsi|pepsi max|diet pepsi|red bull|monster|cordial|ale|fizz|prosecco|champagne|gin|vodka|whisky|rum|brandy|spag bol|spaghetti|penne|macaroni|americano|espresso|flat white|mash)$/;
  const bad = []; for (const m of [WORDS, RAWS]) for (const [k, w] of m) { if (w.code === '0' || other.test(k)) continue; const f = map.get('g' + w.code), hay = fold(f.name + ' ' + (f.full || '')); if (!k.split(' ').some(x => x.length > 2 && hay.includes(x.slice(0, 5)))) bad.push(`${k} = ${f.name}`); } assert.deepEqual(bad, []);
});
test('meals in plain words', () => {
  assert.deepEqual(say('2 eggs on toast and a latte'), ['12-940:100', '11-1001:66', '17-632:300']);
  assert.deepEqual(say('200g chicken breast, rice and broccoli'), ['18-323:200', '11-864:180', '13-504:80']);
  assert.deepEqual(say('ham and cheese sandwich, an apple and a cup of tea with milk'), ['11-980:76', '17-685:10', '19-496:50', '12-346:40', '14-319:120', '17-169:260']);
  assert.deepEqual(say('fish and chips'), ['16-427:200', '13-485:240']); assert.deepEqual(say('half a tin of baked beans'), ['13-532:208']);
  assert.deepEqual(say('3 weetabix with milk'), ['11-773:57', '12-313:125']); assert.deepEqual(say('pint of lager\nbag of crisps'), ['17-749:568', '17-671:25']);
  assert.deepEqual(say('mac and cheese'), ['11-954:300']); assert.deepEqual(say('bacon roll'), ['11-1006:60', '17-685:10', '19-500:50']); assert.deepEqual(say('banana x2'), ['14-318:200']); assert.deepEqual(say('half an avocado, 100g rice 150g chicken'), ['14-386:70', '11-864:100', '18-323:150']); assert.deepEqual(say('hot chocolate'), ['17-790:260']); assert.deepEqual(say('flat white, glass of water'), ['17-632:300']);
  assert.deepEqual(say('sausage roll'), ['19-468:100']); assert.deepEqual(say('zzzqqq'), ['?:null']);
});
test('the diary keeps plain names and counts', () => { const r = split('chicken tikka masala, 2 slices of toast').map(i => resolve(i, { map, list })); assert.equal(r[0].f.name, 'Chicken tikka masala'); assert.equal(amountText(r[1].f, r[1].g), '2 × slice, 66 g'); });
test('ingredients mean the raw food', () => { assert.deepEqual(say('500g beef mince\n1 onion, finely chopped\n2 cloves garlic\n400g tin chopped tomatoes\n300g spaghetti\n1½ tbsp olive oil', true), ['18-469:500', '13-499:120', '13-244:8', '13-530:400', '11-716:300', '17-038:23']); });
test('amounts', () => { assert.equal(amount('1 1/2 bananas').n, 1.5); assert.equal(amount('large latte').size, 1.3); assert.equal(amount('chicken 200 g').g, 200); assert.equal(amount('a couple of biscuits').n, 2); });
test('usual portions are sensible', () => { const p = n => portionOf(n)?.g; assert.equal(p('Milk, whole, pasteurised, average'), 200); assert.equal(p('Potato crisps, low fat'), 25); assert.equal(p('Ginger, fresh'), 5); assert.equal(p('Mince pies, homemade'), 55); assert.equal(p('Squash, butternut, baked'), 80); assert.equal(p('Curry paste'), 20); });
const T = { kcal: 2200, prot: 140 }, I = (id, g, meal) => ({ f: map.get(id), g, meal });
test('ideas fit the room left', () => {
  const items = [I('g11-789', 220, 'b'), I('g11-964', 200, 'l')], r = room(items, T, 'd'); assert.ok(r.kcal > 1000 && r.kcal < r.left); const x = ideas({ items, target: T, meal: 'd', recipes: book.recipes, recipeFood, opts: { diet: 'mfdeh' } });
  assert.ok(x.list.length > 5 && x.list.every(i => !/[mfdeh]/.test(i.r.has))); assert.ok(x.list[0].n[0] < r.kcal * 1.15); assert.ok(ideas({ items: [I('g17-685', 400, 'l')], target: T, meal: 'd', recipes: book.recipes, recipeFood }).tight);
});
test('true burn needs enough and gets it right', () => {
  const now = '2026-06-30', diary = {}, w = []; assert.equal(trueBurn(diary, w, now).ready, false);
  for (let i = 1; i <= 28; i++) { const d = addDays(now, -i); diary[d] = { items: [{ meal: 'l', g: 100, f: { id: 'a', per: [1000, 0, 0, 0, 0, 0, 0, 0] } }, { meal: 'd', g: 100, f: { id: 'b', per: [1000, 0, 0, 0, 0, 0, 0, 0] } }] }; if (i % 4 === 0) w.unshift({ date: d, v: 80 + i * .5 / 7 }); }
  const b = trueBurn(diary, w, now); assert.ok(b.ready); assert.equal(b.burn, 2550); assert.ok(Math.abs(b.weekly + .5) < .01);
});
test('own dish, fridge and timers', () => {
  const d = dishFood({ id: 'm1', name: 'x', items: [I('g13-499', 320, 'd'), I('g11-716', 200, 'd')], portions: 4 }); assert.equal(d.v5, 1); assert.ok(Math.abs(d.per[0] - (35 * 3.2 + 343 * 2) / 4) < 1);
  assert.equal(fridge(book.recipes, ['chicken', 'pasta', 'pesto', 'broccoli', 'creme', 'cherry'])[0].r.name, 'Chicken, pesto and broccoli pasta'); assert.deepEqual(timers('Simmer for 10 to 12 minutes, then rest 1 hour.').map(t => t.sec), [600, 3600]);
});
