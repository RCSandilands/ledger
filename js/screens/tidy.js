// Exercises that look like the same one written two ways, with one tap to put them together.
import { html, useStore, useState, Head, Icon, toast, go, confirmSheet } from '../ui/kit.js';
import { S, index, saveProfile, applyMerge } from '../lib/store.js';
import { mergeExercises } from '../lib/model.js';
import { pairs, key } from '../lib/tidy.js';
import { Thumb } from '../ui/demo.js';
import { many } from '../lib/stats.js';
export const found = () => pairs(S.exercises, id => (index().get(id) || []).length, S.profile.apart || []);
export function TidyCard() { const n = found().length; return n ? html`<button class="card linkcard" onClick=${() => go('tidy')}><span class="lk"><${Icon} n="edit" /></span><span class="grow"><h2>Tidy your exercise names</h2><span class="mut">${n === 1 ? 'One looks' : `${n} look`} like the same exercise written two ways</span></span><${Icon} n="next" /></button>` : ''; }
export function Tidy() {
  useStore(); const l = found(), [busy, setBusy] = useState(false);
  const join = async list => { setBusy(true); let n = 0; try { for (const x of list) { await applyMerge(x.from, x.to, mergeExercises(x.from.id, x.to.id, S.workouts, S.routines)); n++; } toast(n === 1 ? `Joined to ${list[0].to.name}` : `${n} exercises joined`); } catch { toast(n ? `${n} joined, then your phone refused the next save.` : 'That could not be saved. Nothing was changed.'); } setBusy(false); };
  return html`<main><${Head} back="exercises" title="Tidy names" sub=${l.length ? `${many(l.length, 'pair')} to check` : ''} />
    ${l.length ? html`<p class="note pad-x">Joining moves every session across, so your records and charts are in one place. It cannot be undone, so save a backup first if you are unsure. <button class="link" onClick=${() => go('settings/data')}>Back up</button></p>${l.length > 2 && html`<div class="pad-x"><button class="btn" disabled=${busy} onClick=${() => confirmSheet({ title: `Join all ${l.length}?`, body: 'Every pair on this page becomes one exercise. Check the list first, as this cannot be undone.', yes: `Join all ${l.length}`, run: () => join(l) })}>${busy ? 'Joining' : `Join all ${l.length}`}</button></div>`}
      ${l.map(x => html`<section class="card tidyc" key=${x.from.id}><div class="tidyp"><${Thumb} x=${x.from} s="52" /><span class="grow"><small>Now, with ${many(x.n, 'session')}</small><b>${x.from.name}</b></span></div><div class="tidyp"><${Thumb} x=${x.to} s="52" /><span class="grow"><small>Becomes</small><b>${x.to.name}</b></span></div><div class="two-a"><button class="btn primary" disabled=${busy} onClick=${() => join([x])}>Join them</button><button class="btn" disabled=${busy} onClick=${() => { const was = S.profile.apart || []; saveProfile({ apart: [...was, key(x.from.id, x.to.id)] }); toast('Kept apart', { action: 'Undo', run: () => saveProfile({ apart: was }) }); }}>Keep both</button></div></section>`)}`
    : html`<div class="empty"><h2>All tidy</h2><p>No two of your exercises look like the same one. If you know of a pair, open one, tap edit, and choose Merge into another exercise.</p><button class="btn primary" onClick=${() => go('exercises')}>See your exercises</button></div>`}</main>`;
}
