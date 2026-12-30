// What food costs. Average prices come from the Office for National Statistics each month, a few are typical shop prices,
// and anything read from the person's own receipts beats both.
import { daysBetween, addDays } from './dates.js';
/** Ingredient: [ONS name, grams in one of those]. Leave the grams out where the ONS gives the size. */
const ONS = {
  oats: ['Oats or porridge'], milk: ["Milk - cow's (semi-skimmed, fresh)"], soyamilk: ['Milk - oat'], berries: ['Fruit - frozen'], honey: ['Honey'], banana: ['Bananas'], peanutbutter: ['Peanut butter'], apple: ['Apples - not cooking'], seeds: ['Seeds - singular or mixed'], blueberry: ['Blueberries'],
  weetabix: ['Cereal - non-sugary'], shredded: ['Cereal - non-sugary'], muesli: ['Cereal - non-sugary'], strawberry: ['Strawberries'], pear: ['Pears'], egg: ['Eggs - free-range', 684], bread: ['Bread - sliced wholemeal or brown'], butter: ['Butter - dairy (block or tub)'], sourdough: ['Bread - gluten-free or premium (e.g. sourdough)'], mushroom: ['Mushrooms'],
  oil: ['Oil - olive', 690], beans: ['Baked beans'], cheddar: ['Cheese - Cheddar'], bacon: ['Pork - bacon (e.g. joint, rasher)'], tomato: ['Tomatoes'], ketchup: ['Condiments - tomato ketchup'], smoked: ['Fish - smoked salmon or trout'], cucumber: ['Cucumber', 350], lemon: ['Lemons', 100], sausage: ['Pork sausages'], avocado: ['Avocados', 140],
  carrot: ['Carrots'], onion: ['Onions'], redonion: ['Onions'], potato: ['Potatoes - white'], cannellini: ['Beans - canned or jarred (excl. baked beans)', 240], chickpeas: ['Beans - canned or jarred (excl. baked beans)', 240], butterbeans: ['Beans - canned or jarred (excl. baked beans)', 240], kidney: ['Beans - canned or jarred (excl. baked beans)', 240], roll: ['Bread - rolls, baps or buns', 360], tuna: ['Fish - canned tuna', 105],
  sweetcorn: ['Sweetcorn - canned or jarred', 205], mayo: ['Condiments - mayonnaise', 480], lettuce: ['Lettuce', 300], rocket: ['Leafy salad bag'], wrap: ['Wraps and tortillas (without filling)'], chicken: ['Chicken - fillet or steak'], houmous: ['Houmous'], ham: ['Pork or ham - cooked (e.g. slices, chunks, or pieces)'], couscous: ['Couscous - dry'], courgette: ['Courgette'], newpot: ['Potatoes - baby, new or salad'],
  noodles: ['Noodles - Asian-style'], prawns: ['Seafood - frozen prawns and shrimps'], flour: ['Flour - self-raising'], toms: ['Tomatoes - canned or jarred'], whitepasta: ['Pasta - dry'], pasta: ['Pasta - dry'], parm: ['Cheese - parmesan and similar products'], mince: ['Beef - minced or diced'], stewing: ['Beef - minced or diced'], steak: ['Beef - steak or chops'], rice: ['Rice - basmati or jasmine'], peas: ['Peas - frozen'], savoy: ['Cabbage', 550],
  broccoli: ['Broccoli'], cod: ['Fish - fresh cod'], salmon: ['Fish - fresh salmon'], greenbeans: ['Beans - fresh (excl. soya or edamame)'], sugar: ['Sugar - white'], pork: ['Pork - steak or chops'], sweetpot: ['Potatoes - sweet'], cauli: ['Cauliflower', 650], grapes: ['Grapes'], orange: ['Oranges', 160], darkchoc: ['Chocolate - plain or flavoured'], mango: ['Mangoes (fresh)', 300], raspberry: ['Raspberries'], kiwi: ['Kiwis', 75], plum: ['Plums'], cabbage: ['Cabbage', 550], redcabbage: ['Cabbage', 550], microrice: ['Rice - microwave'], gammon: ['Pork - gammon (e.g. joint, rasher)'], pineapple: ['Pineapple (fresh)', 900], ricecake: ['Rice cakes'], tortilla: ['Wraps and tortillas (without filling)'], softcheese: ['Cheese - spreadable'], whitecabbage: ['Cabbage', 550], melon: ['Melons', 1200], porkfillet: ['Pork - strips'], lambsteak: ['Lamb - steaks, chops or fillets'], beefjoint: ['Beef - joints'], liver: ['Offal - liver'], jam: ['Jam or conserve'],
  cookedchicken: ['Chicken - cooked (e.g. slices, chunks, or pieces)'], beefburger: ['Beef - burgers'], fishfinger: ['Fish - breaded or battered (e.g. fingers and goujons)'], vegsausage: ['Vegetarian sausages'], mixedveg: ['Mixed vegetables - frozen'], ovenchips: ['Frozen potato chips and wedges (incl. sweet)'],
};
/** Not in the official list, or only as something quite different: [£ a kilo, grams in a usual pack]. Typical UK supermarket prices. */
const TYPICAL = {
  almonds: [10, 200], sultanas: [3.2, 500], yogurt: [1.7, 500], quark: [5, 250], cocoa: [10, 250], greek: [3.2, 500], cherry: [5.5, 250], spinach: [6, 200], muffin: [2.6, 260], bagel: [3.4, 450], tofu: [6.5, 280], walnuts: [11, 200], redlentil: [2.6, 500], garlic: [7, 0], puree: [5, 200], stock: [12, 0], leek: [2.9, 0], cottage: [4, 300], pepper: [3.8, 0], chutney: [5, 300], mustard: [6, 200], celery: [1.7, 0], feta: [9.5, 200], olives: [8, 160], pitta: [2.6, 360], halloumi: [11.5, 225],
  herbs: [35, 30], mackerel: [13, 200], beetroot: [2.4, 300], horseradish: [8, 180], sardines: [7, 90], mangetout: [7.5, 160], soy: [8, 150], sesame: [14, 250], springonion: [6, 100], lentil: [4, 250], squash: [1.7, 0], worcester: [10, 150], gravy: [9, 170], lamb: [11, 500], swede: [1.3, 0], vegoil: [2.2, 1000], haddock: [17, 0], cornflour: [4, 250], creme: [3.6, 300], pakchoi: [5, 250], ginger: [4, 0], currypaste: [9, 200], passata: [1.4, 500], coconut: [2.8, 400], naan: [5, 260], cashews: [12, 200], pesto: [8, 190], chilli: [10, 60],
  risotto: [3.2, 500], aubergine: [3.2, 0], ricotta: [4.8, 250], mozz: [6.8, 125], parsnip: [1.7, 500], turkey: [7.5, 500], quorn: [9, 300], quinoa: [6.5, 300], thigh: [7.8, 0], soyayog: [4.2, 500], brownrice: [2.7, 1000], tahini: [10, 300], oatcake: [5.2, 250], crispbread: [5.5, 250], dates: [7, 200],
  skyr: [4.4, 450], crumpet: [2.9, 330], lime: [3.4, 0], blackbeans: [2.6, 235], greenpepper: [3.8, 0], dill: [35, 20], mint: [30, 30], miso: [16, 150], sesameseeds: [9, 100], gramflour: [2.6, 1000], protein: [26, 500], maple: [16, 250], rhubarb: [6, 400], chia: [10, 200], custard: [5, 300], coconutflakes: [14, 100], paneer: [9.5, 225], chapati: [4, 400], kale: [4.5, 200], chorizo: [13, 225], ricenoodles: [6, 300], beansprouts: [2.6, 300], fishsauce: [11, 150], splitpea: [2.6, 500], thaipaste: [10, 200], kimchi: [11, 300], gochujang: [13, 200], anchovy: [32, 50], radish: [3.4, 240],
  pomegranate: [11, 110], bulgur: [3.4, 500], broadbeans: [2.6, 750], edamame: [4.4, 500], fennel: [4.2, 0], peach: [3.6, 400], basil: [28, 30], tinsalmon: [12, 170], tempeh: [13, 200], crab: [38, 100], filo: [6, 270], asparagus: [11, 200], orzo: [3, 500], breadcrumbs: [4.4, 250], ricepouch: [4.4, 250], peanuts: [5.5, 200], porkmince: [6.2, 500], hoisin: [8, 200], lambleg: [13, 500], springgreens: [2.6, 500], gherkin: [4.4, 340], okra: [8, 175], blackeye: [2.6, 235], plantain: [2.8, 0], apricot: [8.5, 250], seabass: [23, 180], capers: [15, 60],
  polenta: [3.6, 500], gnocchi: [3, 500], barley: [2.2, 500], sprouts: [2.8, 500], soyamince: [7, 300], venison: [16, 400], celeriac: [2.2, 0], trout: [18, 240], mussels: [9, 450], porkshoulder: [6, 0], turkeysteak: [9.5, 400], srflour: [1.1, 0], pistachio: [20, 150], popcorn: [4, 500], goats: [15, 125], pecan: [16, 150],
  smokedtofu: [11, 200], falafelpack: [8, 200], stirfryveg: [4.2, 320], cherries: [5.5, 400], satsuma: [2.8, 600], jarpepper: [5, 460], filledpasta: [7, 300], woknoodles: [4.4, 300], granola: [5.5, 500], kefir: [2.3, 1000], rye: [4, 500], mackereltin: [8, 125], yorkshire: [6.5, 240], pastasauce: [3.4, 500], lentilsoup: [2.6, 400],
};
const AISLE = { P: 4, M: 10, D: 5.5, B: 3.4, C: 5, F: 4.5 };
// Bought once and used for weeks, so a meal or a week only pays for what it uses.
const JAR = new Set('oil vegoil sesame soy honey flour cornflour sugar puree stock mustard worcester gravy ketchup mayo garlic ginger currypaste chutney horseradish tahini cocoa seeds pesto peanutbutter butter oats rice brownrice sultanas miso vinegar harissa maple parm fishsauce thaipaste gochujang gramflour srflour sesameseeds chia custard breadcrumbs popcorn protein kimchi oystersauce hoisin sriracha capers cumin paprika'.split(' '));
export const known = k => !!(ONS[k] || TYPICAL[k]), official = k => !!ONS[k], onsNames = () => [...new Set(Object.values(ONS).map(x => x[0]))];
const cells = line => { const out = []; let s = '', q = false; for (const c of line) { if (c === '"') q = !q; else if (c === ',' && !q) { out.push(s); s = ''; } else s += c; } out.push(s.trim()); return out; };
/** The ONS file of monthly averages, cut down to the foods used here: { date: '2026-11', at: { name: [now, a year ago or null] } } */
export function readPrices(csv, names = onsNames()) {
  const l = csv.split(/\r?\n/), head = cells(l[0]), want = new Set(names), last = head.length - 1, y = head.findIndex(h => h === `${+head[last].slice(0, 4) - 1}${head[last].slice(4)}`); if (head[0] !== 'ID_NAME' || !/^\d{4}-\d\d-\d\d$/.test(head[last])) throw new Error('That is not the price file.');
  const at = {}; for (const row of l.slice(1)) { const c = cells(row); if (!want.has(c[0])) continue; const v = parseFloat(c[last]), w = parseFloat(c[y]); if (v > 0) at[c[0]] = [v, w > 0 ? w : null]; }
  return { date: head[last].slice(0, 7), at };
}
/** Newer prices laid over the ones that came with Ledger. A price that has doubled or halved is a change of pack, not of price, so it is left out. */
export function newer(base, got) {
  if (!got || got.date <= base.date) return base; const at = { ...base.at };
  for (const [n, v] of Object.entries(got.at)) { const b = base.at[n]; if (b && v[0] / b[0] < 1.8 && v[0] / b[0] > .55) at[n] = v; } return { ...base, date: got.date, at };
}
/* ---------- shops ----------
   How each supermarket compares with the average, from the Which? basket of 83 everyday things in November 2026: [with its loyalty card, without].
   The average is weighted roughly by how much of the country shops at each. A shop that is not in the basket is taken as average. */
