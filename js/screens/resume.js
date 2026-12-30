import { html, useStore, useEffect, Icon, Line, Sec, openSheet, closeSheet, go, toast } from '../ui/kit.js';
import { S, ex, resume, saveParked, dropParked, bringBack, discardActive, reopenWorkout, shelve } from '../lib/store.js';
import { canReopen, counts } from '../lib/session.js';
import { iso, ago, today } from '../lib/dates.js';
import { many } from '../lib/stats.js';
import { workoutTitle, reopen } from './common.js';
import { keepTheirs } from './duo.js';

const when = ms => { const d = new Date(ms); return `${ago(iso(d))} at ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`; };
const nameOf = w => w.name || w.entries.slice(0, 2).map(e => ex(e.ex).name).join(' and ') || 'Workout';
export const parked = () => S.profile?.parked || [];
/** Puts the open workout aside, exactly as it is, to be picked up another time. */
export function stopForNow() { const w = shelve(); go('train'); if (w) toast(`${nameOf(w)} is stopped. Resume it from Train.`, { action: 'Resume', run: () => { resume(w.id); reopen(); } }); }
/** Closes the open workout without saving it. It can be brought back for as long as the message shows. */
export function discard() { const w = S.active; discardActive(); go('today'); toast(w.again ? 'Changes discarded' : 'Workout discarded', { action: 'Undo', run: () => { bringBack(w); reopen(); } }); }
/** Recent enough to open again, and not open or stopped already. */
const free = w => canReopen(w, today()) && S.active?.id !== w.id && !parked().some(p => p.id === w.id);
const carryOnWith = w => { reopenWorkout(w); reopen(); };
/** Under a finished workout: opens it again, with the sets that were left. */
export const CarryOn = ({ w }) => free(w) ? html`<button class="btn" onClick=${() => carryOnWith(w)}><${Icon} n="play" s="20" />Carry on with it</button>` : null;
const More = ({ w }) => { const { done } = counts(w); return html`<div class="pad"><h2>${nameOf(w)}</h2><div class="menu">${done > 0 && html`<button onClick=${() => closeSheet(() => { keepTheirs(w); const f = saveParked(w.id); if (f) go('done/' + f.id); })}><${Icon} n="check" /><span>Finish it as it is<small>Saves the ${many(done, 'set')} you ticked</small></span></button>`}<button class="dang" onClick=${() => closeSheet(() => { dropParked(w.id); toast('Workout discarded', { action: 'Undo', run: () => bringBack(w, true) }); })}><${Icon} n="trash" />Discard it</button></div></div>`; };
/** Workouts that were stopped part way, each with a button to pick it up again. */
export function Stopped() {
  useStore(); return parked().map(w => { const { done, all } = counts(w), next = w.entries.find(e => e.sets.some(s => !s.done)); return html`<section class="card stopd" key=${w.id}><div class="stopd-t"><div class="grow"><h2>${nameOf(w)}</h2><p class="mut">${`${done} of ${many(all, 'set')} done. Stopped ${when(w.held)}.`}</p></div><button class="iconbtn" aria-label=${`Options for ${nameOf(w)}`} onClick=${() => openSheet(() => html`<${More} w=${w} />`, { label: nameOf(w) })}><${Icon} n="more" /></button></div><span class="stopd-b" aria-hidden="true"><u style=${`width:${all ? done / all * 100 : 0}%`}></u></span>${next && done > 0 && html`<p class="stopd-n">Next is ${ex(next.ex).name}</p>`}<button class="btn primary" onClick=${() => { resume(w.id); reopen(); }}><${Icon} n="play" s="20" />Resume</button></section>`; });
}
/** Where the widget's Resume button leads: straight back into the one stopped last. */
export function ResumeNow() { useEffect(() => { const w = parked()[0]; if (w && !S.active) resume(w.id); location.replace('#/workout'); }, []); return html`<main></main>`; }
/** The last workout, when it was finished recently enough to open again. */
export function JustDone() { useStore(); const w = S.workouts.find(free); return w ? html`<${Sec} title="Finished too soon?" note="Opens it again with any sets you had left. The time in between is not counted."><div class="blk"><${Line} m=${+w.date.slice(8)} m2=${ago(w.date)} title=${workoutTitle(w)} sub=${`${many(counts(w).all, 'set')} saved`} right=${html`<span class="btn sm">Carry on</span>`} onClick=${() => carryOnWith(w)} /></div></${Sec}>` : null; }
