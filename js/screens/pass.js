// Handing a programme, recipe or class to another phone, and opening one that arrives.
import { html, Icon, go, toast, openSheet, closeSheet, sendFile, canSave, pickFile } from '../ui/kit.js';
import { S, ex, exMap, saveExercise, savePlan, saveFood, saveRoutine, saveWorkout, saveProfile, logFood, eaten, uid } from '../lib/store.js';
import { native } from '../lib/native.js';
import { today, fFull } from '../lib/dates.js';
import { mealName, energy, eUnit } from '../lib/food.js';
import { setText, many } from '../lib/stats.js';
import { readPass, passPlan, passRecipe, passClass, passWorkout, passNumbers, passMeals } from '../lib/pass.js';
import { readRoutineFile } from '../lib/model.js';
import { minutesOf, classOn, movesOf } from '../lib/classes.js';
import { mateFor } from '../lib/duo.js';
import { inWeek } from '../lib/plan.js';
import { Thumb } from '../ui/demo.js';
import { Dish, asDish } from '../ui/dish.js';
import { keepClass } from './classmaker.js';
import { plural } from './plan.js';
const file = n => `${n.replace(/[^\w -]/g, '').trim() || 'shared'}.ledger.json`, WHAT = { plan: 'programme', recipe: 'recipe', class: 'class', routine: 'routine', workout: 'workout', numbers: 'their weights', meals: 'to my diary' };
export async function passOn(kind, x) {
  const sent = () => { if (kind === 'workout') saveProfile({ mate: { ...S.profile.mate, out: (S.profile.mate?.out || []).map(t => t.id === x.id ? { ...t, sent: true } : t) } }); }, text = kind === 'plan' ? passPlan(x, exMap()) : kind === 'recipe' ? passRecipe(x) : kind === 'workout' ? passWorkout(x, exMap()) : kind === 'numbers' ? passNumbers(x, exMap()) : kind === 'meals' ? passMeals(x) : passClass(x), send = async () => { if (native?.share) return native.share(file(x.name), 'application/json', text).then(sent).catch(() => toast('Your phone could not share it.')); if (await sendFile(text, file(x.name), 'application/json')) { sent(); toast(`Send them the file. In Ledger they press “Open something shared”.`, { ms: 7000 }); } };
  const copy = async () => { try { await navigator.clipboard.writeText(text); sent(); closeSheet(() => toast('Copied. Paste it into a message to them.', { ms: 5000 })); } catch { toast('Your browser would not copy it. Send the file instead.'); } }, files = native || await canSave();
  openSheet(() => html`<div class="pad"><h2>${kind === 'numbers' ? 'Send my weights' : kind === 'meals' ? `Send ${x.who} their meals` : `Share ${x.name}`}</h2><p class="mut">${kind === 'plan' ? 'They get the sessions, sets and reps. Weights come from their own log, and none of your training goes with it.' : kind === 'meals' ? 'The dish, the days and their portion. Nothing from your own diary goes with it.' : kind === 'workout' ? 'Only their sets are in it. They open it in their own Ledger to add it to their log.' : kind === 'numbers' ? 'Your name and the last sets you did of each exercise. Nothing else goes with it.' : `They get their own copy of the ${WHAT[kind]}. Nothing else goes with it.`}</p><div class="stack">${files && html`<button class="btn primary" onClick=${() => closeSheet(send)}><${Icon} n="share" s="20" />Send as a file</button>`}<button class=${'btn' + (files ? '' : ' primary')} onClick=${copy}><${Icon} n="list" s="20" />Copy as text</button></div></div>`, { label: 'Share' });
}
const Look = ({ r }) => { const v = r.value; if (r.kind === 'plan') return html`<p class="mut">${plural(v.days.length, 'day')} a week for ${plural(v.weeks, 'week')}.${r.added.length ? ` Adds ${plural(r.added.length, 'exercise')} you do not have.` : ''}</p>${v.days.map(d => { const c = classOn(d, 0), l = c ? movesOf(c) : d.items.filter(i => inWeek(i, 0)).map(i => i.ex); return html`<div class="lookd"><b>${d.name}</b><span class="thumbs">${l.slice(0, 6).map(x => html`<${Thumb} x=${r.added.find(e => e.id === x) || ex(x)} s="44" />`)}</span></div>`; })}`;
  if (r.kind === 'class') return html`<p class="mut">${plural(minutesOf(v), 'minute')}, ${plural(movesOf(v).length, 'move')}.</p><span class="thumbs">${movesOf(v).slice(0, 6).map(x => html`<${Thumb} x=${ex(x)} s="52" />`)}</span>`;
  if (r.kind === 'workout') return html`<p class="mut">${fFull(v.date)}. ${many(v.entries.reduce((a, e) => a + e.sets.length, 0), 'set')}.</p>${v.entries.slice(0, 8).map(e => html`<div class="lookd"><b>${(r.added.find(x => x.id === e.ex) || ex(e.ex)).name}</b><span class="mut wd">${e.sets.map(setText).join(', ')}</span></div>`)}`;
  if (r.kind === 'meals') return html`<p class="mut">${many(v.meals.length, 'meal')} at your own portion.</p>${v.meals.slice(0, 10).map(m => html`<div class="lookd"><b>${fFull(m.date)}</b><span class="mut wd">${mealName(m.meal)}, ${Math.round(v.f.per[6] * m.g / 100)} g protein${S.profile.showEnergy ? `, ${energy(v.f.per[0] * m.g / 100, eUnit(S.profile))} ${eUnit(S.profile)}` : ''}</span></div>`)}`;
  if (r.kind === 'numbers') return html`<p class="mut">Their latest sets of ${many(Object.keys(v).length, 'exercise')}, ready for training together on this phone. ${S.profile.mate?.name && S.profile.mate.name !== r.name ? `This takes the place of the weights kept for ${S.profile.mate.name}.` : ''}</p>`;
  if (r.kind === 'recipe') return html`<div class="lookr"><${Dish} r=${asDish(v)} s=${96} /><p class="mut">Makes ${v.rec.portions}. ${Math.round(v.per[6])} g protein${S.profile.showEnergy ? ` and ${Math.round(v.per[0])} kcal` : ''} a portion.</p></div>`; return html`<p class="mut">A routine from another phone.</p>`; };
