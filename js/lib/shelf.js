// Searching the chefs' shelf: dishes, cooks and cookbooks together, forgiving about plurals, accents, other names for a food and small slips.
import { fold } from './food.js';
const flat = s => fold(String(s || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const one = w => w.length < 4 || /(ss|us|is)$/.test(w) ? w : w.endsWith('ies') && w.length > 4 ? w.slice(0, -3) + 'y' : /(oes|ches|shes)$/.test(w) ? w.slice(0, -2) : w.endsWith('s') ? w.slice(0, -1) : w;
const SMALL = new Set(['the', 'and', 'a', 'an', 'of', 'for', 'with', 'in', 'on', 'by', 'from', 'to', 'some', 'recipe', 'chef', 'cook', 'book', 'cookbook', 'dish', 'meal', 'idea', 's']);
const SAME = [['courgette', 'zucchini', 'courgetti'], ['aubergine', 'eggplant'], ['prawn', 'shrimp', 'scampi'], ['coriander', 'cilantro'], ['pepper', 'capsicum'], ['chickpea', 'garbanzo'], ['bolognese', 'bolognaise', 'ragu'], ['mince', 'minced', 'keema', 'meatball', 'burger', 'bolognese', 'kofta'], ['steak', 'sirloin', 'bavette', 'ribeye', 'rump'], ['stirfry', 'stir'], ['macaroni', 'mac'], ['traybake', 'tray'], ['potato', 'spud'], ['yoghurt', 'yogurt'], ['dal', 'dhal', 'daal', 'lentil'], ['houmous', 'hummus'], ['bbq', 'barbecue', 'barbecued', 'griddled', 'grilled'], ['porridge', 'oat'], ['fish', 'cod', 'haddock', 'salmon', 'trout', 'mackerel', 'tuna', 'bass', 'hake', 'plaice', 'sardine', 'bream', 'monkfish'], ['pasta', 'spaghetti', 'penne', 'linguine', 'tagliatelle', 'rigatoni', 'lasagne', 'macaroni', 'pappardelle', 'orzo', 'fusilli', 'cannelloni', 'orecchiette', 'fettuccine', 'ravioli', 'carbonara'], ['noodle', 'ramen', 'udon', 'chow'], ['curry', 'korma', 'masala', 'jalfrezi', 'rendang', 'vindaloo', 'madras', 'biryani'], ['chilli', 'chili'], ['sausage', 'chorizo', 'chipolata', 'banger'], ['pancake', 'crepe'], ['swede', 'rutabaga'], ['rocket', 'arugula'], ['casserole', 'stew', 'hotpot'], ['wrap', 'burrito', 'fajita', 'taco', 'quesadilla']];
// Only the first word of a wide family stands for the rest: "fish" finds cod, "cod" does not find every fish.
const WIDE = new Set(['mince', 'steak', 'fish', 'pasta', 'noodle', 'curry', 'sausage', 'wrap', 'porridge']);
const KINDS = { breakfast: 'b', brunch: 'b', lunch: 'l', dinner: 'd', tea: 'd', supper: 'd', snack: 's', vegetarian: 'v', veggie: 'v', meatless: 'v' };
const also = w => [...new Set([w, ...SAME.filter(f => WIDE.has(f[0]) ? f[0] === w : f.includes(w)).flat()])];
/** What was typed, as single words with the small ones left out. */
export const asked = q => { const l = flat(q).replace(/\bspag bol\b/, 'bolognese').replace(/\bmac (n|and) cheese\b/, 'macaroni cheese').replace(/\bstir fr(y|ies)\b/, 'stir').split(' ').filter(Boolean).map(one), k = l.filter(w => !SMALL.has(w)); return k.length ? k : l; };
const slips = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return false; let p = null, r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) { n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); if (p && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], p[j - 2] + 1); } p = r; r = n; } return r[b.length] <= max; };
const made = new WeakMap();
const words = s => { const t = flat(s).split(' ').filter(Boolean); return [...new Set([...t.map(one), ...t])]; };
function index(d) {
  let ix = made.get(d); if (ix) return ix;
  const rows = [], cooks = [], books = [];
  for (const c of d.chefs) {
    const cw = [...words(c.name), ...words(c.line)], nm = words(c.name), by = {}; cooks.push({ c, t: nm, n: c.list.length });
    for (const [id, name] of c.books || []) { by[id] = words(name); books.push({ c, id, name, t: by[id], cw: nm, n: c.list.filter(x => x[3] === id).length }); }
    for (const x of c.list) rows.push({ c, x, t: words(x[0]), o: [...cw, ...(by[x[3]] || [])] });
  }
  const all = new Set(); for (const r of rows) for (const w of [...r.t, ...r.o]) all.add(w);
  ix = { rows, cooks, books, all: [...all] }; made.set(d, ix); return ix;
}
const has = (t, w) => t.includes(w) ? 2 : w.length > 1 && t.some(y => y.startsWith(w)) ? 1 : 0;
/** For each word typed: what may stand for it. A word found nowhere is tried again allowing a slip or two. */
function ways(ix, w, loose) {
  const l = also(w); if (!loose && l.some(y => ix.all.some(z => z.startsWith(y)))) return { l };
  if (w.length < 4) return { l }; const near = m => ix.all.filter(z => z.length > 3 && z[0] === w[0] && slips(w, z, m)), got = near(1).filter(z => z !== w); const g = got.length || w.length < 7 ? got : near(2); return g.length ? { l: [...new Set([...loose ? l : [], ...g.flatMap(also)])], near: loose && ix.all.includes(w) ? '' : g[0] } : { l };
}
/** Recipes, cooks and cookbooks for what was typed. `k` keeps one kind of meal; `id` keeps one cook. */
export function lookUp(d, q, { k = '', id = '', book = '' } = {}, loose = false) {
  const ix = index(d), typed = asked(q), kinds = typed.map(w => KINDS[w]), W = typed.map(w => ways(ix, w, loose)), mine = r => (!id || r.c.id === id) && (!book || r.x[3] === book), fits = x => !k || x[2].includes(k);
  if (!typed.length) return { recipes: ix.rows.filter(r => mine(r) && fits(r.x)).map(({ c, x }) => ({ c, x })), cooks: [], books: [], meant: '' };
  const out = [];
  ix.rows.forEach((r, i) => {
    if (!mine(r) || !fits(r.x)) return; let s = 0;
    for (let n = 0; n < W.length; n++) { let best = 0; W[n].l.forEach((y, j) => { const a = has(r.t, y), b = a ? 0 : has(r.o, y); best = Math.max(best, a ? a * 10 - (j ? 6 : 0) : b * 2 - (j ? 1 : 0)); }); if (!best && kinds[n] && r.x[2].includes(kinds[n])) best = 3; if (!best) return; s += best; }
    out.push([s - r.t.length / 40, i, r]);
  });
  out.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const every = (t, exact) => W.every(y => y.l.slice(0, 1).concat(y.near != null ? y.l : []).some(z => exact ? t.includes(z) : has(t, z)));
  const cooks = id ? [] : ix.cooks.filter(c => every(c.t)), books = book ? [] : ix.books.filter(b => (!id || b.c.id === id) && every([...b.t, ...b.cw]) && W.some(y => y.l.some(z => has(b.t, z)))).sort((a, b) => every(b.t) - every(a.t) || b.n - a.n);
  if (!loose && out.length < 2 && !cooks.length && !books.length) { const again = lookUp(d, q, { k, id, book }, true); if (again.recipes.length + again.cooks.length > out.length) return again; }
  const meant = W.some(y => y.near) ? W.map((y, i) => y.near || typed[i]).join(' ') : '';
  return { recipes: out.map(([, , { c, x }]) => ({ c, x })), cooks, books, meant };
}
/** Every cookbook on the shelf, A to Z. "The" does not count. */
export const allBooks = d => [...index(d).books].sort((a, b) => a.name.replace(/^The /, '').localeCompare(b.name.replace(/^The /, ''), 'en') || a.c.name.localeCompare(b.c.name));
