// The recipe pages: a front page to browse, collections, one recipe, and a shelf of well-known cooks whose recipes live on their own sites.
import { took } from '../lib/cookbook.js';
import { html, useState, useEffect, useStore, Icon, Head, Sec, Seg, Chips, Toggle, Shelf, go, goBack, toast, openSheet, closeSheet, Gone } from '../ui/kit.js';
import { S, saveProfile, saveEat, logFood } from '../lib/store.js';
import { today, addDays, ago } from '../lib/dates.js';
import { mealName, mealNow, MEALS, energy, eUnit, g1, slim, frac } from '../lib/food.js';
import * as M from '../lib/eat.js';
import * as K from '../lib/cookbook.js';
import { portion, rowCost, pounds, proteinValue } from '../lib/cost.js';
import { usePrices, own } from '../lib/prices.js';
import { SearchBox } from './picker.js';
import { openShared } from './pass.js';
import { E } from './food.js';
import { Dish, asDish } from '../ui/dish.js';
import { Step, plural } from './plan.js';
import { useBook, Wait, planSheet } from './eat.js';
import { FoodTabs } from '../ui/areas.js';
import { native } from '../lib/native.js';
import { carry } from '../lib/carry.js';
const shown = () => S.profile.showEnergy, portions = x => `${frac(x)} ${x === 1 ? 'portion' : 'portions'}`, favs = () => S.profile.favs || [], log = () => S.profile.cook || {}, HAS = (r, x) => !!r.on?.includes(x);
export const costOf = (book, prices) => { const c = new Map(); return prices && (r => { let v = c.get(r.id); if (v == null) c.set(r.id, v = portion(r, book.ing, prices, own())); return v; }); };
const Stars = ({ n }) => html`<span class="stars" role="img" aria-label=${`${n} out of 5`}>${[1, 2, 3, 4, 5].map(i => html`<i class=${i <= n ? 'on' : ''}></i>`)}</span>`;
/** One recipe as a row. */
const Row = ({ r, cost }) => html`<button class="pick recr" onClick=${() => go('recipe/' + r.id)}><${Dish} r=${r} s=${72} /><span class="grow"><span>${r.name}</span><small>${took(r.mins)}, ${Math.round(r.n[6])} g protein${cost ? `, ${pounds(cost(r))}` : ''}</small>${log()[r.id]?.s ? html`<${Stars} n=${log()[r.id].s} />` : ''}</span><span class="num mut">${shown() ? E(r.n[0]) : ''}</span></button>`;
const Own = ({ x }) => html`<button class="pick recr" onClick=${() => go('dish/' + x.id)}><${Dish} r=${asDish(x)} s=${72} /><span class="grow"><span>${x.name}</span><small>Makes ${portions(x.rec.portions)}, ${g1(x.per[6])} g protein each</small>${x.rec.by && html`<small>${x.rec.by}</small>`}</span><span class="num mut">${shown() ? E(x.per[0]) : ''}</span></button>`;
const addSheet = () => openSheet(() => html`<div class="pad"><h2>Add a recipe</h2><div class="menu"><button onClick=${() => go('snap')}><${Icon} n="camera" />From a photo, a website or pasted text</button><button onClick=${() => go('make/new')}><${Icon} n="edit" />Type in my own</button><button onClick=${() => closeSheet(openShared)}><${Icon} n="share" />Open one someone sent me</button></div></div>`, { label: 'Add a recipe' });
/* ---------- choosing ---------- */
const NONE = { m: '', d: '', t: 0, p: 0, g: 0, c: '', k: '', mine: false }; let keep = { q: '', o: '', f: NONE };
const KIT = [['a', 'Air fryer'], ['s', 'Slow cooker'], ['o', 'One pan'], ['z', 'Freezes well'], ['p', 'Packs well']], SORT = [['', 'Suggested'], ['p', 'Most protein'], ['q', 'Quickest'], ['c', 'Cheapest'], ['k', 'Lightest'], ['f', 'Most fibre']];
const active = f => Object.entries(f).filter(([k, v]) => k !== 'm' && v).length;
function Filters({ f0, set, count, book }) {
  const [f, setF] = useState(f0), up = o => { const n = { ...f, ...o }; setF(n); set(n); }, n = count(f), used = new Set(book.recipes.map(r => r.c)), C = Object.entries(K.CUISINES).filter(([k]) => used.has(k));
  const One = (k, title, opts) => html`<div class="field"><span>${title}</span><div class="chips flush" role="group" aria-label=${title}>${opts.map(([v, t]) => html`<button aria-pressed=${f[k] === v} onClick=${() => up({ [k]: f[k] === v ? NONE[k] : v })}>${t}</button>`)}</div></div>`;
  return html`<div class="pad"><h2>Filter recipes</h2>${One('d', 'Diet', M.DIETS.slice(1))}${One('t', 'Ready in', [[15, '15 minutes'], [30, '30 minutes'], [45, '45 minutes']])}${One('p', 'Cost a portion', [[1, '£1 or less'], [1.5, '£1.50'], [2.5, '£2.50']])}${One('g', 'Protein', [[20, '20 g or more'], [30, '30 g'], [40, '40 g']])}${One('k', 'How it is cooked', KIT)}${C.length > 3 && One('c', 'From', C)}</div>
    <${Toggle} label="Only what suits me" sub="Follows the diet, allergies and dislikes in your eating plan" on=${f.mine} onChange=${mine => up({ mine })} /><div class="pad two-a"><button class="btn" onClick=${() => { up({ ...NONE, m: f.m }); }}>Clear</button><button class="btn primary" onClick=${() => closeSheet()}>Show ${plural(n, 'recipe')}</button></div>`;
}
export function Recipes({ set }) {
  useStore(); const book = useBook(), prices = usePrices(), [q, setQ] = useState(set ? '' : keep.q), [f, setF] = useState(set ? NONE : keep.f), [o, setO] = useState(set ? '' : keep.o), [max, setMax] = useState(40), [chefs, setChefs] = useState(null); if (!set) keep = { q, o, f };
  useEffect(() => { loadChefs().then(setChefs, () => {}); }, []); useEffect(() => setMax(40), [q, f, o]); if (!book) return html`<${Wait} b=${book} title="Recipes" />`;
  const cost = costOf(book, prices), w = q.toLowerCase().split(/\s+/).filter(Boolean), saved = S.foods.filter(x => x.rec), hit = (name, more) => w.every(x => (name + ' ' + more).toLowerCase().includes(x)), sc = set && K.setOf(set), title = set === 'fav' ? 'Favourites' : set === 'mine' ? 'Your recipes' : set === 'all' ? 'All recipes' : sc?.[1] || K.CUISINES[set] || 'Recipes', now = today();
  const from = !set || set === 'all' ? book.recipes : set === 'fav' ? book.recipes.filter(r => favs().includes(r.id) || log()[r.id]?.s >= 4) : K.inSet(set, book.recipes, cost), find = g => K.sift(from, g, cost, S.eat?.opts).filter(r => hit(r.name, r.items.map(([k]) => book.ing[k].n).join(' ') + ' ' + (K.CUISINES[r.c] || ''))), l = find(f);
  if (o) l.sort((a, b) => o === 'p' ? b.n[6] / b.n[0] - a.n[6] / a.n[0] : o === 'q' ? a.mins - b.mins : o === 'c' ? cost ? cost(a) - cost(b) : 0 : o === 'f' ? b.n[5] - a.n[5] : a.n[0] - b.n[0]);
  const busy = !!(set || q || f.m || active(f) || o), mine = saved.filter(x => hit(x.name, x.rec.by || '')), n = active(f), tools = html`<div class="findr"><${SearchBox} q=${q} set=${setQ} ph=${set ? `Search ${title.toLowerCase()}` : 'Search recipes or ingredients'} /><button class="iconbtn filt" aria-label=${n ? `Filters, ${n} on` : 'Filters'} onClick=${() => openSheet(() => html`<${Filters} f0=${f} set=${setF} count=${g => find(g).length} book=${book} />`, { label: 'Filter recipes' })}><${Icon} n="settings" />${n > 0 && html`<b>${n}</b>`}</button></div>`;
  if (busy) return html`<main><${Head} back=${set ? 'recipes' : undefined} title=${title} sub=${sc?.[2] || plural(l.length, 'recipe')} />${!set && html`<${FoodTabs} at="recipes" />`}${set !== 'mine' && tools}
    ${set !== 'mine' && html`<${Chips} label="Meal" value=${f.m} onChange=${m => setF({ ...f, m })} options=${[['', 'All'], ...MEALS]} />`}
    ${(set === 'mine' || !set && q && mine.length > 0 && !active(f)) && html`${!set && html`<h2 class="month">Yours</h2>`}${mine.map(x => html`<${Own} key=${x.id} x=${x} />`)}${set === 'mine' && html`<div class="pad"><button class="btn" onClick=${addSheet}><${Icon} n="plus" />Add a recipe</button></div>`}`}
    ${set !== 'mine' && html`<div class="sorty"><h2 class="month">${plural(l.length, 'recipe')}</h2><label><span class="sr">Sort by</span><select value=${o} onChange=${e => setO(e.target.value)}>${SORT.map(([v, t]) => html`<option value=${v}>${t}</option>`)}</select></label></div>${l.slice(0, max).map(r => html`<${Row} key=${r.id} r=${r} cost=${cost} />`)}${l.length > max && html`<div class="pad"><button class="btn" onClick=${() => setMax(max + 60)}>Show more</button></div>`}
    ${!l.length && html`<div class="empty"><h2>${set === 'fav' ? 'No favourites yet' : 'Nothing matches'}</h2><p>${set === 'fav' ? 'Tap the star on a recipe, or give one four stars after cooking it.' : 'Try one ingredient, such as chicken or lentils, or take a filter off.'}</p>${!set && html`<button class="btn" onClick=${() => { setQ(''); setF(NONE); setO(''); }}>Start again</button>`}</div>`}`}</main>`;
  const slot = mealNow() === 's' ? 'd' : mealNow(), top = K.pick(book.recipes, { meal: slot, eat: S.eat?.opts, log: log(), day: now, week: addDays(now, -7) }), sets = K.SETS.map(s => [s, K.inSet(s[0], book.recipes, cost)]).filter(x => x[1].length > 3), again = Object.entries(log()).filter(([id, x]) => x.last && book.map.has(id)).sort((a, b) => a[1].last < b[1].last ? 1 : -1).slice(0, 6), world = Object.entries(K.CUISINES).map(([k, t]) => [k, t, book.recipes.filter(r => r.c === k)]).filter(x => x[2].length > 1);
  return html`<main><${Head} title="Recipes" sub=${`${book.recipes.length} to cook${saved.length ? `, and ${saved.length} of your own` : ''}`} right=${html`<button class="iconbtn" aria-label="Add a recipe" onClick=${addSheet}><${Icon} n="plus" /></button>`} /><${FoodTabs} at="recipes" />${tools}
    ${top && html`<button class="feat" onClick=${() => go('recipe/' + top.id)}><${Dish} r=${top} s=${300} /><span><small>${{ b: 'For breakfast', l: 'For lunch', d: 'For tonight' }[slot]}</small><b>${top.name}</b><span>${took(top.mins)}, ${Math.round(top.n[6])} g protein${cost ? `, about ${pounds(cost(top))}` : ''}</span></span></button>`}
    <div class="quads"><button onClick=${() => go('fridge')}><${Icon} n="basket" />Use what I have</button><button onClick=${() => go('recipes/fav')}><${Icon} n="star" />Favourites</button><button onClick=${() => go('recipes/mine')}><${Icon} n="user" />My recipes</button><button onClick=${() => go('batch')}><${Icon} n="chef" />Cook ahead</button></div>
    ${again.length > 0 && html`<${Sec} title="Cooked lately"><div class="evrow">${again.map(([id, x]) => { const r = book.map.get(id); return html`<button class="rcard" key=${id} onClick=${() => go('recipe/' + id)}><${Dish} r=${r} s=${104} /><b>${r.name}</b>${x.s ? html`<${Stars} n=${x.s} />` : html`<small>${ago(x.last, now)}</small>`}</button>`; })}</div></${Sec}>`}
    <${Sec} title="Browse"><div class="cloths">${sets.map(([s, l]) => html`<button key=${s[0]} style=${`--c:${s[5]}`} onClick=${() => go('recipes/' + s[0])}><b>${s[1]}</b><small>${plural(l.length, 'recipe')}</small><${Dish} r=${l[(s[0].length * 7) % Math.min(l.length, 12)]} s=${96} /></button>`)}</div></${Sec}>
    ${chefs && html`<${Sec} title="The chefs’ shelf" note="Healthy recipes from well-known cooks. They open on each cook’s own site, and you can keep the ones you like."><${Spines} l=${chefs.chefs} /></${Sec}>`}
    ${world.length > 3 && html`<${Sec} title="Around the world"><div class="chips flush pad-x">${world.map(([k, t, l]) => html`<button key=${k} onClick=${() => go('recipes/' + k)}>${t} <span class="mut">${l.length}</span></button>`)}</div></${Sec}>`}
    <div class="pad mt"><button class="btn" onClick=${() => go('recipes/all')}>See all ${book.recipes.length}</button></div></main>`;
}
/* ---------- the chefs' shelf ---------- */
let got; export const loadChefs = () => got ||= fetch(new URL('../../data/food/chefs.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('load'); return r.json(); }).catch(e => { got = null; throw e; });
const CLOTH = ['#F4C02E', '#4FC79A', '#8FBCF2', '#F0A07C', '#CFC9FA', '#E8DDBE', '#F7B9CF', '#9CCB6C', '#E58F8F'], WIDE = [96, 88, 100, 84, 93, 98, 86, 95, 90];
const Spines = ({ l }) => html`<div class="spines">${l.map((c, i) => html`<button key=${c.id} style=${`--c:${CLOTH[i % 9]};width:${WIDE[i % 9]}%`} aria-label=${`${c.name}, ${plural(c.list.length, 'recipe')}`} onClick=${() => go('chefs/' + c.id)}><b>${c.name}</b><small>${c.list.length}</small></button>`)}</div>`;
const site = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function Link({ c, x }) {
  const have = S.foods.find(f => f.rec?.url === x[1]), can = !!native?.page;
  return html`<div class="pad"><h2>${x[0]}</h2><p class="mut">${c.name}, on ${site(x[1])}</p><div class="stack mt"><a class="btn primary" href=${x[1]} target="_blank" rel="noopener noreferrer"><${Icon} n="book" s="20" />Open the recipe</a>
    ${have ? html`<button class="btn" onClick=${() => go('dish/' + have.id)}>Open your saved copy</button>` : html`<button class="btn" onClick=${() => { carry.put('recipe', { url: x[1], by: c.name }); go('snap'); }}><${Icon} n="save" s="20" />Save it to my recipes</button>`}</div>
    ${!have && html`<p class="note mt">${can ? 'Ledger reads the ingredients and method from the page, works out the nutrition, and keeps it on this phone for you.' : 'Open the recipe, copy its ingredients and method, then come back and choose Save. Paste them in and Ledger works out the nutrition. It stays on this phone.'}</p>`}</div>`;
}
export function Chefs({ id }) {
  useStore(); const [d, set] = useState(null), [k, setK] = useState(''); useEffect(() => { loadChefs().then(set, () => set(false)); }, []); if (!d) return html`<main><${Head} back="recipes" title="The chefs’ shelf" />${d === false && html`<p class="note pad">The list has not downloaded yet. Connect to the internet once and it will be kept.</p>`}</main>`;
  const c = d.chefs.find(x => x.id === id); if (!c) return html`<main><${Head} back="recipes" title="The chefs’ shelf" sub="Recipes on each cook’s own site" /><${Spines} l=${d.chefs} /></main>`;
  const l = c.list.filter(x => !k || x[2].includes(k)), kept = u => S.foods.some(f => f.rec?.url === u), KIND = { b: 'Breakfast', l: 'Lunch', d: 'Dinner', s: 'Snack' }, i = d.chefs.indexOf(c), has = [...new Set(c.list.flatMap(x => [...x[2]]))];
  return html`<main><${Head} back="recipes" title=${c.name} sub=${c.line} /><div class="cover1" style=${`--c:${CLOTH[i % 9]}`}><b>${c.list.length}</b><span>healthy recipes picked out, each on ${site(c.list[0][1])}</span></div>
    ${has.length > 1 && html`<${Chips} label="Kind" value=${k} onChange=${setK} options=${[['', 'All'], ...Object.entries({ ...KIND, v: 'Vegetarian' }).filter(([x]) => has.includes(x))]} />`}
    <div class="blk mt">${l.map(x => html`<button class="costrow" key=${x[1]} onClick=${() => openSheet(() => html`<${Link} c=${c} x=${x} />`, { label: x[0] })}><span class="grow"><b>${x[0]}</b><small>${KIND[x[2][0]] || 'Main'}${x[2].includes('v') ? ', vegetarian' : ''}</small></span>${kept(x[1]) ? html`<span class="haseaten"><${Icon} n="check" s="18" />Saved</span>` : html`<${Icon} n="next" s="18" />`}</button>`)}</div>
    <div class="pad"><a class="btn" href=${c.home} target="_blank" rel="noopener noreferrer">More on ${site(c.home)}</a><p class="note mt">Ledger is not connected with ${c.name}. The recipes belong to them, so they are linked and not copied here. A page may move after we listed it.</p></div></main>`;
}
/* ---------- what you thought ---------- */
const keepLog = (id, v) => saveProfile({ cook: { ...log(), [id]: { ...log()[id], ...v } } });
/** Counts one time cooked. Called when the last step is finished. */
export const cooked = id => { const x = log()[id], now = today(); if (x?.last === now) return; keepLog(id, { n: (x?.n || 0) + 1, last: now }); };
function Think({ id, name }) {
  const x = log()[id] || {}, [s, setS] = useState(x.s || 0), [t, setT] = useState(x.t || '');
  return html`<div class="pad"><h2>How was it?</h2><p class="mut">${name}</p><div class="rate" role="group" aria-label="Stars">${[1, 2, 3, 4, 5].map(i => html`<button aria-label=${`${i} ${i === 1 ? 'star' : 'stars'}`} aria-pressed=${i <= s} onClick=${() => setS(i === s ? 0 : i)}><${Icon} n="star" s="34" /></button>`)}</div><label class="field"><span>Notes for next time</span><textarea rows="4" maxlength="600" value=${t} placeholder="Less chilli. Ten minutes longer in our oven." onInput=${e => setT(e.target.value)}></textarea></label><button class="btn primary" onClick=${() => closeSheet(() => { keepLog(id, { s, t: t.trim() }); toast('Kept'); })}>Save</button></div>`;
}
export const thinkSheet = (id, name) => openSheet(() => html`<${Think} id=${id} name=${name} />`, { label: 'How was it?' });
export function Thoughts({ id, name }) { const x = log()[id]; return html`<button class="think" onClick=${() => thinkSheet(id, name)}><span class="grow"><b>${x?.s ? html`<${Stars} n=${x.s} />` : 'Rate it, and leave yourself a note'}</b>${x?.t && html`<span class="wd">${x.t}</span>`}${x?.n > 0 && html`<small>Cooked ${x.n === 1 ? 'once' : x.n === 2 ? 'twice' : `${x.n} times`}, last ${ago(x.last, today())}</small>`}</span><${Icon} n="edit" s="20" /></button>`; }
/* ---------- one recipe ---------- */
function Money({ r, book, prices, k }) {
  const l = r.items.map(([i, g]) => ({ i, v: g * k * (portion({ items: [[i, 1]], extra: [] }, book.ing, prices, own())) })).sort((a, b) => b.v - a.v), all = l.reduce((a, x) => a + x.v, 0);
  return html`<div class="pad"><h2>About ${pounds(all)}</h2><p class="mut">What goes into the pan at average UK prices${Object.keys(own()).length ? ' and your own' : ''}. A whole pack costs more at the till.</p><div class="pbars wide mt">${l.filter(x => x.v >= .005).slice(0, 9).map(x => html`<div key=${x.i}><span>${book.ing[x.i].n}</span><i><u style=${`width:${x.v / l[0].v * 100}%`}></u></i><b class="num">${pounds(x.v)}</b></div>`)}</div><button class="btn mt" onClick=${() => go('budget')}>Open your food budget</button></div>`;
}
export function Recipe({ id, g, date = today(), meal }) {
  useStore(); const book = useBook(), prices = usePrices(), r = book && book.map.get(id), [x, setX] = useState((+g || 100) / 100), [people, setPeople] = useState(S.eat?.opts?.people || 1); if (!book) return html`<${Wait} b=${book} title="Recipe" />`; if (!r) return html`<${Gone} back="recipes" title="Recipe not found" />`;
  const k = x * people, slot = meal || (r.meals.includes(mealNow()) ? mealNow() : r.meals[0]), gf = S.eat?.opts?.avoid?.includes('g'), n = r.n.map(v => v * x), cost = costOf(book, prices), tags = K.tagsOf(r), like = K.alike(r, book.recipes.filter(y => M.allowed(y, S.eat?.opts || {})));
  return html`<main><${Head} back="recipes" title=${r.name} sub=${`${took(r.mins)}, ${plural(r.veg, 'portion')} of fruit and veg`} />
    <div class="platter"><${Dish} r=${r} s=${240} /><button class="iconbtn fav" aria-label="Favourite" aria-pressed=${favs().includes(id)} onClick=${() => saveProfile({ favs: favs().includes(id) ? favs().filter(y => y !== id) : [...favs(), id] })}><${Icon} n="star" /></button></div>
    ${tags.length > 0 && html`<p class="rtags">${tags.map(t => html`<span>${t}</span>`)}</p>`}
    <div class="pad-x"><div class="fsum">${shown() && html`<div class="big"><b>${energy(n[0], eUnit(S.profile))}</b><span>${eUnit(S.profile)}</span></div>`}${[[6, 'protein'], [3, 'carbs'], [1, 'fat'], [5, 'fibre']].map(([i, t]) => html`<div><b>${g1(n[i])} g</b><span>${t}</span></div>`)}</div>
    <div class="steps mt"><${Step} v=${x} min=${.5} max=${3} step=${.25} show=${frac(x)} unit=${x === 1 ? 'portion' : 'portions'} on=${setX} /><${Step} v=${people} min=${1} max=${8} unit=${people === 1 ? 'person' : 'people'} on=${setPeople} /></div>
    ${cost && html`<button class="costb" onClick=${() => openSheet(() => html`<${Money} r=${r} book=${book} prices=${prices} k=${k} />`, { label: 'What it costs' })}><span class="grow">About <b>${pounds(cost(r) * k)}</b>${k !== 1 ? `, ${pounds(cost(r))} a portion` : ''}</span><${Icon} n="next" s="18" /></button>`}</div>
    <div class="pad two-a"><button class="btn primary" onClick=${() => go(`cook/${id}/${x * 100}/${people}`)}><${Icon} n="chef" s="20" />Cook it</button><button class="btn" onClick=${() => { const was = S.eat, l = (S.eat?.picks || []).filter(y => y.r !== id); saveEat({ ...S.eat, picks: [...l, { r: id, x: k }] }); toast('Ingredients added to your shopping list', { action: 'Undo', run: () => saveEat(was) }); }}><${Icon} n="basket" s="20" />Shop for it</button></div><div class="pad-x"><button class="btn" onClick=${() => planSheet(r, x)}><${Icon} n="cal" s="20" />Put it on my plan</button></div>
    <${Sec} title="Ingredients">${r.items.map(([i, w]) => html`<div class="ingr"><b>${M.measure(i, w * k, book.ing)}</b><span>${M.ingName(i, book.ing, gf)}</span></div>`)}${r.extra.length > 0 && html`<p class="note pad-x">Also ${r.extra.join(', ')}.</p>`}</${Sec}>
    <${Sec} title="Method"><ol class="method">${r.steps.map(s => html`<li>${s}</li>`)}</ol></${Sec}>
    <div class="pad"><button class="btn primary xl" onClick=${() => { logFood(date, { meal: slot, f: slim(M.recipeFood(r)), g: x * 100 }); toast(`${r.name} added to ${mealName(slot).toLowerCase()}`); goBack('food'); }}>Log ${portions(x)} for ${mealName(slot).toLowerCase()}</button></div>
    <${Thoughts} id=${id} name=${r.name} />
    ${(HAS(r, 'z') || HAS(r, 'p')) && html`<div class="pad"><button class="btn" onClick=${() => go('batch/' + id)}><${Icon} n="repeat" s="20" />Cook a big batch</button><p class="note">${HAS(r, 'z') ? 'Freezes well, so you can make the week’s meals in one go.' : 'Packs well. Make it for the next two days and keep it cold.'}</p></div>`}${HAS(r, 'a') && html`<p class="note pad-x">No air fryer? Use the oven at 20°C more, turn things halfway, and allow about a quarter longer.</p>`}
    ${like.length > 2 && html`<${Sec} title="More like this"><div class="evrow">${like.map(y => html`<button class="rcard" key=${y.id} onClick=${() => go('recipe/' + y.id)}><${Dish} r=${y} s=${104} /><b>${y.name}</b><small>${took(y.mins)}</small></button>`)}</div></${Sec}>`}
    <p class="note pad-x mt">Worked out from UK food tables using these amounts. Check packs for allergens.</p></main>`;
}
