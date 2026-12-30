// The cookbook: how recipes are grouped, filtered and matched, and what someone thought of the ones they cooked.
import { allowed } from './eat.js';
const V = r => !/[mf]/.test(r.has), VG = r => !/[mfdeh]/.test(r.has), on = (r, x) => !!r.on?.includes(x), any = (r, re) => r.items.some(([k]) => re.test(k)), main = r => /[ld]/.test(r.meals);
export const CUISINES = { british: 'British', italian: 'Italian', spanish: 'Spanish', french: 'French', greek: 'Greek', turkish: 'Turkish', mideast: 'Middle Eastern', african: 'African', caribbean: 'Caribbean', indian: 'Indian', thai: 'Thai', viet: 'Vietnamese', chinese: 'Chinese', japanese: 'Japanese', korean: 'Korean', mexican: 'Mexican', american: 'American', other: 'From all over' };
const FAKE = new Set('prawn-noodle fish-chips tikka fajitas chickpea-curry af-chicken-chips af-tofu-rice af-halloumi-burger af-fishfinger egg-fried-rice steak-noodles prawn-curry chicken-gyros smoky-bean-quesadilla beef-tacos satay-chicken quick-ramen pizza-pitta batch-chicken-curry vegan-burger vegan-peanut-noodle tinga-tacos fish-tacos katsu thai-green-chicken pad-thai sweet-sour-chicken chicken-chow-mein jerk-chicken buffalo-burger nasi-goreng char-siu af-egg-chips tofu-chips paneer-style'.split(' ')), KIDS = new Set('tuna-potato beans-potato chicken-wrap omelette spag-bol cottage-pie shepherds roast-chicken sausage-mash fish-pie salmon-tray fajitas chicken-pasta tuna-pasta turkey-meatballs cauli-cheese af-meatballs af-sausage-tray af-jacket af-fishfinger gnocchi-sausage pizza-pitta chicken-pasta-salad turkey-wrap ham-pasta-box batch-lasagne batch-meatloaf batch-cottage-lentil banana-pancakes breakfast-wrap vegan-burger quick-ramen katsu egg-fried-rice toad filo-chicken-pie roast-beef salmon-pea-pasta sausage-bean-hotpot af-chicken-chips tofu-chips lentil-bol chicken-chow-mein'.split(' '));
/** 90 → 1 hour 30 minutes. */
export const took = m => { const h = Math.floor(m / 60), n = m % 60; return [h && `${h} hour${h > 1 ? 's' : ''}`, (n || !h) && `${n} minute${n === 1 ? '' : 's'}`].filter(Boolean).join(' '); };
/** [id, name, one line, which recipes, order they come in, plate colour]. c: £ a portion. */
export const SETS = [
  ['protein', 'High protein', 'At least 30 g in a portion', r => r.n[6] >= 30, (a, b) => b.n[6] / b.n[0] - a.n[6] / a.n[0], '#F4C02E'],
  ['quick', 'Ready in 15 minutes', 'For when you walk in hungry', r => r.mins <= 15 && main(r), (a, b) => a.mins - b.mins, '#F0A07C'],
  ['ten', 'Ready in 10', 'Hardly any cooking at all', r => r.mins <= 10 && main(r), (a, b) => a.mins - b.mins, '#CFC9FA'],
  ['cheap', 'Costs less', 'The cheapest dinners and lunches first', (r, c) => main(r) && c != null && c < 1.8 && r.n[6] >= 12, (a, b, c) => c(a) - c(b), '#4FC79A'],
  ['air', 'Air fryer', 'Crisp without the oil', r => on(r, 'a'), null, '#8FBCF2'], ['slow', 'Slow cooker', 'Put it on and go out', r => on(r, 's'), null, '#CFC9FA'], ['pan', 'One pan', 'Less washing up', r => on(r, 'o'), null, '#F7B9CF'],
  ['pack', 'Packed lunches', 'Good cold, or reheated at work', r => on(r, 'p'), null, '#E8DDBE'], ['freeze', 'Batch and freeze', 'Cook once, eat for a week', r => on(r, 'z'), null, '#8FBCF2'],
  ['before', 'Before training', 'Mostly carbs, easy on the stomach', r => on(r, 't') && r.n[3] * 4 >= r.n[0] * .48 && r.n[1] * 9 <= r.n[0] * .32, null, '#F4C02E'], ['after', 'After training', 'Protein and carbs to recover', r => on(r, 't') && r.n[6] >= 20 && r.n[3] >= 30, null, '#4FC79A'],
  ['light', 'Lighter meals', 'Filling, with plenty of veg', r => main(r) && r.n[0] <= 450 && r.veg >= 2, (a, b) => a.n[0] - b.n[0], '#F7B9CF'], ['veg', 'Vegetarian', 'No meat or fish', V, null, '#4FC79A'], ['vegan', 'Vegan', 'Plants only', VG, null, '#CFC9FA'],
  ['fakeaway', 'Fakeaways', 'Friday night, made at home', r => FAKE.has(r.id), null, '#F0A07C'], ['kids', 'Family favourites', 'Ones children tend to eat too', r => KIDS.has(r.id), null, '#F4C02E'], ['cupboard', 'From the cupboard', 'Tins, grains and eggs, not much fresh', r => on(r, 'w'), null, '#E8DDBE'], ['weekend', 'Weekend cooking', 'Roasts, pies and slow braises', r => on(r, 'r'), null, '#CFC9FA'], ['fish', 'Fish and seafood', 'Two portions a week is the usual advice', r => any(r, /^(salmon|cod|haddock|prawns|tuna|mackerel|sardines|smoked|seabass|trout|crab|mussels|tinsalmon)$/), null, '#8FBCF2'], ['fibre', 'High fibre', 'Beans, grains and veg', r => r.n[5] >= 10, (a, b) => b.n[5] - a.n[5], '#E8DDBE'], ['breakfast', 'Breakfasts', 'Sweet, savoury and make ahead', r => r.meals.includes('b'), null, '#F4C02E'], ['snack', 'Snacks and sweet things', 'Small, and worth eating', r => r.meals.includes('s'), null, '#F7B9CF'],
];
export const setOf = id => SETS.find(s => s[0] === id);
/** Recipes in a collection or a cuisine, best first. cost: r => £ a portion, or null before prices load. */
export function inSet(id, recipes, cost) { const s = setOf(id); if (!s) return CUISINES[id] ? recipes.filter(r => r.c === id) : []; const l = recipes.filter(r => s[3](r, cost?.(r))); return s[4] ? l.sort((a, b) => s[4](a, b, cost)) : l; }
/** o: { m meal, d diet letters, t minutes, p £ a portion, g grams of protein, c cuisine, k kit letter, mine } */
export const sift = (recipes, o, cost, eat) => recipes.filter(r => (!o.m || r.meals.includes(o.m)) && (!o.d || ![...o.d].some(x => r.has.includes(x))) && (!o.t || r.mins <= o.t) && (!o.p || !cost || cost(r) <= o.p) && (!o.g || r.n[6] >= o.g) && (!o.c || r.c === o.c) && (!o.k || on(r, o.k)) && (!o.mine || allowed(r, eat || {})));
/** Recipes most like this one: shared main ingredients count for more the bigger they are. */
export function alike(r, recipes, n = 4) {
  const tot = x => x.items.reduce((a, i) => a + i[1], 0), share = x => { const t = tot(x); return new Map(x.items.map(([k, g]) => [k, g / t])); }, me = share(r);
  return recipes.filter(x => x.id !== r.id && [...x.meals].some(m => r.meals.includes(m))).map(x => { let s = 0; for (const [k, v] of share(x)) s += Math.min(v, me.get(k) || 0); return [s + (x.c && x.c !== 'other' && x.c === r.c ? .12 : 0) + (Math.abs(x.mins - r.mins) < 10 ? .04 : 0), x]; }).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}
/** One dish to put at the top: suits the meal and how the person eats, changes daily, and is not something cooked this week. */
export function pick(recipes, o) {
  const ok = recipes.filter(r => r.meals.includes(o.meal) && allowed(r, o.eat || {}) && !(o.log?.[r.id]?.last > o.week)), l = ok.length ? ok : recipes.filter(r => r.meals.includes(o.meal)); if (!l.length) return null;
  const fav = l.filter(r => (o.log?.[r.id]?.s || 0) >= 4), h = [...o.day + o.meal].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261); return h % 4 === 0 && fav.length ? fav[(h >>> 4) % fav.length] : l[(h >>> 4) % l.length];
}
/** The things worth saying about a recipe in a word or two. */
export const tagsOf = r => [r.c && r.c !== 'other' && CUISINES[r.c], VG(r) ? 'Vegan' : V(r) && 'Vegetarian', on(r, 'a') && 'Air fryer', on(r, 's') && 'Slow cooker', on(r, 'o') && 'One pan', on(r, 'z') && 'Freezes well', on(r, 'p') && 'Packs well', r.n[5] >= 10 && 'High fibre'].filter(Boolean);
