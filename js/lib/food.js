// Nutrition sums and UK guidance. Every food carries eight figures per 100 g or 100 ml, always in this order.
export const N = ['kcal', 'fat', 'sat', 'carb', 'sug', 'fib', 'prot', 'salt'];
export const LABEL = { kcal: 'Energy', fat: 'Fat', sat: 'of which saturates', carb: 'Carbohydrate', sug: 'of which sugars', fib: 'Fibre', prot: 'Protein', salt: 'Salt' };
export const MEALS = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snacks']];
export const mealName = m => MEALS.find(x => x[0] === m)[1];
export const mealNow = (h = new Date().getHours()) => h < 11 ? 'b' : h < 15 ? 'l' : h < 17 ? 's' : h < 22 ? 'd' : 's';
export const SHOPS = [['T', 'Tesco'], ['S', "Sainsbury's"], ['A', 'Asda'], ['M', 'Morrisons'], ['D', 'Aldi'], ['L', 'Lidl'], ['W', 'Waitrose'], ['K', 'M&S'], ['C', 'Co-op'], ['I', 'Iceland'], ['O', 'Ocado'], ['P', 'Spar'], ['F', 'Farmfoods'], ['H', 'Holland & Barrett'], ['B', 'Boots']];
export const shopNames = s => [...(s || '')].map(c => SHOPS.find(x => x[0] === c)?.[1]).filter(Boolean);

export const zero = () => N.map(() => 0);
export const nutri = (per, g) => per.map(v => v == null ? null : v * g / 100);
export const add = (a, b) => a.map((v, i) => v + (b[i] || 0));
export const totals = items => items.reduce((a, i) => add(a, nutri(i.f.per, i.g)), zero());
/** Portions of fruit and veg: 80 g each. Anything over five portions of one food is not counted again. */
export const veg = items => Math.floor(items.reduce((a, i) => a + (i.f.v5 != null ? i.f.v5 * i.g / 100 : i.f.veg ? Math.min(2, i.g / 80) : 0), 0) + .05);
export const KJ = 4.184;
export const energy = (kcal, unit) => Math.round(unit === 'kJ' ? kcal * KJ : kcal).toLocaleString('en-GB');
export const eUnit = p => p?.energy === 'kJ' ? 'kJ' : 'kcal';
export const g1 = v => v == null ? '?' : v >= 10 ? String(Math.round(v)) : v < .05 ? '0' : String(Math.round(v * 10) / 10);
export const g2 = v => v == null ? '?' : v >= 1 ? g1(v) : String(Math.round(v * 100) / 100);

/** Front of pack colours, from the Department of Health and Food Standards Agency guide. Drinks use half the food limits; big portions turn red on their own. */
const FOOD = { fat: [3, 17.5, 21], sat: [1.5, 5, 6], sug: [5, 22.5, 27], salt: [.3, 1.5, 1.8] }, DRINK = { fat: [1.5, 8.75, 10.5], sat: [.75, 2.5, 3], sug: [2.5, 11.25, 13.5], salt: [.3, .75, .9] };
export function light(key, per100, portion, drink) {
  const t = (drink ? DRINK : FOOD)[key]; if (!t || per100 == null) return null;
  const big = portion > (drink ? 150 : 100) && per100 * portion / 100 > t[2];
  return per100 > t[1] || big ? 'high' : per100 > t[0] ? 'medium' : 'low';
}

