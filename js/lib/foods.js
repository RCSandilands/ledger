// Finds foods: this phone's own foods first, then everyday foods, then the UK shop list in a background worker.
import { S } from './store.js';
import { genericFood, shopFood, terms, match, score, fold, onlineFood, slim } from './food.js';
let worker, seq = 0; const waiting = new Map();
function ask(m) {
  if (!worker) { worker = new Worker(new URL('./food-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); }; worker.onerror = () => { waiting.forEach(f => f({ error: 'load' })); waiting.clear(); worker = null; }; }
  return new Promise((ok, no) => { const id = ++seq; waiting.set(id, r => r.error ? no(new Error(r.error)) : ok(r.ok)); worker.postMessage({ id, ...m }); });
}
export const warm = () => ask({}).catch(() => {});
const json = (path, make) => { let p; return () => p ||= fetch(new URL('../../data/food/' + path, import.meta.url)).then(r => { if (!r.ok) throw new Error('load'); return r.json(); }).then(make).catch(e => { p = null; throw e; }); };
export const generics = json('generic.json', l => l.map(genericFood).map(f => ({ ...f, k: fold(f.name + ' ' + (f.full || '')) })));
export const recipeBook = json('recipes.json', d => ({ ...d, map: new Map(d.recipes.map(r => [r.id, r])) }));
const own = f => S.foods.find(x => x.id === f.id) || f;
export async function searchGeneric(q) { const T = terms(q); return (await generics()).filter(f => match(f.k, T)).map(f => [score(f.name, T) + (f.std ? 8 : 0), f]).sort((a, b) => b[0] - a[0]).slice(0, 40).map(x => own(x[1])); }
export const searchShops = async (q, shop) => (await ask({ q, shop })).map(l => own(shopFood(l)));
export const searchOwn = q => { const T = terms(q); return S.foods.filter(f => !f.hide && (!T.length || match(fold(f.name + ' ' + (f.brand || '')), T))); };
/** A scanned product: your own copy first, then the built-in list. */
export async function byBarcode(code) { const mine = S.foods.find(f => f.code === code); if (mine) return mine; const l = await ask({ code }); return l ? shopFood(l) : null; }
/** Sends the barcode, and nothing else, to Open Food Facts. */
export async function lookOnline(code) {
  const r = await fetch(`https://uk.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,quantity,product_quantity,serving_quantity,nutriments,categories_tags`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
  if (r.status === 404) return null; if (!r.ok) throw new Error('site'); const d = await r.json(); return d.product ? onlineFood(code, d.product) : null;
}
/** Foods logged before, most used lately first, each with the amount last used. */
export function recents(meal, max = 40) {
  const m = new Map(); Object.keys(S.diary).sort().slice(-90).forEach((d, i) => S.diary[d].items.forEach(it => { if (it.f.src === 'q') return; const o = m.get(it.f.id) || { f: it.f, s: 0 }; o.s = o.s * .97 + 1 + (it.meal === meal ? 1.5 : 0) + i / 60; o.g = it.g; o.f = own(it.f); m.set(it.f.id, o); }));
  return [...m.values()].sort((a, b) => b.s - a.s).slice(0, max);
}
const seenShop = new Map();
/** The best shop product for a few words, for things the everyday list does not have. */
export async function guessShop(q) { if (!seenShop.has(q)) seenShop.set(q, searchShops(q, null).then(l => l.slice(0, 1)[0] || null).catch(() => { seenShop.delete(q); return null; })); return seenShop.get(q); }
export { slim };
