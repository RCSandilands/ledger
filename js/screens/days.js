// Which days someone trains, and when in the day. The picker is shared by every plan, and has a page of its own.
import { html, useState, useStore, Icon, Head, Sec, go, toast } from '../ui/kit.js';
import { S, saveProfile, savePlan, clone, activePlan } from '../lib/store.js';
import { SLOTS, DAYS7, atOf, tidyAt, startOf } from '../lib/slots.js';
const many = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
/** Three buttons for one day. Tapping the one that is on takes it off again. */
const Three = ({ day, v, on }) => html`<span class="slots" role="group" aria-label=${`Time of day on ${day}`}>${SLOTS.map(([k, t]) => html`<button type="button" aria-pressed=${v === k} onClick=${() => on(v === k ? null : k)}>${t}</button>`)}</span>`;
/** The times beside the chosen days. Without setAt they belong to the person, not to one plan. */
export function Times({ on7, at, setAt }) {
  const mine = !setAt, now = mine ? tidyAt(S.profile.at7) : at, put = setAt || (at7 => saveProfile({ at7 })), [open, setOpen] = useState(on7.some(i => now[i]));
  if (!on7.length) return null;
  if (!open) return html`<button type="button" class="btn sm slotask" onClick=${() => setOpen(true)}><${Icon} n="timer" s="18" />Choose a time of day</button>`;
  return html`<div class="slotl">${on7.map(i => html`<div key=${i}><b>${DAYS7[i].slice(0, 3)}</b><${Three} day=${DAYS7[i]} v=${now[i]} on=${k => { const n = { ...now }; if (k) n[i] = k; else delete n[i]; put(n); }} /></div>`)}</div>`;
}
export const Days = ({ on7, set, want, at, setAt }) => html`<div class="week7" role="group" aria-label="Training days">${DAYS7.map((t, i) => html`<button type="button" aria-label=${t} aria-pressed=${on7.includes(i)} onClick=${() => set(on7.includes(i) ? on7.filter(x => x !== i) : [...on7, i].sort())}>${t.slice(0, 3)}</button>`)}</div>${want && on7.length !== want ? html`<p class="note">You picked ${many(on7.length, 'day')} for ${want} sessions a week. Sessions simply roll on to the next training day.</p>` : ''}<${Times} on7=${on7} at=${at} setAt=${setAt} />`;
/** The page: a whole week, each day a rest day or a time to train. */
export function TrainDays() {
  useStore(); const p = S.profile, q = activePlan(), [on7, set7] = useState(() => p.on7 || q?.on7 || [0, 2, 4]), [at, setAt] = useState(() => atOf(q, p)), [hours, setHours] = useState(() => Object.fromEntries(SLOTS.map(([k]) => [k, startOf(k, p)])));
  const pick = (i, k) => { const on = on7.includes(i), n = { ...at }; if (k === at[i] && on) { set7(on7.filter(x => x !== i)); delete n[i]; } else { if (!on) set7([...on7, i].sort()); n[i] = k; } setAt(n); }, rest = i => { const n = { ...at }; delete n[i]; setAt(n); set7(on7.filter(x => x !== i)); }, used = SLOTS.filter(([k]) => on7.some(i => at[i] === k)), plan = q && q.days.length;
  const save = () => { const at7 = Object.fromEntries(on7.filter(i => at[i]).map(i => [i, at[i]])); saveProfile({ on7, at7, hours }); if (q) { const n = clone(q); n.on7 = on7; n.at7 = at7; savePlan(n); } toast(q ? `Saved, and ${q.name} now follows it` : 'Saved. New plans start from these days'); history.length > 1 ? history.back() : go('train'); };
  return html`<main><${Head} back="train" title="Your training days" sub="Pick a time on the days you train" />
    <div class="tdays">${DAYS7.map((t, i) => { const on = on7.includes(i); return html`<div key=${t} class=${on ? 'on' : ''}><header><b>${t}</b>${on ? html`<button class="link" onClick=${() => rest(i)}>Make it a rest day</button>` : html`<small>Rest</small>`}</header><span class="slots" role="group" aria-label=${t}>${SLOTS.map(([k, n]) => html`<button aria-pressed=${on && at[i] === k} onClick=${() => pick(i, k)}>${n}</button>`)}</span></div>`; })}</div>
    ${used.length > 0 && html`<${Sec} title="Start times" note="Used for your calendar, and to remind you half an hour before."><div class="pad-x hoursl">${used.map(([k, t]) => html`<label key=${k}><span>${t}</span><input type="time" value=${hours[k]} onChange=${e => e.target.value && setHours({ ...hours, [k]: e.target.value })} /></label>`)}</div></${Sec}>`}
    <div class="pad"><button class="btn primary xl" disabled=${!on7.length} onClick=${save}>Save my training days</button><p class="note">${!on7.length ? 'Pick at least one day.' : q ? on7.length === plan ? `${q.name} moves to these days.` : `${q.name} has ${many(plan, 'session')} a week and you picked ${many(on7.length, 'day')}, so its sessions roll on to the next training day.` : 'A new plan starts from these days, and you can change them for any plan.'}${S.plans.some(x => x.on && x.kind) ? ' Running and event plans keep their own days, which you can change on the plan itself.' : ''}</p></div></main>`;
}