/* Targets */
export const ACTIVITY = [[1.35, 'Mostly sitting', 'Desk work, little walking'], [1.5, 'Lightly active', 'On your feet some of the day, or 1 to 3 workouts a week'], [1.65, 'Active', 'On your feet most of the day, or 4 to 5 workouts a week'], [1.85, 'Very active', 'Physical job plus regular training']];
export const GOALS = [['lose', 'Lose fat'], ['keep', 'Stay the same'], ['gain', 'Build muscle']];
export const bmi = (kg, cm) => kg / (cm / 100) ** 2;
export const bmr = ({ sex, age, kg, cm }) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161);
/** Daily targets for a healthy adult, or a reason why Ledger will not set them. */
export function targets(b) {
  if (b.age < 18) return { stop: 'These sums are for adults. If you are under 18, eat to appetite and speak to a GP or school nurse before changing your diet.' };
  if (b.care) return { stop: 'Needs change in pregnancy, while breastfeeding and with some health conditions. Your midwife, GP or a dietitian can give you a safe target, and you can enter it yourself.' };
  const rest = b.rest || bmr(b), burn = b.burn || rest * b.act, i = bmi(b.kg, b.cm); let goal = b.goal, note = '';
  if (goal === 'lose' && i < 18.5) { goal = 'keep'; note = 'Your weight is already below the healthy range for your height, so this keeps you where you are. A GP can help if you are worried about your weight.'; }
  else if (goal === 'lose' && i < 20) { goal = 'keep'; note = 'Your weight is near the bottom of the healthy range for your height, so this keeps you where you are.'; }
  const pace = goal === 'lose' ? (b.pace === 'faster' ? .8 : .88) : goal === 'gain' ? (b.pace === 'faster' ? 1.12 : 1.06) : 1, floor = Math.max(rest, b.sex === 'male' ? 1500 : 1200);
  let kcal = burn * pace; if (kcal < floor) { kcal = floor; if (goal === 'lose') note = 'This is held at what your body uses at rest, which is the lowest Ledger will go.'; }
  kcal = Math.round(kcal / 10) * 10; const ref = Math.min(b.kg, 27 * (b.cm / 100) ** 2), prot = Math.round(Math.min(ref * (goal === 'lose' ? 2 : goal === 'gain' ? 1.8 : 1.6), kcal * .35 / 4) / 5) * 5, fat = Math.round(kcal * .3 / 9 / 5) * 5, carb = Math.round((kcal - prot * 4 - fat * 9) / 4 / 5) * 5;
  return { kcal, prot, fat, carb, fib: 30, salt: 6, note, rest: Math.round(rest), burn: Math.round(burn / 10) * 10, weekly: (kcal - burn) * 7 / 7700, goal };
}
export const waterGoal = b => b?.kg ? Math.min(3000, Math.max(1600, Math.round(b.kg * 30 / 250) * 250)) : 2000;

