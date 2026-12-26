import { html, useStore, Icon, Head, Sec, Line, go } from '../ui/kit.js';
import { S, exMap, ex, activePlan, activeRun, activeEvent } from '../lib/store.js';
import { today, fDayMonth, ago } from '../lib/dates.js';
import { muscleStatus, thousands } from '../lib/stats.js';
import { MUSCLES, MAIN_MUSCLES } from '../lib/muscles.js';
import { workoutTitle, exNames, repeatWorkout, startRoutine, begin } from './common.js';
import { NextUp, plural } from './plan.js';
import { NextRun } from './programmes.js';
import { RecordCard } from './record.js';
import { NextEvent } from './events.js';
import { EVENTS } from '../lib/events.js';
import { COL } from '../ui/viz.js';
import { Thumb } from '../ui/demo.js';
const QuickCard = ({ first }) => html`<button class=${'card linkcard' + (first ? ' lead' : '')} onClick=${() => go('quick')}><span class="grow"><h2>What should I train today?</h2><span class="mut">A session built from what is rested, your time and your kit</span></span><${Icon} n="next" /></button>`;
const Extras = () => html`<div class="tiles"><button onClick=${() => go('classes')}><${Icon} n="play" /><b>Classes</b><small>Follow along at home, 5 to 25 minutes</small></button><button onClick=${() => go(S.profile.challenge ? 'challenge/' + S.profile.challenge.id : 'challenges')}><${Icon} n="flag" /><b>${S.profile.challenge ? 'Your challenge' : 'Challenges'}</b><small>Four to eight weeks, small habits</small></button></div>`;
export function Train() {
  useStore(); const now = today(), p = activePlan(), last = S.workouts[0], due = muscleStatus(S.workouts, exMap(), now).filter(s => MAIN_MUSCLES.includes(s.muscle) && s.due && s.since <= 90), r = activeRun(), ev = activeEvent(), rest = S.plans.filter(x => x !== p && x !== r && x !== ev);
  return html`<main><${Head} title="Train" sub=${last ? `Last trained ${ago(last.date, now)}` : ''} />
    ${S.active ? html`<div class="pad"><button class="btn primary xl" onClick=${() => go('workout')}>Continue workout</button></div>` : ''}
    ${ev ? html`<${NextEvent} p=${ev} /><div class="pad-x two-a"><button class="btn" onClick=${() => go('plan/' + ev.id)}><${Icon} n="cal" s="20" />See the plan</button><button class="btn" onClick=${() => begin([], '')}><${Icon} n="plus" s="20" />Workout</button></div><${QuickCard} />` : p ? html`<${NextUp} p=${p} /><div class="pad-x two-a"><button class="btn" onClick=${() => go('plan/' + p.id)}><${Icon} n="cal" s="20" />See the plan</button><button class="btn" onClick=${() => begin([], '')}><${Icon} n="plus" s="20" />Workout</button></div><${QuickCard} />`
    : html`<${QuickCard} />
      <div class="card"><h2>Follow a programme</h2><p class="mut">Women’s and men’s splits, big lifts, phased programmes and classes, or have one built around you.</p><div class="thumbs">${['barbell squat', 'pull up', 'flat barbell bench press', 'running (outdoor)', 'deadlift'].map(x => html`<${Thumb} x=${ex(x)} s="60" />`)}</div><div class="two-a"><button class="btn primary" onClick=${() => go('find')}>Find my plan</button><button class="btn" onClick=${() => go('programmes')}>See them all</button></div></div><div class="pad-x"><button class="btn" onClick=${() => begin([], '')}><${Icon} n="plus" s="20" />Start an empty workout</button></div>`}
    ${r && html`<${NextRun} p=${r} />`}
    <${RecordCard} /><${Extras} />
    ${!ev && html`<${Sec} title="Train for an event" right=${html`<button class="link" onClick=${() => go('programmes/event')}>See all</button>`}><div class="evrow">${EVENTS.slice(0, 6).map(e => html`<button class="evcard" style=${`--c:${COL[e.col]}`} onClick=${() => go('event/' + e.id)}><${Thumb} x=${ex(e.x)} s=${84} /><b>${e.name}</b><small>${e.sub}</small></button>`)}</div></${Sec}>`}
    <div class="tiles">${(p || r || ev) && html`<button onClick=${() => go('programmes')}><${Icon} n="list" /><b>Programmes</b><small>Strength, running and big goals</small></button>`}<button onClick=${() => go('exercises')}><${Icon} n="dumbbell" /><b>Exercises</b><small>${S.exercises.length} with moving diagrams</small></button><button onClick=${() => go('history')}><${Icon} n="history" /><b>History</b><small>${S.workouts.length === 1 ? '1 workout' : `${thousands(S.workouts.length)} workouts`}</small></button></div>
    ${due.length > 0 && html`<${Sec} title="Due">${due.slice(0, 3).map(s => html`<${Line} m=${s.since} m2=${s.since === 1 ? 'day' : 'days'} hot=${s.ratio >= 2} title=${MUSCLES[s.muscle]} sub=${`You usually train it every ${s.usual === 1 ? 'day' : `${s.usual} days`}`} right=${html`<${Icon} n="next" s="18" />`} onClick=${() => go('progress/muscles/' + s.muscle)} />`)}</${Sec}>`}
    <${Sec} title="Routines" right=${html`<button class="link" onClick=${() => go('routine/new')}>New routine</button>`} note=${S.routines.length ? '' : 'For a session you repeat outside a plan. Your exercises come up already laid out.'}>
      ${S.routines.map(r => html`<div class="line two"><button class="line-main" onClick=${() => go('routine/' + r.id)}><span class="margin"><b>${r.items.length}</b><small>${r.items.length === 1 ? 'lift' : 'lifts'}</small></span><span class="entry"><span class="t">${r.name}</span><span class="s">${r.items.slice(0, 3).map(i => exMap().get(i.ex)?.name).join(', ')}</span></span></button><button class="btn sm" onClick=${() => startRoutine(r)}>Start</button></div>`)}</${Sec}>
    ${last && html`<${Sec} title="Do it again">${S.workouts.slice(0, 3).map(w => html`<div class="line two"><button class="line-main" onClick=${() => go('workout/' + w.id)}><span class="margin"><b>${+w.date.slice(8)}</b><small>${fDayMonth(w.date).split(' ')[1]}</small></span><span class="entry"><span class="t">${workoutTitle(w)}</span><span class="s">${exNames(w)}</span></span></button><button class="btn sm" onClick=${() => w.cls ? go('class/' + w.cls) : repeatWorkout(w)}>Repeat</button></div>`)}</${Sec}>`}
    ${(rest.length > 0 || p || r || ev) && html`<${Sec} title="Other plans" right=${html`<button class="link" onClick=${() => go('programmes')}>New plan</button>`} note=${rest.length ? null : 'Build another and switch when you like. This one keeps its place.'}>${rest.map(x => html`<${Line} m=${x.weeks} m2="weeks" title=${x.name} sub=${x.start ? 'Paused' : 'Not started'} right=${html`<${Icon} n="next" s="18" />`} onClick=${() => go('plan/' + x.id)} />`)}</${Sec}>`}</main>`;
}