const BASKET = { tesco: [177.29, 182.07], sainsburys: [178.19, 187.19], asda: [174.62], aldi: [151.14], lidl: [151.88], morrisons: [178.78, 179.33], waitrose: [212.48], ocado: [197.42] }, MIDDLE = 174.2;
/** Every shop a list can be made for: [key, name, loyalty card, letter used in food searches]. */
export const SHOPS = [['tesco', 'Tesco', 'Clubcard', 'T'], ['sainsburys', 'Sainsbury’s', 'Nectar', 'S'], ['asda', 'Asda', '', 'A'], ['aldi', 'Aldi', '', 'D'], ['lidl', 'Lidl', '', 'L'], ['morrisons', 'Morrisons', 'More card', 'M'], ['waitrose', 'Waitrose', '', 'W'], ['ocado', 'Ocado', '', 'O'], ['ms', 'M&S', '', 'K'], ['coop', 'Co-op', '', 'C'], ['iceland', 'Iceland', '', 'I']];
export const BASKET_DATE = 'November 2026', shopKey = s => { const k = String(s || '').toLowerCase().replace(/[^a-z]/g, ''); return SHOPS.find(x => x[0] === k || x[3].toLowerCase() === k)?.[0] || ''; }, shopName = k => SHOPS.find(x => x[0] === k)?.[1] || '', rated = k => !!BASKET[k];
/** How a shop's prices sit against the average, where 1 is the same. */
export const levelOf = (k, card = true) => { const b = BASKET[k]; return b ? (card ? b[0] : b[1] || b[0]) / MIDDLE : 1; };
/** The same price book, priced for one shop. */
export const atShop = (book, shop, card = true) => book && { ...book, shop: shop || '', card };
const SEARCH = { tesco: 'https://www.tesco.com/shop/en-GB/search?query=', sainsburys: 'https://www.sainsburys.co.uk/gol-ui/SearchResults/' };
/** Where to look something up at a shop. Two have a search page that can be opened directly; for the rest it is a web search naming the shop. */
export const direct = k => !!SEARCH[k];
export const findAt = (shop, name) => { const q = name.replace(/\(.*?\)|,.*$/g, '').trim().toLowerCase(); return SEARCH[shop] ? SEARCH[shop] + encodeURIComponent(q) : `https://www.google.com/search?q=${encodeURIComponent(`${shopName(shop) || 'supermarket'} ${q}`)}`; };
/** £ for a gram. book: { date, size: { name: grams }, at, shop, card }. own: { key: { p: £ a kilo, date, shop } }. A price paid at one shop is carried to another by how the two compare. */
export function perGram(k, book, own, aisle) {
  const here = levelOf(book?.shop, book?.card), o = ONS[k], v = o && book?.at[o[0]];
  if (own?.[k]?.p > 0) { const from = shopKey(own[k].shop); return own[k].p / 1000 * (book?.shop && from && from !== book.shop ? here / levelOf(from, book.card) : 1); }
  return (v ? v[0] / (o[1] || book.size[o[0]]) : (TYPICAL[k]?.[0] ?? AISLE[aisle] ?? 5) / 1000) * here;
}
const LOOSE = /^(apple|banana|pear|carrot|onion|redonion|potato|newpot|tomato|mushroom|courgette|broccoli|greenbeans|grapes|chicken|mince|stewing|steak|pork|cod|salmon|sausage|bacon|cheddar|sweetpot|parm|blueberry|strawberry|prawns|plum|raspberry|lambsteak|beefjoint|gammon|liver)$/;
const sizeOf = (k, book) => k === 'egg' ? 342 : TYPICAL[k]?.[1] || ONS[k]?.[1] || book?.size?.[ONS[k]?.[0]] || 0;
const packOf = (k, book) => JAR.has(k) || LOOSE.test(k) ? 0 : sizeOf(k, book);
/** Something kept in the cupboard and used for weeks, so it is not on every shop. */
export const keeps = k => JAR.has(k);
/** How a row is bought: whole packs of a size, or n 0 for something weighed or sold loose. */
export function packs(k, g, book) { const size = packOf(k, book); return size ? { n: Math.max(1, Math.ceil(g / size - .08)), size } : { n: 0, size: 0 }; }
/** What one jar, bottle or bag of a cupboard thing costs. */
const JARS = { garlic: 60, ginger: 100, stock: 80, srflour: 1500 }; export const jarCost = (k, ing, book, own) => (sizeOf(k, book) || JARS[k] || 200) * perGram(k, book, own, ing[k]?.a);
/** The size someone is likely to have bought, to start the price form with. */
export const usualSize = (k, book) => LOOSE.test(k) ? /^(blueberry|raspberry|mushroom|greenbeans|strawberry|bacon|parm|prawns)$/.test(k) ? 250 : 1000 : sizeOf(k, book) || 500;
/** One portion of a recipe, in pounds. */
export const portion = (r, ing, book, own) => r.items.reduce((a, [k, g]) => a + g * perGram(k, book, own, ing[k]?.a), 0) + r.extra.length * .02;
/** What a shopping list row comes to. Things sold in packs are counted in whole packs. */
export function rowCost(k, g, ing, book, own) { const p = packs(k, g, book); return (p.n ? p.n * p.size : g) * perGram(k, book, own, ing[k]?.a); }
/**
 * What a list comes to at the till. Cupboard things count only once someone says they need one, and then as a whole jar.
 * need: { key: 1 }, at: { key: shop } for things being bought somewhere else, skip: key => already in the basket.
 */
