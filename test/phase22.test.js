import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as C from '../js/lib/cost.js'; import * as R from '../js/lib/read.js';
const book = JSON.parse(fs.readFileSync(new URL('../data/food/prices.json', import.meta.url))), B = JSON.parse(fs.readFileSync(new URL('../data/food/recipes.json', import.meta.url)));
test('every ingredient has a sane price', () => { for (const k in B.ing) { const p = C.perGram(k, book, null, B.ing[k].a) * 1000; assert.ok(p > .4 && p < 60, `${k} ${p}`); } for (const r of B.recipes) { const v = C.portion(r, B.ing, book); assert.ok(v > .05 && v < 9, `${r.id} ${v}`); } });
test('ingredients without a listed price', () => { const no = Object.keys(B.ing).filter(k => !C.known(k)); assert.deepEqual(no, []); });
test('own prices win, and newer official ones are laid over', () => {
  assert.equal(C.perGram('oats', book, { oats: { p: 1.2 } }), .0012); const n = Object.keys(book.at)[0], v = book.at[n][0], up = C.newer(book, { date: '2099-01', at: { [n]: [v * 1.1, v] } }); assert.equal(up.at[n][0], v * 1.1); assert.equal(C.newer(book, { date: '2099-01', at: { [n]: [v * 3, v] } }).at[n][0], v); assert.equal(C.newer(book, { date: '2020-01', at: {} }), book);
});
test('the ONS file is read, commas and all', () => { const csv = `"ID_NAME","CODE","2025-11-01","2026-10-01","2026-11-01"\n"Houmous","CP1",1.4,1.45,1.47\n"Pork or ham - cooked (e.g. slices, chunks, or pieces)","CP2",2.4,NA,2.5\n"Socks","CP3",1,1,1`, p = C.readPrices(csv); assert.equal(p.date, '2026-11'); assert.deepEqual(p.at.Houmous, [1.47, 1.4]); assert.equal(Object.keys(p.at).length, 2); assert.throws(() => C.readPrices('<html>')); });
test('packs are bought whole, jars by use', () => { const one = C.rowCost('chickpeas', 100, B.ing, book), two = C.rowCost('chickpeas', 260, B.ing, book); assert.ok(Math.abs(two / one - 2) < 1e-9 || two > one); assert.ok(C.rowCost('honey', 10, B.ing, book) < .15); });
test('the week starts where it is told to', () => { const b = { goal: 80, first: 0, spend: [{ id: 'a', date: '2026-12-21', v: 30 }, { id: 'b', date: '2026-12-26', v: 12.5 }, { id: 'c', date: '2026-12-20', v: 9 }] }, w = C.weekSpend(b, '2026-12-26'); assert.deepEqual([w.from, w.spent, w.left, w.days], ['2026-12-21', 42.5, 37.5, 2]); assert.equal(C.weekOf('2026-12-26', 5), '2026-12-26'); assert.deepEqual(C.weeks(b, '2026-12-26', 2).map(x => x.v), [9, 42.5]); });
const RECEIPT = `TESCO
Example Road
TESCO CHICKEN BREAST FILLETS 650G   £5.10
PORRIDGE OATS 1KG   £1.25
BANANAS LOOSE
0.842 kg @ £1.05/kg   £0.88
2 CHOPPED TOMATOES 400G   £0.94
FREE RANGE EGGS 12   £3.10
WASHING LIQUID 1L   £6.00
Clubcard Price   -£1.50
SUBTOTAL   £17.27
SAVINGS   -£1.50
TOTAL   £15.77
Visa Debit   £15.77
24/12/26 14:05`;
test('a receipt gives the shop, the day, the total and prices', () => { const r = R.readReceipt(RECEIPT, '2026-12-26'); assert.equal(r.shop, 'Tesco'); assert.equal(r.date, '2026-12-24'); assert.equal(r.total, 15.77); assert.ok(r.sure); const p = R.learn(r.items, book, B.ing); assert.equal(p.chicken, 7.85); assert.equal(p.oats, 1.25); assert.equal(p.banana, 1.05); assert.equal(p.egg, 4.53); assert.equal(R.kindOf(RECEIPT), 'receipt'); assert.ok(Math.abs(p.toms - 1.18) < .02); });
test('a receipt read as two columns is put back together', () => { const t = R.across([{ t: 'TOTAL', x: 0, y: 200, w: 60, h: 20 }, { t: '£4.20', x: 300, y: 203, w: 60, h: 20 }, { t: 'ASDA', x: 100, y: 0, w: 60, h: 30 }, { t: 'BROCCOLI 350G', x: 0, y: 100, w: 60, h: 20 }, { t: '£0.95', x: 300, y: 98, w: 60, h: 20 }]); assert.deepEqual(t.split('\n'), ['ASDA', 'BROCCOLI 350G  £0.95', 'TOTAL  £4.20']); const r = R.readReceipt(t); assert.equal(r.total, 4.2); assert.equal(r.shop, 'Asda'); });
test('a scan is read with the figure beside, below or above', () => {
  assert.deepEqual(R.readScan('Weight  80.4 kg\nSkeletal muscle  33.4 kg\nFat mass  16.2 kg\nBody fat  20.1 %\nBody water  41.0 kg\nBMI 24.6\nBMR 1,720 kcal'), { smm: 33.4, fatkg: 16.2, fat: 20.1, bw: 41, bmr: 1720, kg: 80.4 });
  const below = R.readScan('Body composition\nWeight\n71,2 kg\nSkeletal muscle\n27.9 kg\nBody fat percentage\n27.4%'); assert.equal(below.smm, 27.9); assert.equal(below.kg, 71.2); assert.equal(below.fat, 27.4); assert.equal(R.kindOf('Skeletal muscle\n27.9 kg'), 'scan'); assert.deepEqual(R.readScan('nothing here'), {});
});
test('a recipe page becomes a recipe', () => {
  const j = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage' }, { '@type': ['Recipe'], name: 'Bean &amp; tomato stew', recipeYield: ['4 servings'], totalTime: 'PT1H10M', recipeIngredient: ['400g tin of beans', '&frac12; onion'], recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ '@type': 'HowToStep', text: '<p>1. Chop the onion.</p>' }] }, { '@type': 'HowToStep', text: 'Simmer it.' }], nutrition: { calories: '1,020 calories', proteinContent: '18.5 g', sodiumContent: '400 mg' }, author: { name: 'A Cook' } }] };
  const r = R.readPage(`<html><script type="application/ld+json">{bad</script><script type='application/ld+json'>${JSON.stringify(j)}</script>`, 'https://x.example/a'); assert.equal(r.name, 'Bean & tomato stew'); assert.equal(r.portions, 4); assert.deepEqual(r.ingredients, ['400g tin of beans', '½ onion']); assert.deepEqual(r.steps, ['Chop the onion.', 'Simmer it.']); assert.equal(r.nutrition.per[0], 1020); assert.equal(r.nutrition.per[7], 1); assert.equal(r.mins, 70); assert.equal(R.readPage('<p>hello</p>'), null);
});
test('the chef links are whole and secure', () => { const c = JSON.parse(fs.readFileSync(new URL('../data/food/chefs.json', import.meta.url))), u = c.chefs.flatMap(x => x.list.map(y => y[1])); assert.equal(new Set(u).size, u.length); assert.ok(u.every(x => x.startsWith('https://'))); assert.ok(c.chefs.every(x => x.list.every(y => /^[blds]v?$/.test(y[2])))); });
import { more, taps } from '../js/lib/widget.js'; import * as K from '../js/lib/cookbook.js'; import { makeWeek } from '../js/lib/eat.js';
const BK = { ...B, map: new Map(B.recipes.map(r => [r.id, r])) }, base = { plans: [], workouts: [], diary: {}, profile: {}, days: {} };
test('widgets get meals, a list, a budget and a month', () => {
  const r = B.recipes[0], buy = r.items.filter(i => !C.keeps(i[0])), s = { ...base, eat: { start: '2026-12-25', days: [[], [{ slot: 'b', r: r.id, x: 1.5 }]], extra: ['Foil'], ticks: { [r.items.find(i => !C.keeps(i[0]))[0]]: 1 }, opts: { people: 2 } }, workouts: [{ date: '2026-12-03', entries: [{ sets: [1, 2] }] }], profile: { budget: { goal: 80, first: 0, spend: [{ date: '2026-12-26', v: 95 }] } } }, m = more(s, '2026-12-26', { book: BK });
  assert.equal(m.meals[0].name, r.name); assert.equal(m.meals[0].kcal, Math.round(r.n[0] * 1.5)); assert.equal(m.shop.n, buy.length + 1); assert.equal(m.shop.got, 1); assert.ok(m.shop.items.at(-1).got); assert.equal(m.budget.word, '£15.00 over'); assert.equal(m.month.days.length, 31); assert.equal(m.month.first, 1); assert.equal(m.month.days[2], 1); assert.equal(m.month.title, 'December');
  assert.deepEqual(Object.keys(more(base, '2026-12-26', {})), ['month', 'drinks', 'heat']);
});
test('a workout in progress is described for the watch', () => {
  const s = { ...base, active: { title: 'Push', entries: [{ id: 'e', ex: 'x', sets: [{ w: 60, r: 8, done: true }, { w: 60, r: 8 }] }] }, rest: { end: Date.now() + 60000, total: 60 } }, o = { name: () => 'Bench press', say: q => `${q.w} kg × ${q.r}` }, l = more(s, '2026-12-26', o).live; assert.equal(l.set, 2); assert.equal(l.of, 2); assert.equal(l.what, '60 kg × 8'); assert.ok(l.rest > Date.now()); assert.equal(l.done, false);
  s.active.entries[0].sets[1].done = true; assert.equal(more(s, '2026-12-26', o).live.done, true); s.active.duo = {}; assert.equal(more(s, '2026-12-26', o).live, undefined);
});
test('taps for the list, sets and taking water back', () => { const t = taps([{ k: 'shop', id: 'oats', on: true, date: '2026-12-26' }, { k: 'set', date: '2026-12-26' }, { k: 'set', date: '2026-12-25' }, { k: 'water', ml: -250, date: '2026-12-26' }, { k: 'water', ml: NaN, date: '2026-12-26' }, { k: 'shop', id: 5, date: '2026-12-26' }], '2026-12-26'); assert.deepEqual(t.shop, [['oats', true]]); assert.equal(t.sets, 1); assert.equal(t.water.get('2026-12-26'), -250); assert.equal(taps([{ k: 'set', date: '2026-12-26', at: 90 }, { k: 'set', date: '2026-12-26', at: 110 }], '2026-12-26', 100).sets, 1); });
test('every collection has something in it, and filters agree with each other', () => { const cost = r => C.portion(r, B.ing, book); for (const s of K.SETS) assert.ok(K.inSet(s[0], B.recipes, cost).length > 5, s[0]); for (const c in K.CUISINES) assert.ok(K.inSet(c, B.recipes).length, c); assert.ok(K.sift(B.recipes, { d: 'mfdeh', t: 30, p: 1.5, g: 20 }, cost).every(r => !/[mfdeh]/.test(r.has) && r.mins <= 30 && r.n[6] >= 20)); for (const r of B.recipes.slice(0, 40)) assert.ok(!K.alike(r, B.recipes).includes(r)); });
test('a budget makes a cheaper week', () => { const cost = r => C.portion(r, B.ing, book), R = BK.map, sum = d => d.flat().reduce((a, m) => a + cost(R.get(m.r)) * m.x, 0), o = { target: { kcal: 2000, prot: 110, carb: 230, fat: 70, fib: 30 }, diet: '', avoid: [], dislike: [], snacks: 1, batch: true, seed: 9 }; assert.ok(sum(makeWeek(B.recipes, { ...o, spend: 30 / 7, cost })) < sum(makeWeek(B.recipes, o)) * .75); });
import { readRecipe } from '../js/lib/label.js';
test('a pasted recipe with a method heading but no ingredients heading', () => { const r = readRecipe('Test stew\nServes 2\n200g red lentils\n2 carrots\n1 onion\nMethod\nChop the onion.\n2 minutes later, add the lentils.\nSimmer for 20 minutes.'); assert.equal(r.name, 'Test stew'); assert.equal(r.ingredients.length, 3); assert.equal(r.steps.length, 3); });