/* Usual portions, for foods sold loose or without a serving on the pack. Typical UK sizes, all editable. */
const P = [[/^milk choc|^milk, (cond|evap)/, [25, 'portion']], [/^ginger(, ground|bread)|^gingerbread/, [5, 'teaspoon']], [/^ginger, fresh/, [5, 'thumbnail piece']], [/^squash, (?!diluted)|butternut/, [80, 'portion']], [/^potato (wedges|waffle)/, [120, 'portion']], [/^(potato )?crisps|^tortilla chips/, [25, 'bag']], [/^mince pie/, [55, 'pie']], [/^quorn pieces/, [100, 'portion']], [/^apricots?, dried|^dates, dried|^figs, dried/, [30, 'small handful']], [/^yorkshire/, [30, 'small pudding']], [/^sausage rolls?/, [60, 'sausage roll']], [/^scotch egg/, [120, 'scotch egg']], [/^omelette/, [120, '2 egg omelette']], [/^sandwich/, [180, 'sandwich']], [/^gravy instant/, [5, 'teaspoon']], [/^gravy/, [70, 'ladle']], [/^spaghetti bol|^chilli con|^macaroni cheese/, [350, 'plate']], [/^salad cream/, [20, 'spoonful']], [/^salad/, [100, 'bowl']], [/^(broccoli|carrots?|cauliflower|cabbage|spinach|courgette|leeks?|swede|parsnips?|sweetcorn|green beans|runner beans|brussels|kale|asparagus|mushrooms|onions?|peppers|aubergine|beetroot)\b/, [80, 'portion']], [/^(cucumber|celery|lettuce)/, [50, 'portion']], [/^sweet potato/, [150, 'medium sweet potato']], [/^coleslaw/, [50, 'spoonful']], [/^doner/, [350, 'kebab']], [/powder|curry leaves|, dried$|spice/, [3, 'teaspoon']], [/\bpaste\b/, [20, 'tablespoon']], [/^banana (bread|split)/, [70, 'slice']], [/^eggs?, chicken, (whole|yolk)/, [57, 'medium egg']], [/^egg/, [57, 'egg']], [/^bagel/, [90, 'bagel']], [/^bread rolls/, [60, 'roll']], [/^bread, naan/, [130, 'naan']], [/^bread, pitta/, [60, 'pitta']], [/^bread, (garlic|malt)/, [35, 'slice']], [/^bread/, [38, 'slice']], [/^crumpet/, [50, 'crumpet']], [/^muffins, english/, [65, 'muffin']], [/^tortilla, /, [60, 'wrap']], [/^croissant/, [60, 'croissant']], [/weetabix/, [38, '2 biscuits']], [/shredded wheat/, [44, '2 biscuits']], [/^breakfast cereal/, [35, 'bowl']], [/^porridge oats, unfortified$/, [40, 'bowl, dry']], [/^porridge/, [220, 'bowl']], [/^muesli/, [50, 'bowl']], [/^oatcake/, [10, 'oatcake']], [/^crispbread/, [10, 'crispbread']],
  [/^bananas/, [100, 'medium banana']], [/^apples, eating, raw/, [120, 'apple']], [/^pears?, .*raw/, [140, 'pear']], [/^oranges/, [150, 'orange']], [/clementine|satsuma|mandarin/, [60, 'fruit']], [/^kiwi/, [60, 'kiwi']], [/^peaches, raw|^nectarine/, [130, 'fruit']], [/^plums/, [55, 'plum']], [/^avocado/, [70, 'half']], [/^(strawberr|raspberr|blueberr|blackberr|grapes|cherries|pineapple|mango|melon)/, [80, 'portion']], [/^(raisins|sultanas|apricots, dried|dates|figs, dried|prunes)/, [30, 'small handful']], [/^tomatoes, (standard|cherry)/, [80, 'tomato']],
  [/^potatoes, .*baked/, [180, 'medium potato']], [/^potato chips.*(takeaway|outlets|from)/, [240, 'takeaway portion']], [/^potato chips/, [165, 'portion']], [/^potato.*mash/, [180, 'portion']], [/^potato/, [175, 'portion']], [/^(rice|pasta|noodles|couscous|quinoa|bulgur).*(boiled|cooked)/, [180, 'portion, cooked']], [/^(rice|pasta|noodles|couscous|quinoa).*(raw)/, [75, 'portion, dry']], [/^baked beans/, [200, 'half a tin']], [/^beans|^lentils|^peas/, [80, 'portion']],
  [/^milk/, [200, 'glass']], [/^cheese, cottage|^cheese, quark/, [100, 'portion']], [/^cheese/, [30, 'matchbox size']], [/^yogurt|^fromage/, [125, 'pot']], [/^butter|spread/, [10, 'thin spread on 1 slice']], [/^cream|^creme/, [30, '2 tablespoons']], [/^oil/, [11, 'tablespoon']], [/^(honey|jam|marmalade|peanut butter)/, [15, 'heaped teaspoon']], [/^sugar/, [4, 'teaspoon']], [/^(mayonnaise|salad cream|tomato ketchup|houmous|chutney)/, [20, 'spoonful']],
  [/^bacon/, [25, 'rasher']], [/^sausages/, [50, 'sausage']], [/^ham/, [25, 'slice']], [/^(chicken|turkey), breast/, [130, 'breast']], [/^(chicken|turkey|beef|lamb|pork)/, [120, 'portion']], [/^burger|beefburger/, [90, 'burger']], [/^salmon, smoked/, [50, 'portion']], [/^(salmon|cod|haddock|plaice|trout|mackerel|sea bass)/, [130, 'fillet']], [/^tuna, canned/, [102, 'small tin, drained']], [/^prawns/, [80, 'portion']], [/^fish fingers/, [28, 'fish finger']],
  [/^(almonds|cashew|walnuts|peanuts|brazil|hazelnut|mixed nuts|pistachio|pecan)/, [28, 'small handful']], [/seeds/, [10, 'tablespoon']], [/^chocolate/, [25, '4 to 6 squares']], [/^(potato )?crisps|crisps/, [25, 'bag']], [/biscuits?/, [13, 'biscuit']], [/^(cake|sponge|fruit cake|victoria)/, [65, 'slice']], [/^ice cream/, [75, '2 scoops']], [/^(soup)/, [220, 'bowl']], [/^(beer|lager|cider|stout|bitter)/, [568, 'pint']], [/^wine/, [175, 'medium glass']], [/^(gin|vodka|whisky|rum|brandy|spirits)\b/, [25, 'single measure']], [/^(tea|coffee)/, [260, 'mug']], [/juice/, [150, 'small glass']], [/^(cola|lemonade|squash|fruit drink)/, [330, 'can']], [/\bpies?\b|lasagne|curry|korma|casserole|stew|bolognese|chilli con/, [300, 'portion']], [/^pizza/, [150, 'half']]];
