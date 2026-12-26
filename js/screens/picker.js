import { html, useState, Icon, Chips, closeSheet, openSheet, toast } from '../ui/kit.js';
import { S, index, saveExercise, exMap } from '../lib/store.js';
import { CATEGORIES, makeExercise, normalise, exerciseId } from '../lib/muscles.js';
import { Thumb } from '../ui/demo.js';
import { bestText } from './common.js';
import { ago } from '../lib/dates.js';
export function searchExercises(q, cat) {
  const words = normalise(q).split(' ').filter(Boolean), ix = index();
  return S.exercises.filter(e => (!cat || e.category === cat) && words.every(w => normalise(e.name).replace(/-/g, ' ').includes(w.replace(/-/g, ' '))))
    .map(e => ({ e, ss: ix.get(e.id) })).sort((a, b) => (b.ss?.at(-1).date || '').localeCompare(a.ss?.at(-1).date || '') || a.e.name.localeCompare(b.e.name));
}
export const SearchBox = ({ q, set, ph = 'Search exercises' }) => html`<label class="search"><${Icon} n="search" s="20" /><input type="search" placeholder=${ph} aria-label=${ph} value=${q} onInput=${e => set(e.target.value)} /></label>`;
function Picker({ onPick, multi, title, omit }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(null), [sel, setSel] = useState([]);
  const list = searchExercises(q, cat).filter(x => !(Array.isArray(omit) ? omit.includes(x.e.id) : x.e.id === omit)), exact = S.exercises.some(e => exerciseId(e.name) === exerciseId(q));
  const tap = id => multi ? setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]) : closeSheet(() => onPick([id]));
  return html`<div class="picker"><header class="head"><button class="iconbtn" aria-label="Close" onClick=${() => closeSheet()}><${Icon} n="x" /></button><div class="head-t"><h1>${title}</h1></div></header>
    <div class="pad-x"><${SearchBox} q=${q} set=${setQ} /></div><${Chips} label="Category" value=${cat} onChange=${setCat} options=${[[null, 'All'], ...CATEGORIES.map(c => [c, c])]} />
    <div class="scroll">${list.slice(0, 120).map(({ e, ss }) => html`<button key=${e.id} class=${'pick' + (sel.includes(e.id) ? ' on' : '')} aria-pressed=${multi ? sel.includes(e.id) : undefined} onClick=${() => tap(e.id)}><${Thumb} x=${e} />
      <span class="grow"><span>${e.name}</span><small>${ss ? `${e.category}, last ${ago(ss.at(-1).date)}` : e.category}</small></span>${sel.includes(e.id) ? html`<span class="order">${sel.indexOf(e.id) + 1}</span>` : html`<span class="mut num">${ss ? bestText(e, ss) : ''}</span>`}</button>`)}
      ${q.trim() && !exact && html`<button class="pick" onClick=${() => openSheet(() => html`<${NewExercise} name=${q.trim()} cat=${cat} done=${id => tap(id)} />`, { label: 'New exercise' })}><${Icon} n="plus" /><span class="grow">Create “${q.trim()}”</span></button>`}
      ${!list.length && !q && html`<p class="note pad-x">No exercises here yet.</p>`}</div>
    ${multi && html`<div class="foot"><button class="btn primary" disabled=${!sel.length} onClick=${() => closeSheet(() => onPick(sel))}>${sel.length ? `Add ${sel.length} ${sel.length === 1 ? 'exercise' : 'exercises'}` : 'Choose exercises'}</button></div>`}</div>`;
}
export const pickExercise = (onPick, { multi = true, title = 'Add exercises', omit } = {}) => openSheet(() => html`<${Picker} onPick=${onPick} multi=${multi} title=${title} omit=${omit} />`, { full: true, label: title });
export function NewExercise({ name = '', cat, done }) {
  const [n, setN] = useState(name), [c, setC] = useState(cat || 'Chest'), taken = S.exercises.some(e => e.id === exerciseId(n) || exerciseId(e.name) === exerciseId(n));
  return html`<form class="pad" onSubmit=${e => { e.preventDefault(); if (!n.trim() || taken) return; const x = makeExercise(n.trim(), c); saveExercise(x); closeSheet(() => done(x.id)); }}><h2>New exercise</h2>
    <label class="field"><span>Name</span><input value=${n} onInput=${e => setN(e.target.value)} maxlength="80" required /></label>${taken && html`<p class="err">You already have an exercise with this name.</p>`}
    <div class="field"><span>Category</span><${Chips} label="Category" value=${c} onChange=${setC} options=${CATEGORIES.map(c => [c, c])} /></div>
    <p class="note">Muscles and equipment are worked out from the name. You can change them on the exercise's page.</p><button class="btn primary" disabled=${!n.trim() || taken}>Create exercise</button></form>`;
}
