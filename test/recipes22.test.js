import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { ING } from '../tools/recipes.mjs';
const D = JSON.parse(fs.readFileSync(new URL('../data/food/recipes.json', import.meta.url))), L = D.recipes, W = ['british', 'italian', 'spanish', 'french', 'greek', 'turkish', 'mideast', 'african', 'caribbean', 'indian', 'thai', 'viet', 'chinese', 'japanese', 'korean', 'mexican', 'american', 'other'], on = (r, k) => !!r.on?.includes(k), main = r => /[ld]/.test(r.meals), count = f => L.filter(f).length;
/* What a method may call an ingredient, where it is not simply a word from its name. */
const SAY = { thigh: 'chicken', mince: 'mince|beef', steak: 'steak|beef', stewing: 'beef', beefjoint: 'joint|beef', lambleg: 'lamb', lambsteak: 'lamb', lamb: 'lamb|mince', turkeysteak: 'turkey', turkey: 'turkey|mince', porkfillet: 'pork', porkmince: 'pork', porkshoulder: 'pork', sausage: 'sausage', bacon: 'bacon', ham: 'ham', salmon: 'salmon|fish', smoked: 'salmon|fish', tinsalmon: 'salmon', cod: 'cod|fish', haddock: 'haddock|fish', seabass: 'bass|fish', trout: 'trout|fish', mackerel: 'mackerel|fish', sardines: 'sardine|fish', prawns: 'prawn', mussels: 'mussel', crab: 'crab', toms: 'tomato', cherry: 'tomato', greek: 'yogurt', yogurt: 'yogurt', soyayog: 'yogurt', milk: 'milk', soyamilk: 'milk', skyr: 'skyr', creme: 'creme', softcheese: 'cheese', cheddar: 'chees|cheddar', cottage: 'cottage', goats: 'cheese', mozz: 'mozzarella', whitepasta: 'pasta', pasta: 'pasta', orzo: 'orzo', noodles: 'noodle', ricenoodles: 'noodle', rice: 'rice', brownrice: 'rice', risotto: 'rice', ricepouch: 'rice', gramflour: 'flour', bulgur: 'bulgur', polenta: 'polenta', gnocchi: 'gnocchi', beans: 'bean', blackbeans: 'bean', blackeye: 'bean', cannellini: 'bean', butterbeans: 'bean', kidney: 'bean', broadbeans: 'bean', greenbeans: 'bean', chickpeas: 'chickpea', lentil: 'lentil', redlentil: 'lentil', splitpea: 'pea', peas: 'pea', edamame: 'edamame', soyamince: 'mince', newpot: 'potato', potato: 'potato|chips|wedges', sweetpot: 'sweet potato', pepper: 'pepper', greenpepper: 'pepper', redcabbage: 'cabbage', whitecabbage: 'cabbage', savoy: 'cabbage', springgreens: 'greens', redonion: 'onion', onion: 'onion', bread: 'bread|toast', sourdough: 'bread|toast', roll: 'roll', wrap: 'wrap|tortilla', pitta: 'pitta', tortilla: 'tortilla', chapati: 'chapati', crumpet: 'crumpet', filo: 'filo', lettuce: 'lettuce|salad', egg: 'egg', melon: 'melon', berries: 'berr', cauli: 'cauliflower', squash: 'squash', coconut: 'coconut', thaipaste: 'paste' };
const said = k => new RegExp(SAY[k] || D.ing[k].n.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && !/^(fresh|frozen|dried|baby|plain|tinned|soft|light)$/.test(w)).map(w => w.replace(/(ies|oes|es|s|y)$/, '')).join('|'), 'i');
test('every recipe is whole: its own id and name, real ingredients, a short clear method', () => {
  assert.ok(L.length >= 340); assert.equal(new Set(L.map(r => r.id)).size, L.length); assert.equal(new Set(L.map(r => r.name.toLowerCase())).size, L.length);
  for (const r of L) {
    assert.match(r.id, /^[a-z0-9-]+$/); assert.match(r.meals, /^[blds]+$/, r.name); assert.ok(r.items.length >= 3 || r.meals.includes('s') || r.meals === 'b', r.name); assert.equal(new Set(r.items.map(i => i[0])).size, r.items.length, r.name);
    assert.ok(r.mins > 0 && r.items.every(([k, g]) => D.ing[k] && g > 0 && g <= 400), r.name); assert.ok(r.steps.length <= 6 && r.steps.every(s => /^[A-Z].*[.]$/.test(s)), r.name);
    assert.doesNotMatch(r.name + r.steps.join() + r.extra.join(), /[·—–!]|\b[A-Z]{4,}\b|guilt|superfood|\bcups?\b.*flour|°F/, r.name);
  }
});
test('the figures add up and portions are sane', () => {
  for (const r of L) {
    const [kcal, fat, sat, carb, sug, fib, prot, salt] = r.n; assert.ok(Math.abs((prot * 4 + fat * 9 + carb * 3.75 + fib * 2) / kcal - 1) < .12, `${r.name} ${kcal}`); assert.ok(sat <= fat + .1 && sug <= carb + .1 && salt < 4, r.name);
    const [lo, hi] = r.meals.includes('d') ? [330, 750] : r.meals === 's' ? [80, 300] : [200, 650]; assert.ok(kcal >= lo && kcal <= hi, `${r.name} ${kcal}`); assert.ok(!r.meals.includes('d') || prot >= 14, `${r.name} ${prot} g`);
  }
});
test('the newer methods use what they list, and cook what has to be cooked', () => {
  const at = L.findIndex(r => r.id === 'skyr-mango'), fresh = L.slice(at); assert.ok(fresh.length >= 140);
  for (const r of fresh) {
    const t = r.steps.join(' '); for (const [k, g] of r.items) if (g >= 40) assert.match(t, said(k), `${r.name}: ${k}`);
    if (r.items.some(([k]) => /^(chicken|thigh|turkey|turkeysteak|porkmince|porkfillet|sausage)$/.test(k))) assert.match(t, /cooked through|juices run clear/, r.name);
    if (r.items.some(([k]) => k === 'prawns')) assert.match(t, /pink/, r.name); if (r.items.some(([k]) => k === 'ricepouch')) assert.match(t, /steaming hot/, r.name);
    if (on(r, 's')) assert.match(t, /slow cooker/i, r.name); if (on(r, 'a')) assert.match(t, /air fry/i, r.name);
    if (/d/.test(r.meals)) assert.ok(r.n[6] >= (/[mf]/.test(r.has) ? 28 : 20), `${r.name} ${r.n[6]} g`);
  }
});
test('diet marks follow from the ingredients', () => {
  const MEAT = /chicken|turkey|beef|steak|lamb|pork|bacon|ham\b|sausage|chorizo|venison|liver/i, FISH = /salmon|cod\b|haddock|prawn|mackerel|tuna|sardine|bass|trout|mussel|crab|anchov|fish/i, DAIRY = /milk|yogurt|cheese|cheddar|feta|halloumi|mozzarella|parmesan|ricotta|butter$|quark|skyr|paneer|creme|whey/i;
  for (const k of Object.keys(D.ing)) { const n = D.ing[k].n, f = ING[k][3]; if (MEAT.test(n) && !/vegan/i.test(n)) assert.match(f, /m/, n); if (FISH.test(n)) assert.match(f, /f/, n); if (DAIRY.test(n) && !/soya|coconut|peanut/i.test(n)) assert.match(f, /d/, n); if (/\begg/i.test(n)) assert.match(f, /e/, n); if (/pork|bacon|\bham\b|chorizo/i.test(n)) assert.match(f, /p/, n); if (/almond|walnut|cashew|peanut|pistachio|pecan/i.test(n)) assert.match(f, /n/, n); if (/bread|flour$|pasta|orzo|couscous|bulgur|barley|filo|chapati|crumpet|soy sauce|miso|gochujang/i.test(n) && !/crispbread|gram|cornflour|gluten|sauce$/i.test(n)) assert.match(f, /g/i, n); }
  for (const r of L) { const f = new Set(r.items.flatMap(([k]) => [...ING[k][3]])); for (const x of 'mfpdeghnG') assert.equal(r.has.includes(x), f.has(x), `${r.name} ${x}`); if (!/[mfdeh]/.test(r.has)) assert.doesNotMatch(r.steps.join(' '), /\b(honey|feta|cheddar|chicken|prawns?|eggs?|mayonnaise)\b/i, r.name); }
  assert.ok(count(r => !/[mf]/.test(r.has)) >= 150); assert.ok(count(r => r.meals.includes('d') && !/[mfdeh]/.test(r.has)) >= 25);
});
test('every recipe has a cuisine, and there is something for every way of cooking', () => {
  for (const r of L) { assert.ok(W.includes(r.c), r.name); if (r.on) assert.match(r.on, /^a?p?z?s?o?w?r?t?k?$/, r.name); assert.equal(on(r, 'k'), r.n[0] < 450 && r.n[6] >= 25, r.name); }
  for (const c of W) assert.ok(count(r => r.c === c) >= 5, c); for (const [k, n] of Object.entries({ a: 25, p: 60, z: 40, s: 8, o: 30, w: 40, r: 20, t: 40, k: 30 })) assert.ok(count(r => on(r, k)) >= n, k);
});
test('every new ingredient can be drawn or is only a sauce, seasoning or binder', () => {
  const src = fs.readFileSync(new URL('../js/ui/dish.js', import.meta.url), 'utf8'), plain = /^(stock|puree|cornflour|honey|sugar|gravy|mustard|ketchup|soy|worcester|currypaste|coconut|oil|vegoil|sesame|garlic|ginger|mayo|flour|srflour|gramflour|breadcrumbs|milk|soyamilk|cocoa|tahini|protein|capers|custard|maple|gochujang|miso|hoisin|fishsauce|thaipaste|toms|passata|redlentil|kefir|pastasauce|lentilsoup|woknoodles)$/;
  for (const k of Object.keys(D.ing)) assert.ok(plain.test(k) || new RegExp(`[{ ]${k}: \\[`).test(src), k);
});
