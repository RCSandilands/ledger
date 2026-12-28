import { html, useState, Icon, Chips, Seg, closeSheet, openSheet } from '../ui/kit.js';
import { S, index, ex, saveExercise } from '../lib/store.js';
import { CATEGORIES, EQUIPMENT, MUSCLES, makeExercise, normalise, exerciseId, alsoCalled } from '../lib/muscles.js';
import { goesWith, inView, allDone } from '../lib/session.js';
import { Thumb } from '../ui/demo.js';
import { bestText } from './common.js';
import { ago, today } from '../lib/dates.js';
/** What people type for short. */
const SHORT = { rdl: 'romanian deadlift', ohp: 'overhead press', db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight', cgbp: 'close grip bench press', sldl: 'stiff legged deadlift', ghr: 'nordic', flies: 'fly', flyes: 'fly', flys: 'fly', flye: 'fly', pulldowns: 'pull down', pushdown: 'push down', pushdowns: 'push down', pushup: 'push up', pushups: 'push up', pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', chinups: 'chin up', situp: 'sit up', situps: 'sit up', skullcrushers: 'skullcrusher', delts: 'delt', pecs: 'pec', abdominal: 'abs', abdominals: 'abs', hams: 'hamstring' };
const plain = s => normalise(s).replace(/[-,/()]/g, ' ').replace(/\s+/g, ' '), stem = w => w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w, joined = s => s.replace(/ /g, '');
export const wordsIn = q => plain(q).split(' ').flatMap(w => (SHORT[w] || w).split(' ')).map(stem).filter(w => w && !['the', 'and'].includes(w));
/** How well an exercise fits what was typed: 3 by its name, 2 by another name for it, 1 by what it trains or is done with, 0 not at all. */
export function fitOf(e, words) {
  if (!words.length) return 3; const has = t => { const run = joined(t); return w => t.includes(w) || w.length > 3 && run.includes(w); }, n = plain(e.name), a = plain(alsoCalled(e)), inName = has(n), inAlso = has(a);
  if (words.every(inName)) return 3; if (a && words.every(w => inAlso(w) || inName(w))) return 2;
  const rest = has(plain([e.category, EQUIPMENT[e.equip] || '', ...e.muscles.p.map(m => MUSCLES[m] || ''), ...(e.aliases || [])].join(' '))); return words.every(w => inName(w) || inAlso(w) || rest(w)) ? 1 : 0;
}
export function searchExercises(q, cat, kit) {
  const words = wordsIn(q || ''), ix = index();
  return S.exercises.filter(e => (!cat || e.category === cat) && (!kit || e.equip === kit)).map(e => ({ e, ss: ix.get(e.id), fit: fitOf(e, words) })).filter(x => x.fit)
    .sort((a, b) => b.fit - a.fit || (b.ss?.at(-1).date || '').localeCompare(a.ss?.at(-1).date || '') || a.e.name.localeCompare(b.e.name));
}
/** The other name that matched, so it is clear why something is in the list. */
const akaFor = (e, q) => { const w = wordsIn(q), hit = alsoCalled(e).split(', ').map(a => [w.filter(x => plain(a).includes(x)).length, a]).sort((a, b) => b[0] - a[0])[0]; return hit?.[0] ? hit[1] : ''; };
export const SearchBox = ({ q, set, ph = 'Search exercises' }) => html`<label class="search"><${Icon} n="search" s="20" /><input type="search" placeholder=${ph} aria-label=${ph} value=${q} onInput=${e => set(e.target.value)} /></label>`;
const KITS = [[null, 'Any kit'], ...['machine', 'cable', 'dumbbell', 'barbell', 'bodyweight', 'ez', 'kettlebell', 'band'].map(k => [k, EQUIPMENT[k]])];
/** With `w`, exercises go into the open workout: it suggests what goes with it and asks where to put them. */
function Picker({ onPick, multi, title, omit, w }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(null), [kit, setKit] = useState(null), [sel, setSel] = useState([]), mid = !!w && w.entries.some(e => e.sets.some(s => s.done)) && w.entries.some(e => !allDone(e)) && !!inView(w).size, [next, setNext] = useState(true);
  const out = new Set([omit].flat().filter(Boolean)), list = searchExercises(q, cat, kit).filter(x => !out.has(x.e.id)), exact = S.exercises.some(e => exerciseId(e.name) === exerciseId(q)), open = !q.trim() && !cat && !kit, inside = new Set(w ? w.entries.map(e => e.ex) : []);
  const [like] = useState(() => w ? goesWith(w, S.workouts, today(), 5) : []), sugg = open ? like.map(id => ({ e: ex(id), ss: index().get(id) })) : [], rest = open ? list.filter(x => !like.includes(x.e.id)) : list;
  const tap = id => multi ? setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]) : closeSheet(() => onPick([id]));
  const row = ({ e, ss, fit }) => { const aka = fit === 2 ? akaFor(e, q) : '', on = sel.includes(e.id); return html`<button key=${e.id} class=${'pick' + (on ? ' on' : '')} aria-pressed=${multi ? on : undefined} onClick=${() => tap(e.id)}><${Thumb} x=${e} />
      <span class="grow"><span>${e.name}</span><small>${aka ? `Also called ${aka}` : inside.has(e.id) ? 'Already in this workout' : ss ? `${e.category}, last ${ago(ss.at(-1).date)}` : `${e.category}${e.equip !== 'other' && e.equip !== 'cardio' ? `, ${EQUIPMENT[e.equip].toLowerCase()}` : ''}`}</small></span>${on ? html`<span class="order">${sel.indexOf(e.id) + 1}</span>` : html`<span class="mut num">${ss ? bestText(e, ss) : ''}</span>`}</button>`; };
  return html`<div class="picker"><header class="head"><button class="iconbtn" aria-label="Close" onClick=${() => closeSheet()}><${Icon} n="x" /></button><div class="head-t"><h1>${title}</h1></div></header>
    <div class="pad-x"><${SearchBox} q=${q} set=${setQ} ph="Name, muscle or machine" /></div><div class="kits"><${Chips} label="Category" value=${cat} onChange=${setCat} options=${[[null, 'All'], ...CATEGORIES.map(c => [c, c])]} /><${Chips} label="Equipment" value=${kit} onChange=${setKit} options=${KITS} /></div>
    <div class="scroll" key=${`${cat}${kit}${q ? 1 : 0}`}>${sugg.length > 0 && html`<h2 class="month">${w.entries.length ? 'You often do these too' : 'You often do'}</h2>${sugg.map(row)}<h2 class="month">All exercises</h2>`}${rest.slice(0, 120).map(row)}
      ${q.trim() && !exact && html`<button class="pick" onClick=${() => openSheet(() => html`<${NewExercise} name=${q.trim()} cat=${cat} done=${id => tap(id)} />`, { label: 'New exercise' })}><${Icon} n="plus" /><span class="grow">Create “${q.trim()}”</span></button>`}
      ${!list.length && !q.trim() && html`<p class="note pad-x">Nothing here with that kit. Choose Any kit to see the rest.</p>`}</div>
    ${multi && html`<div class="foot">${mid && sel.length > 0 && html`<${Seg} label="Where to put them" value=${next} onChange=${setNext} options=${[[true, 'Do next'], [false, 'At the end']]} />`}<button class="btn primary" disabled=${!sel.length} onClick=${() => closeSheet(() => onPick(sel, mid && next))}>${sel.length ? `Add ${sel.length} ${sel.length === 1 ? 'exercise' : 'exercises'}` : 'Choose exercises'}</button></div>`}</div>`;
}
export const pickExercise = (onPick, { multi = true, title = 'Add exercises', omit, w } = {}) => openSheet(() => html`<${Picker} onPick=${onPick} multi=${multi} title=${title} omit=${omit} w=${w} />`, { full: true, label: title });
export function NewExercise({ name = '', cat, done }) {
  const [n, setN] = useState(name), [c, setC] = useState(cat || 'Chest'), taken = S.exercises.some(e => e.id === exerciseId(n) || exerciseId(e.name) === exerciseId(n));
  return html`<form class="pad" onSubmit=${e => { e.preventDefault(); if (!n.trim() || taken) return; const x = makeExercise(n.trim(), c); saveExercise(x); closeSheet(() => done(x.id)); }}><h2>New exercise</h2>
    <label class="field"><span>Name</span><input value=${n} onInput=${e => setN(e.target.value)} maxlength="80" required /></label>${taken && html`<p class="err">You already have an exercise with this name.</p>`}
    <div class="field"><span>Category</span><${Chips} label="Category" value=${c} onChange=${setC} options=${CATEGORIES.map(c => [c, c])} /></div>
    <p class="note">Muscles and equipment are worked out from the name. You can change them on the exercise's page.</p><button class="btn primary" disabled=${!n.trim() || taken}>Create exercise</button></form>`;
}