function add(r, text) {
  if (r.kind === 'workout' && r.value.id && S.workouts.some(w => w.id === r.value.id)) return toast('That workout is already in your log.');
  if (r.kind === 'meals') { const v = r.value, l = v.meals.filter(m => !eaten(m.date).some(i => i.pot === v.pot && i.meal === m.meal)); if (!l.length) return toast('Those meals are already in your diary.'); l.forEach(m => logFood(m.date, { meal: m.meal, f: v.f, g: m.g, pot: v.pot })); go('food'); return toast(`${many(l.length, 'meal')} added to your diary`); }
  r.added.forEach(saveExercise);
  if (r.kind === 'workout') { const w = { ...r.value, id: r.value.id || uid() }; w.entries.forEach(e => { e.id = uid(); }); saveWorkout(w); go('workout/' + w.id); return toast('Added to your log'); }
  if (r.kind === 'numbers') { const m = mateFor(S.profile.mate, r.name.slice(0, 30)); saveProfile({ mate: { ...m, log: { ...m.log, ...r.value } } }); go('together'); return toast(`${r.name} is ready to train with you`); }
  if (r.kind === 'plan') { const p = { id: uid(), made: today(), on: false, ...r.value }; if (!p.on7.length) p.on7 = [0, 2, 4]; savePlan(p); go('plan/' + p.id); toast('Added. Press start when you are ready.', { ms: 5000 }); }
  else if (r.kind === 'class') { const c = { ...r.value, id: 'my' + uid() }; keepClass(c); go('class/' + c.id); toast('Class added'); }
  else if (r.kind === 'recipe') { const f = { ...r.value, id: 'm' + uid() }; saveFood(f); go('dish/' + f.id); toast('Recipe added to yours'); }
  else { const q = readRoutineFile(text, S.exercises), n = { id: uid(), name: q.name, items: q.items }; q.added.forEach(saveExercise); saveRoutine(n); go('routine/' + n.id); toast('Routine added'); }
}
/** Shows what arrived and asks before keeping it. */
export function openText(text) { let r; try { r = readPass(text, S.exercises); } catch (e) { toast(e.message, { ms: 7000 }); return; } openSheet(() => html`<div class="pad"><small class="mut">${r.kind === 'numbers' ? 'Weights from someone you train with' : r.kind === 'meals' ? 'Cooked for you' : `A ${WHAT[r.kind]} for you`}</small><h2>${r.name}</h2><${Look} r=${r} /><div class="stack mt"><button class="btn primary" onClick=${() => closeSheet(() => { try { add(r, text); } catch (e) { toast(e.message); } })}>Add ${WHAT[r.kind]}</button><button class="btn ghost" onClick=${() => closeSheet()}>Not now</button></div></div>`, { label: 'Something shared with you' }); }
export function openShared() {
  const choose = async () => { const f = await pickFile('.json,application/json,text/plain'); if (f) { const t = await f.text(); closeSheet(() => openText(t)); } };
  openSheet(() => html`<form class="pad" onSubmit=${e => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return toast('Paste the text first, or choose the file.'); closeSheet(() => openText(t)); }}><h2>Open something shared</h2><p class="mut">A programme, class, recipe, routine, workout or cooked meals sent from another phone with Ledger on it. You see what is inside before it is added.</p><button type="button" class="btn primary" onClick=${choose}>Choose the file</button><label class="field mt"><span>Or paste the text</span><textarea name="t" rows="3" autocomplete="off" spellcheck=${false}></textarea></label><button class="btn">Open the text</button></form>`, { label: 'Open something shared' });
}
/** In the Android app, a file opened with Ledger arrives here. */
export const listen = () => { if (!native?.opened) return; const get = () => { const t = native.opened(); if (t && S.profile) openText(t); const f = native.file?.(); if (f && S.profile) import('./bring.js').then(m => m.bring([f], { say: t => t && toast(t) })); }; globalThis.ledgerOpened = get; get(); };