export const portionOf = name => { const n = name.toLowerCase(), hit = P.find(([re]) => re.test(n)); return hit ? { g: hit[1][0], label: hit[1][1] } : null; };
const LIQUID = /^(milk|soya milk|oat|beer|lager|cider|stout|bitter|wine|gin|vodka|juice|cola|lemonade|tea,|coffee|squash)|juice|drink/i;
const VEG = /^(D[GFI]|DB|F[AC]?)$/;
export function genericFood(r) {
  const [code, full, group] = r, per = r.slice(3, 11), name = r[11] || full, liquid = /^(P|Q)/.test(group) || (LIQUID.test(full) && /^B/.test(group));
  return { id: 'g' + code, src: 'g', name, brand: '', per, unit: 'g', ...(liquid && /^(P|Q)/.test(group) && { drink: 1 }), sv: portionOf(full), ...(r[11] && { std: 1, full }), ...(VEG.test(group) && !/crisps|juice|chips|dried, raw/i.test(full) && { veg: 1 }) };
}
export function shopFood(line) {
  const f = line.split('\t'), n = i => f[i] === '' || f[i] == null ? null : +f[i], drink = f[16]?.includes('d');
  const sv = n(4) && !(n(4) >= 300 && /^\d/.test(f[5])) ? { g: n(4), label: f[5] || 'serving' } : null;
  return { id: 'b' + f[0], src: 'o', code: f[0], name: f[1], brand: f[2], qty: f[3], per: [n(7), n(8), n(9), n(10), n(11), n(12), n(13), n(14)], unit: drink ? 'ml' : 'g', ...(drink && { drink: 1 }), sv, pack: n(6), shops: f[15], ...(f[16]?.includes('v') && { veg: 1 }) };
}
/** Keep only what the diary needs, so years of days stay small. */
export const slim = f => { const { id, src, code, name, brand, per, unit, drink, sv, pack, veg, v5, shops, qty, rid } = f, o = { id, src, name, per, unit }; for (const [k, v] of Object.entries({ code, brand, drink, sv, pack, veg, v5, shops, qty, rid })) if (v) o[k] = v; return o; };
export const amountText = (f, g) => { const unit = f.unit || 'g'; if (f.unit === 'portion') { const n = Math.round(g) / 100; return `${g1(n)} ${n === 1 ? 'portion' : 'portions'}`; } const s = f.sv, k = s && g / s.g; return s && k > .2 && Math.abs(k * 4 - Math.round(k * 4)) < .02 ? `${times(k, s.label)}, ${g1(g)} ${unit}` : `${g1(g)} ${unit}`; };
const FR = { .25: '¼', .5: '½', .75: '¾' };
export const frac = k => { const w = Math.floor(k + .001), r = Math.round((k - w) * 4) / 4; return r === 1 ? String(w + 1) : (w || !r ? String(w) : '') + (FR[r] || ''); };
export const times = (k, label) => k === 1 ? (/^\d/.test(label) ? label : `1 ${label}`) : `${frac(k)} × ${label}`;