export function till(rows, { ing, book, own, need = {}, at = {}, skip }) {
  return rows.reduce((a, r) => { if (!ing[r.k] || skip?.(r.k)) return a; const b = at[r.k] ? atShop(book, at[r.k], book.card) : book; return a + (keeps(r.k) ? need[r.k] ? jarCost(r.k, ing, b, own) : 0 : rowCost(r.k, r.g, ing, b, own)); }, 0);
}
/** The same list at every shop with a published comparison, cheapest first. */
export const compare = (rows, o) => SHOPS.filter(s => rated(s[0])).map(([k, name]) => ({ k, name, v: till(rows, { ...o, at: {}, book: atShop(o.book, k, o.book.card) }) })).sort((a, b) => a.v - b.v);
export const pounds = (v, short) => short && v >= 20 ? `£${Math.round(v)}` : v < 1 ? `${Math.round(v * 100)}p` : `£${v.toFixed(2)}`;
/** What changed most in a year among the foods someone buys. */
export function movers(keys, book, n = 4) { const seen = new Set(), l = []; for (const k of keys) { const o = ONS[k]?.[0], v = o && book.at[o]; if (!v?.[1] || seen.has(o)) continue; seen.add(o); l.push({ k, by: v[0] / v[1] - 1, now: v[0] }); } return l.filter(x => Math.abs(x.by) >= .02).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, n); }
/** Grams of protein for a pound, best first. */
export const proteinValue = (ing, book, own) => Object.keys(ing).filter(k => known(k) && ing[k].p[6] >= 6 && !JAR.has(k) || k === 'oats').filter(k => ing[k]).map(k => ({ k, g: ing[k].p[6] / 100 / perGram(k, book, own, ing[k].a) })).sort((a, b) => b.g - a.g);
/* ---------- the budget ---------- */
export const weekOf = (d, first = 0) => { const wd = (new Date(d + 'T12:00').getDay() + 6) % 7; return addDays(d, -((wd - first + 7) % 7)); };
/** b: { goal, first (0 Monday), spend: [{ id, date, v, shop }] } */
export function weekSpend(b, now) { const from = weekOf(now, b?.first), to = addDays(from, 6), l = (b?.spend || []).filter(s => s.date >= from && s.date <= to), spent = Math.round(l.reduce((a, s) => a + s.v, 0) * 100) / 100; return { from, to, list: l, spent, goal: b?.goal || 0, left: Math.round(((b?.goal || 0) - spent) * 100) / 100, days: daysBetween(now, to) + 1 }; }
export function weeks(b, now, n = 8) { const at = weekOf(now, b?.first); return Array.from({ length: n }, (_, i) => { const from = addDays(at, -7 * (n - 1 - i)), to = addDays(from, 6); return { from, v: (b?.spend || []).filter(s => s.date >= from && s.date <= to).reduce((a, s) => a + s.v, 0) }; }); }
export const LICENCE = 'Average prices are from the Office for National Statistics, under the Open Government Licence v3.0.', URL = 'https://raw.githubusercontent.com/ONSdigital/cpi-items-actions/main/avgprice.csv';
