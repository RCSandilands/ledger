// Handing a programme, recipe or class to another phone, and opening one that arrives.
import { html, Icon, go, toast, openSheet, closeSheet, sendFile, canSave, pickFile } from '../ui/kit.js';
import { S, ex, exMap, saveExercise, savePlan, saveFood, saveRoutine, uid } from '../lib/store.js';
import { native } from '../lib/native.js';
import { today } from '../lib/dates.js';
import { readPass, passPlan, passRecipe, passClass } from '../lib/pass.js';
import { readRoutineFile } from '../lib/model.js';
import { minutesOf, classOn, movesOf } from '../lib/classes.js';
import { inWeek } from '../lib/plan.js';
import { Thumb } from '../ui/demo.js';
import { Dish, asDish } from '../ui/dish.js';
import { keepClass } from './classmaker.js';
import { plural } from './plan.js';
const file = n => `${n.replace(/[^\w -]/g, '').trim() || 'shared'}.ledger.json`, WHAT = { plan: 'programme', recipe: 'recipe', class: 'class', routine: 'routine' };
export async function passOn(kind, x) {
  const text = kind === 'plan' ? passPlan(x, exMap()) : kind === 'recipe' ? passRecipe(x) : passClass(x), send = async () => { if (native?.share) return native.share(file(x.name), 'application/json', text).catch(() => toast('Your phone could not share it.')); if (await sendFile(text, file(x.name), 'application/json')) toast(`Send them the file. In Ledger they press “Open something shared”.`, { ms: 7000 }); };
  const copy = async () => { try { await navigator.clipboard.writeText(text); closeSheet(() => toast('Copied. Paste it into a message to them.', { ms: 5000 })); } catch { toast('Your browser would not copy it. Send the file instead.'); } }, files = native || await canSave();
  openSheet(() => html`<div class="pad"><h2>Share ${x.name}</h2><p class="mut">${kind === 'plan' ? 'They get the sessions, sets and reps. Weights come from their own log, and none of your training goes with it.' : `They get their own copy of the ${WHAT[kind]}. Nothing else goes with it.`}</p><div class="stack">${files && html`<button class="btn primary" onClick=${() => closeSheet(send)}><${Icon} n="share" s="20" />Send as a file</button>`}<button class=${'btn' + (files ? '' : ' primary')} onClick=${copy}><${Icon} n="list" s="20" />Copy as text</button></div></div>`, { label: 'Share' });
}
const Look = ({ r }) => { const v = r.value; if (r.kind === 'plan') return html`<p class="mut">${plural(v.days.length, 'day')} a week for ${plural(v.weeks, 'week')}.${r.added.length ? ` Adds ${plural(r.added.length, 'exercise')} you do not have.` : ''}</p>${v.days.map(d => { const c = classOn(d, 0), l = c ? movesOf(c) : d.items.filter(i => inWeek(i, 0)).map(i => i.ex); return html`<div class="lookd"><b>${d.name}</b><span class="thumbs">${l.slice(0, 6).map(x => html`<${Thumb} x=${r.added.find(e => e.id === x) || ex(x)} s="44" />`)}</span></div>`; })}`;
  if (r.kind === 'class') return html`<p class="mut">${plural(minutesOf(v), 'minute')}, ${plural(movesOf(v).length, 'move')}.</p><span class="thumbs">${movesOf(v).slice(0, 6).map(x => html`<${Thumb} x=${ex(x)} s="52" />`)}</span>`;
  if (r.kind === 'recipe') return html`<div class="lookr"><${Dish} r=${asDish(v)} s=${96} /><p class="mut">Makes ${v.rec.portions}. ${Math.round(v.per[6])} g protein${S.profile.showEnergy ? ` and ${Math.round(v.per[0])} kcal` : ''} a portion.</p></div>`; return html`<p class="mut">A routine from another phone.</p>`; };
function add(r, text) {
  r.added.forEach(saveExercise);
  if (r.kind === 'plan') { const p = { id: uid(), made: today(), on: false, ...r.value }; if (!p.on7.length) p.on7 = [0, 2, 4]; savePlan(p); go('plan/' + p.id); toast('Added. Press start when you are ready.', { ms: 5000 }); }
  else if (r.kind === 'class') { const c = { ...r.value, id: 'my' + uid() }; keepClass(c); go('class/' + c.id); toast('Class added'); }
  else if (r.kind === 'recipe') { const f = { ...r.value, id: 'm' + uid() }; saveFood(f); go('dish/' + f.id); toast('Recipe added to yours'); }
  else { const q = readRoutineFile(text, S.exercises), n = { id: uid(), name: q.name, items: q.items }; q.added.forEach(saveExercise); saveRoutine(n); go('routine/' + n.id); toast('Routine added'); }
}
/** Shows what arrived and asks before keeping it. */
export function openText(text) { let r; try { r = readPass(text, S.exercises); } catch (e) { toast(e.message, { ms: 7000 }); return; } openSheet(() => html`<div class="pad"><small class="mut">A ${WHAT[r.kind]} for you</small><h2>${r.name}</h2><${Look} r=${r} /><div class="stack mt"><button class="btn primary" onClick=${() => closeSheet(() => { try { add(r, text); } catch (e) { toast(e.message); } })}>Add ${WHAT[r.kind]}</button><button class="btn ghost" onClick=${() => closeSheet()}>Not now</button></div></div>`, { label: 'Something shared with you' }); }
export function openShared() {
  const choose = async () => { const f = await pickFile('.json,application/json,text/plain'); if (f) { const t = await f.text(); closeSheet(() => openText(t)); } };
  openSheet(() => html`<form class="pad" onSubmit=${e => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return toast('Paste the text first, or choose the file.'); closeSheet(() => openText(t)); }}><h2>Open something shared</h2><p class="mut">A programme, class, recipe or routine sent from another phone with Ledger on it. You see what is inside before it is added.</p><button type="button" class="btn primary" onClick=${choose}>Choose the file</button><label class="field mt"><span>Or paste the text</span><textarea name="t" rows="3" autocomplete="off" spellcheck=${false}></textarea></label><button class="btn">Open the text</button></form>`, { label: 'Open something shared' });
}
/** In the Android app, a file opened with Ledger arrives here. */
export const listen = () => { if (!native?.opened) return; const get = () => { const t = native.opened(); if (t && S.profile) openText(t); const f = native.file?.(); if (f && S.profile) import('./bring.js').then(m => m.bring([f], { say: t => t && toast(t) })); }; globalThis.ledgerOpened = get; get(); };
