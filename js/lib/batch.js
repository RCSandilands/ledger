// Cook once, eat it all week: what to make, how to share the pot, and where each portion waits.
import { addDays, daysBetween } from './dates.js';
const POTTED = /bake|broth|minestrone|soup|burrito|muffins|lasagne|pie|salad|box|paella/i, DAY = /^(rice|brownrice|pasta|whitepasta|noodles|naan|bread|sourdough|roll|wrap|yogurt|avocado|rocket|lettuce|couscous|herbs)$/, BREAD = /^(naan|bread|sourdough|roll|yogurt|avocado|rocket|lettuce)$/;
export const freezes = r => !!r.on?.includes('z'), packs = r => !!r.on?.includes('p'), airfry = r => !!r.on?.includes('a');
/** Ingredients for the pot, and those that are better cooked or added on the day. */
export function split(r) { const late = k => packs(r) && !freezes(r) ? false : POTTED.test(r.name) ? BREAD.test(k) && !/burrito|bake|moussaka/i.test(r.name) : DAY.test(k); return { pot: r.items.filter(([k]) => !late(k)), day: r.items.filter(([k]) => late(k)) }; }
/** Cooked food keeps two days in the fridge. After that it waits in the freezer. */
export const FRIDGE = 2;
export const place = (made, date) => daysBetween(made, date) <= FRIDGE ? 'fridge' : 'freezer';
/** Days to offer. What does not freeze has to be eaten within two days. */
export const span = (r, made) => Array.from({ length: freezes(r) ? 7 : FRIDGE + 1 }, (_, i) => addDays(made, i));
export const firstPick = (r, made) => { const m = r.meals.includes('d') ? ['d', 'l', 'd', 'd'] : r.meals.includes('l') ? ['l', 'l', 'l', 'l'] : ['b', 'b', 'b', 'b'], at = freezes(r) ? [0, 1, 3, 5] : [0, 1, 2]; return at.map((d, i) => ({ date: addDays(made, d), meal: m[i] === 'l' && !r.meals.includes('l') && !r.meals.includes('d') ? r.meals[0] : m[i] })); };
/** Portions the pot has to make. */
export const units = (n, x, y = 0) => Math.round(n * (x + y) * 100) / 100;
/** Shares out a finished pot by weight, so each person's plate matches their portion. */
export const shares = (grams, n, x, y = 0) => { const u = units(n, x, y); return u && grams > 0 ? { me: Math.round(grams * x / u / 5) * 5, them: y ? Math.round(grams * y / u / 5) * 5 : 0 } : null; };
/** A portion near the usual share of a day's energy for that meal. */
export function portionFor(kcal, meal, r) { const v = kcal * ({ b: .22, l: .3, d: .35, s: .1 }[meal] || .33) / r.n[0]; return Math.max(.5, Math.min(2.5, Math.round(v * 4) / 4)); }
/** Portions to move from the freezer to the fridge tonight, for tomorrow. */
export const thaw = (pots, now) => (pots || []).filter(p => p.meals.some(m => m.date === addDays(now, 1) && place(p.made, m.date) === 'freezer'));
