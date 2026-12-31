// Moving a plan about when life does not go to plan: pause, put off, skip, go back or start again. Every one can be undone.
import { html, useState, useStore, Icon, Head, Sec, Toggle, toast, openSheet, closeSheet, confirmSheet, go, Gone } from '../ui/kit.js';
import { S, savePlan, index, clone } from '../lib/store.js';
import { today, addDays, daysBetween, fDayMonth, fLong } from '../lib/dates.js';
import * as T from '../lib/timing.js';
import { progress, phaseOf } from '../lib/plan.js';
import * as E from '../lib/events.js';
import { many } from '../lib/stats.js';
import { Pick, startPlan } from './plan.js';
import { leavePair } from './pair.js';
import { openWhen } from './events.js';
const cur = p => clone(S.plans.find(x => x.id === p.id) || p);
/** Puts a changed plan in place, says what it means, and offers the way back. */
function put(p, q, say) { const was = cur(p); savePlan(q); toast(say, { action: 'Undo', run: () => savePlan(was), ms: 8000 }); }
const nice = d => { const n = daysBetween(today(), d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 7 ? `on ${fLong(d).split(' ')[0]}` : `on ${fLong(d)}`; };
const nextSay = q => { const d = T.outlook(q, S.workouts, today()).next; return d ? `Next session ${nice(d)}` : 'Nothing is left to do'; };
/** The week an event is in now, or the one a rolling plan has got to. */
const weekNow = p => T.isEvent(p) ? E.standingOf(p, S.workouts, today()).w : progress(p, S.workouts).next?.w ?? p.weeks - 1;

/* ---------- carrying on ---------- */
const HOW = [['on', 'Join the plan where it is now', 'The date does not move, so what you missed is let go'], ['back', 'Go back over what you missed', 'The weeks after it move along, and the last ones are kept as they are']];
function Carry({ p }) {
  const l = T.paused(p, today()), n = l ? daysBetween(l.from, today()) : 0, ev = T.isEvent(p), missed = ev && l ? T.lost(p, l.from, addDays(today(), -1)) : 0, [ease, setEase] = useState(true), [how, setHow] = useState(missed > 1 ? 'back' : 'on');
  return html`<div class="pad tsheet"><h2>Welcome back</h2><p class="mut">${n ? `${p.name} has been paused for ${many(n, 'day')}.` : ''} ${ev ? `Your event is ${fLong(p.date)}.` : 'Your sessions waited, so you start with the one you had got to.'}</p>
    ${missed > 0 && html`<${Pick} label="How to carry on" value=${how} options=${HOW} onChange=${setHow} />`}${n > 4 && p.kind !== 'run' && html`<${Toggle} label="Ease me back in" sub="The first week back is lighter" on=${ease} onChange=${setEase} />`}
    <button class="btn primary xl mt" onClick=${() => closeSheet(() => { const q = T.resume(cur(p), today(), { how, ease }); put(p, q, `Off you go. ${nextSay(q)}`); })}>Carry on from today</button></div>`;
}
/** Asks only when there is something to choose. */
export function carryOn(p) { const l = T.paused(p, today()), n = l ? daysBetween(l.from, today()) : 0; if (n > 4 && p.kind !== 'run') return openSheet(() => html`<${Carry} p=${p} />`, { label: 'Carry on' }); const q = T.resume(cur(p), today()); put(p, q, `Back on. ${nextSay(q)}`); }

/* ---------- pausing ---------- */
const AFTER = [[7, '1 week'], [14, '2 weeks'], [21, '3 weeks'], [28, '4 weeks']];
function Hold({ p }) {
  const now = today(), ev = T.isEvent(p), [from, setFrom] = useState(now), [open, setOpen] = useState(false), [back, setBack] = useState(addDays(now, 7)), [ease, setEase] = useState(true), [how, setHow] = useState('on');
  const n = daysBetween(from, back), ok = open || n > 0 && n <= 365 && (!ev || back < p.date), missed = ev && !open && ok ? T.lost(p, from, addDays(back, -1)) : 0, q = ok ? T.pause(cur(p), from, open ? null : addDays(back, -1), now, { ease, how: missed ? how : 'on' }) : null, o = q && !open && T.outlook(q, S.workouts, now);
  return html`<div class="pad tsheet"><h2>Pause ${p.name}</h2>
    <h3>From</h3><div class="chips flush wrap" role="group" aria-label="From">${[[now, 'Today'], [addDays(now, 1), 'Tomorrow']].map(([d, t]) => html`<button aria-pressed=${from === d} onClick=${() => { const k = daysBetween(from, back); setFrom(d); setBack(addDays(d, Math.max(1, k))); }}>${t}</button>`)}<label class=${'datechip' + (from > addDays(now, 1) ? ' on' : '')}><span>${from > addDays(now, 1) ? fDayMonth(from) : 'Another day'}</span><input type="date" aria-label="First day of the pause" min=${now} value=${from} onInput=${e => { const d = e.target.value; if (d >= now) { const k = daysBetween(from, back); setFrom(d); setBack(addDays(d, Math.max(1, k))); } }} /></label></div>
    <h3>For how long?</h3><div class="chips flush wrap" role="group" aria-label="For how long">${AFTER.map(([k, t]) => html`<button aria-pressed=${!open && n === k} onClick=${() => { setOpen(false); setBack(addDays(from, k)); }}>${t}</button>`)}<label class=${'datechip' + (!open && !AFTER.some(a => a[0] === n) ? ' on' : '')}><span>${!open && !AFTER.some(a => a[0] === n) ? `Back ${fDayMonth(back)}` : 'Pick a date'}</span><input type="date" aria-label="First day back" min=${addDays(from, 1)} value=${back} onInput=${e => { if (e.target.value > from) { setOpen(false); setBack(e.target.value); } }} /></label><button aria-pressed=${open} onClick=${() => setOpen(true)}>Until I say</button></div>
    ${missed > 0 && html`<h3>When you are back</h3><${Pick} label="When you are back" value=${how} options=${HOW} onChange=${setHow} />`}${!open && n > 4 && p.kind !== 'run' && html`<${Toggle} label="Ease me back in" sub="The first week back is lighter" on=${ease} onChange=${setEase} />`}
    <p class="note" aria-live="polite">${!ok ? ev && back >= p.date ? 'That runs past your event. Choose an earlier date, or change the date of the event.' : 'Choose a day after the first one.' : open ? `Nothing is due and nothing counts as missed until you press Carry on.${ev ? ' The date of your event does not move.' : ''}` : ev ? `Back ${fLong(back)}, with ${many(daysBetween(back, p.date), 'day')} to go.` : `${o?.next ? `Your next session would be ${fLong(o.next)}` : ''}${o?.end ? `, and the plan would finish about ${fLong(o.end).split(' ').slice(1).join(' ')}` : ''}.`}</p>
    <button class="btn primary xl" disabled=${!ok} onClick=${() => closeSheet(() => put(p, q, open ? 'Paused until you carry on' : from > now ? `Paused from ${fDayMonth(from)}` : `Paused. Back ${nice(back)}`))}>Pause the plan</button></div>`;
}
export const askPause = p => openSheet(() => html`<${Hold} p=${p} />`, { label: 'Pause the plan' });
/** For a plan that has not begun: a day to begin on. */
export const startLater = p => openSheet(() => html`<${Later} p=${p} />`, { label: 'Start on another day' });
function Later({ p }) {
  const now = today(), mon = addDays(now, 7 - (daysBetween('2024-01-01', now) % 7)), [d, set] = useState(mon);
  return html`<div class="pad tsheet"><h2>Start on another day</h2><p class="mut">Your first session falls on the first training day from then.</p><label class="field"><span>Start from</span><input type="date" min=${now} max=${addDays(now, 180)} value=${d} onInput=${e => set(e.target.value)} /></label><button class="btn primary xl" disabled=${!(d >= now)} onClick=${() => closeSheet(() => startPlan(d > now ? T.pause(cur(p), now, addDays(d, -1), now) : cur(p), () => go('plan/' + p.id)))}>Set the start day</button></div>`;
}

/* ---------- the page ---------- */
function Weeks({ p }) {
  const at = weekNow(p), g = progress(p, S.workouts), pick = w => closeSheet(() => { const back = w < at, q = T.goTo(cur(p), w, S.workouts, Date.now()), gone = q.skip.length - (p.skip || []).filter(k => +k.split('-')[0] < w).length; confirmSheet({ title: `Go to week ${w + 1}?`, body: back ? 'You do the plan again from there. Workouts you have logged stay in your history, and your weights stay where you have got to.' : gone > 0 ? `${many(gone, 'session')} before it ${gone === 1 ? 'is' : 'are'} skipped. You can come back to them.` : 'The plan carries on from there.', yes: `Go to week ${w + 1}`, danger: false, run: () => put(p, q, `Now on week ${w + 1}. ${nextSay(q)}`) }); });
  return html`<div class="pad tsheet"><h2>Go to another week</h2><p class="mut">You are on week ${at + 1}.</p><div class="wgrid">${Array.from({ length: p.weeks }, (_, i) => { const n = p.days.filter((_, d) => g.done.has(`${i}-${d}`)).length; return html`<button aria-pressed=${i === at} disabled=${i === at} onClick=${() => pick(i)}><b>${i + 1}</b><small>${phaseOf(p, i)?.name || (n === p.days.length ? 'Done' : n ? `${n} of ${p.days.length}` : i === at ? 'Now' : ' ')}</small></button>`; })}</div></div>`;
}
const Row = ({ i, t, s, on, bad }) => html`<button class=${bad ? 'dang' : ''} onClick=${on}><${Icon} n=${i} /><span>${t}${s && html`<small>${s}</small>`}</span></button>`;
export function Timing({ id }) {
  useStore(); const p = S.plans.find(x => x.id === id); if (!p) return html`<${Gone} back="train" title="Plan not found" />`;
  const now = today(), ev = T.isEvent(p), l = T.paused(p, now), c = !l && T.coming(p, now), o = T.outlook(p, S.workouts, now), at = weekNow(p), past = ev && p.date < now, over = past || !ev && !o.next && !l, begun = S.workouts.some(w => w.plan?.id === p.id);
  const skip = () => { const q = T.skipWeek(cur(p), at, S.workouts, now); put(p, q, `Week ${at + 1} let go. ${nextSay(q)}`); }, late = n => { const q = T.delay(cur(p), n, S.workouts, now); put(p, q, nextSay(q)); };
  const again = () => confirmSheet({ title: 'Start again from week 1?', body: ev ? `The plan is laid out again from today to ${fLong(p.date)}. Workouts you have logged stay in your history.` : 'The ticks are cleared and it begins today. Workouts you have logged stay in your history, and your weights start from what you lift now.', yes: 'Start again', danger: false, run: () => put(p, T.restart(cur(p), S.workouts, now, Date.now(), { exercises: S.exercises, index: index(), now }), 'Week 1 it is. Good luck') });
  return html`<main class="timing"><${Head} back=${'plan/' + p.id} title="Pause or move the plan" sub=${p.name} />
    <section class="card tnow"><small>${!p.on ? p.start ? 'Not being followed now' : 'Not started' : l ? 'Paused' : over ? 'Finished' : 'Under way'}</small><h2>${past ? 'The day has been' : `Week ${at + 1} of ${p.weeks}`}</h2><dl>${o.next && !l?.open && html`<div><dt>Next session</dt><dd>${fLong(o.next)}</dd></div>`}${l && html`<div><dt>Paused</dt><dd>${l.open || l.kind === 'ill' ? `Since ${fDayMonth(l.from)}` : `Until ${fDayMonth(l.to)}`}</dd></div>`}${c && html`<div><dt>Pause to come</dt><dd>${fDayMonth(c.from)} to ${fDayMonth(c.to)}</dd></div>`}${o.end && !l?.open && html`<div><dt>${ev ? 'Your event' : 'Finishes about'}</dt><dd>${fLong(o.end)}</dd></div>`}</dl>
      ${p.on && l && html`<button class="btn primary xl" onClick=${() => l.kind === 'ill' ? go('life/ill') : carryOn(p)}>${l.kind === 'ill' ? 'I’m better' : 'Carry on today'}</button>`}${c && html`<button class="btn" onClick=${() => put(p, T.resume(cur(p), now), 'Pause taken off')}>Take the pause off</button>`}${!p.on && html`<button class="btn primary xl" onClick=${() => startPlan(p, () => {})}>${p.start ? 'Pick this plan back up' : 'Start this plan'}</button>`}</section>
    ${p.on && !over && html`${!l && !ev && html`<${Sec} title="Put it off a little" note="Moves your next session, and everything after it moves along too."><div class="chips wrap" role="group" aria-label="Put it off by">${[[1, '1 day'], [2, '2 days'], [3, '3 days'], [7, '1 week']].map(([n, t]) => html`<button onClick=${() => late(n)}>${t}</button>`)}</div></${Sec}>`}
      <${Sec} title="Take a break"><div class="menu"><${Row} i="pause" t=${l ? 'Change the pause' : 'Pause the plan'} s="For a week or two, to a date, or until you say" on=${() => askPause(p)} /><${Row} i="moon" t="Away, ill or sore" s="Train with what is there, or ease back in" on=${() => go('life')} /></div></${Sec}>`}
    ${p.on && !past && html`<${Sec} title="Move about in it"><div class="menu">${!over && html`<${Row} i="next" t=${`Skip ${ev ? 'the rest of this week' : `what is left of week ${at + 1}`}`} s="Let it go and move on. Nothing counts against you" on=${skip} />`}${!ev && html`<${Row} i="cal" t="Go to another week" s="Forward or back" on=${() => openSheet(() => html`<${Weeks} p=${p} />`, { label: 'Go to another week' })} />`}${ev && html`<${Row} i="cal" t="Change the date or the days" s="The race has moved, or your week has" on=${() => openWhen(p)} />`}${T.canRestart(p, now) && (begun || at > 0) && html`<${Row} i="repeat" t="Start again from week 1" s="Your workouts stay in your history" on=${again} />`}</div></${Sec}>`}
    ${p.on && html`<${Sec} title="Stop"><div class="menu">${p.pair && html`<${Row} i="user" t=${`Carry on without ${p.pair.name}`} s="You keep the plan and your log" on=${() => leavePair(p)} />`}<${Row} i="x" t="Stop following this plan" s="It keeps its place under Other plans, on Train" on=${() => { put(p, { ...cur(p), on: false }, 'Stopped. It is under Other plans'); go('train'); }} /></div></${Sec}>`}</main>`;
}
/** The way in from a plan's own page. */
export const TimingBar = ({ p }) => html`<div class="pad-x movebar"><button class="btn" onClick=${() => go('timing/' + p.id)}><${Icon} n="pause" s="20" />Pause, skip or start again</button></div>`;