const FOLD = { à: 'a', á: 'a', â: 'a', ã: 'a', ä: 'a', å: 'a', ç: 'c', è: 'e', é: 'e', ê: 'e', ë: 'e', ì: 'i', í: 'i', î: 'i', ï: 'i', ñ: 'n', ò: 'o', ó: 'o', ô: 'o', õ: 'o', ö: 'o', ù: 'u', ú: 'u', û: 'u', ü: 'u' };
/** Lower case without accents, and always the same length, so positions still line up. */
export const fold = s => s.toLowerCase().replace(/[à-ü]/g, c => FOLD[c] || c);
const ALT = { yogurt: ['yoghurt'], yoghurt: ['yogurt'], houmous: ['hummus'], hummus: ['houmous'], omelette: ['omelet'], doughnut: ['donut'], donut: ['doughnut'], coke: ['coca'], courgette: ['zucchini'], aubergine: ['eggplant'], prawn: ['shrimp'], wholemeal: ['wholewheat'] };
export const terms = q => fold(q).replace(/[^a-z0-9%&' ]+/g, ' ').split(' ').filter(Boolean).map(w => { const s = w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.replace(/ies$/, 'y').replace(/s$/, '') : w, y = /ies$/.test(w) ? [w.slice(0, -3)] : []; return [...new Set([y[0] || s, ...(ALT[s] || [])])]; });
const LET = /[a-z0-9]/, at = (hay, w) => { let i = hay.indexOf(w); while (i >= 0) { if (!i || !LET.test(hay[i - 1])) return i; i = hay.indexOf(w, i + 1); } return -1; };
export const match = (hay, T) => T.every(alts => alts.some(w => at(hay, w) >= 0));
/** Higher is better. Whole-name and early matches win, then short plain names. */
export function score(name, T) {
  const n = fold(name); let s = 0;
  T.forEach((alts, i) => { let b = -1; for (const w of alts) { const p = at(n, w); if (p >= 0 && (b < 0 || p < b)) { b = p; if (!LET.test(n[p + w.length] || ' ') || /^(s|es)\b/.test(n.slice(p + w.length))) s += 3; } } if (b === 0) s += 6; else if (b > 0) s += 3 - Math.min(2, b / 20); });
  return s - n.length / 25;
}
/** A barcode as the food list writes it, or null if the digits cannot be a barcode. */
export function barcode(raw) {
  let d = String(raw).replace(/\D/g, ''); if (d.length === 14 && d[0] === '0') d = d.slice(1); if (d.length === 12) d = '0' + d; if (d.length !== 8 && d.length !== 13) return null;
  const x = d.padStart(14, '0'), s = [...x.slice(0, 13)].reduce((a, c, i) => a + c * (i % 2 ? 1 : 3), 0); return (10 - s % 10) % 10 === +x[13] ? d : null;
}
/** Read a product from the Open Food Facts web service. */
export function onlineFood(code, p) {
  const n = p?.nutriments || {}, v = k => typeof n[k + '_100g'] === 'number' ? n[k + '_100g'] : n[k + '_100g'] ? +n[k + '_100g'] : null, kcal = v('energy-kcal') ?? (v('energy-kj') ?? v('energy')) / KJ;
  const name = (p?.product_name_en || p?.product_name || '').trim(); if (!name || !(kcal >= 0) || v('fat') == null || v('carbohydrates') == null || v('proteins') == null) return null;
  const drink = (p.categories_tags || []).includes('en:beverages'), sq = +p.serving_quantity;
  return { id: 'b' + code, src: 'w', code, name: name.slice(0, 90), brand: (p.brands || '').split(',')[0].trim(), qty: p.quantity || '', per: [Math.round(kcal), v('fat'), v('saturated-fat'), v('carbohydrates'), v('sugars'), v('fiber'), v('proteins'), v('salt')], unit: drink ? 'ml' : 'g', ...(drink && { drink: 1 }), sv: sq >= 2 && sq <= 1000 ? { g: sq, label: 'serving' } : null, pack: +p.product_quantity || null };
}
/** Does the energy on a label roughly match its fat, carbs and protein? Catches typing slips. */
export const addsUp = per => { const e = per[1] * 9 + per[3] * 4 + per[6] * 4 + (per[5] || 0) * 2; return Math.abs(e - per[0]) <= Math.max(35, .3 * Math.max(e, per[0])); };
