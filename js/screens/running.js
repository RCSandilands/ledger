// Running: the next run and what the coach says about it, this week, where your times are going, and coached runs for days without a plan.
import { TrainTabs } from '../ui/areas.js';
import { html, useState, useMemo, useStore, Icon, Head, Sec, Chips, Toggle, Shelf, Gone, go } from '../ui/kit.js';
import { S, activeRun, saveProfile } from '../lib/store.js';
import { today, clock, fDayMonth, fWeekday, daysBetween } from '../lib/dates.js';
import { whenIs } from '../lib/slots.js';
import * as C from '../lib/runcoach.js';
import { COACHED, TAGS, coachedOf, coachedParts } from '../lib/coached.js';
import { mine, trainAt, shape } from '../lib/runs.js';
import { standingOf, sess, eventOf, paceName, guideOf, PHASES, phaseOf } from '../lib/events.js';
import { guide } from '../lib/races.js';
import { sizeOf } from '../lib/far.js';
import { canRecord } from '../lib/recorder.js';
import { native } from '../lib/native.js';
import { progress } from '../lib/plan.js';
import { PACES } from '../lib/programmes.js';
import { Intervals, GpsToggle, beginRun, startRun } from './programmes.js';
import { launch } from './events.js';
import { NewPace, Behind } from './raceask.js';
import { RunCoach, PaceMove } from './runreview.js';
import { LifeNotes } from './weekly.js';
import { plural, DAY } from './plan.js';
const km = v => v >= 100 ? Math.round(v) : +v.toFixed(1), about = v => v >= 10 ? Math.round(v) : Math.round(v * 2) / 2;
/** The plan that holds someone's running, if there is one. */
export const runPlan = () => S.plans.find(p => p.on && p.kind === 'event' && ['run', 'ride'].includes(eventOf(p).sport) && p.keys.some(k => /quality|long|easy/.test(k)) && p.prog !== 'sportive') || (activeRun() && !activeRun().sport ? activeRun() : null);
const begin = n => { const p = S.plans.find(x => x.id === n.pid); p.kind === 'event' ? launch(p, n.w, n.d, sess(p, n.w, n.d)) : startRun(p, n.w, n.d); };
/** What the hard parts are aimed at, or the easy ones when there is nothing else. */
const aimOf = segs => { const x = segs.find(s => s.k === 'F') || segs.find(s => s.k === 'S') || segs.find(s => s.k === 'E'); return x?.p ? [clock(x.p[0]), clock(x.p[1]), x.k] : null; };

function Next({ n, now }) {
  const day = daysBetween(now, n.date), aim = aimOf(n.segs), on = S.run?.pid === n.pid, far = C.lengthOf(n.segs);
  return html`<section class="rnext"><button class="rnext-t" onClick=${() => go(`plan/${n.pid}/${n.w}/${n.d}`)}><small>${whenIs(n.date, n.slot, now)}</small><h2>${n.name}</h2><${Intervals} l=${n.segs} h=${n.segs.every(x => x.k === n.segs[0].k) ? 60 : 104} /></button>
    <dl class="rnext-f"><div><dd class="num">${C.minsOf(n.segs)}</dd><dt>minutes</dt></div><div><dd class="num">${about(far)}</dd><dt>km${n.segs.every(x => x.m) ? '' : ', or so'}</dt></div>${aim && html`<div><dd class="num">${aim[0]} to ${aim[1]}</dd><dt>a km, ${{ F: 'fast', S: 'steady', E: 'easy' }[aim[2]]} parts</dt></div>`}</dl>
    <button class=${'btn xl' + (day && !on ? '' : ' primary')} onClick=${() => on ? go('running') : begin(n)}>${on ? 'Continue your run' : day ? 'Run it today instead' : 'Start run'}</button>${native && html`<p class="rnext-w"><${Icon} n="watch" s="18" />With Ledger on your watch, you can leave your phone at home.</p>`}</section>`;
}
/** Seven days, each as tall as the run is long. Filled is done, outlined is still to come. */
function Week({ w, now }) {
  const top = Math.max(4, ...w.days.map(d => Math.max(d.done.reduce((a, x) => a + x.km, 0), d.due.reduce((a, x) => a + x.km, 0)))), left = w.days.reduce((a, d) => a + d.due.length, 0);
  return html`<${Sec} title="This week" right=${html`<button class="link" onClick=${() => go('runs')}>All results</button>`}><div class="pad-x"><p class="rweek-t"><b class="num">${km(w.km)}</b> km${w.all > w.km + .2 ? html` of about <b class="num">${Math.round(w.all)}</b>` : ''}<span>${w.of ? `${w.n} of ${plural(w.of, 'run')} done` : 'Nothing planned or run yet'}</span></p>
    <div class="rweek">${w.days.map((d, i) => { const did = d.done.reduce((a, x) => a + x.km, 0), due = d.due.reduce((a, x) => a + x.km, 0), v = did || due, to = d.done[0] ? 'workout/' + d.done[0].id : d.due[0] && `plan/${d.due[0].pid}/${d.due[0].w}/${d.due[0].d}`, say = `${fWeekday(d.date)}, ${did ? `ran ${km(did)} km` : d.done.length ? 'ran' : due ? `${d.due[0].name}, about ${about(due)} km` : d.missed ? 'missed' : 'no run'}`, body = html`<span class="rweek-b">${v || d.done.length ? html`<em class="num">${d.done.length ? km(did) : about(due)}</em><i class=${d.done.length ? 'did' : ''} style=${`height:${Math.max(7, v / top * 100)}%`}></i>` : html`<i class=${d.missed ? 'none miss' : 'none'}></i>`}</span><small class=${d.date === now ? 'now' : ''}>${DAY[i]}</small>`; return to ? html`<button key=${d.date} aria-label=${say} onClick=${() => go(to)}>${body}</button>` : html`<span key=${d.date} role="img" aria-label=${say}>${body}</span>`; })}</div>
    ${left > 0 && w.n > 0 && html`<p class="note flush">${left === 1 ? 'One run' : `${left} runs`} to go.</p>`}</div></${Sec}>`;
}
/** Effort as a bar, as tall as it is in the pictures of a run. */
const Level = ({ k }) => html`<i class=${'k' + k} style=${`height:${Math.round(PACES[k][2] * 44)}px`} aria-hidden="true"></i>`;
/** Expected times, and how far each has moved in six weeks. */
function Form({ now }) {
  const t = C.trend(S, now); if (!t) return null; const moved = t.rows.some(r => r.d != null), P = trainAt(t.from.t5), far = t.rows.some(r => r.far);
  return html`<${Sec} title="What you could run today" note=${moved ? 'If you raced it now, and how that has moved in six weeks.' : 'If you raced it now, going by your best recent run.'} right=${html`<button class="link" onClick=${() => go('runs')}>Why</button>`}><div class="rtimes">${t.rows.map(r => html`<button key=${r.km} onClick=${() => go('runs/run/' + r.km)}><small>${r.name}</small><b class="num">${clock(r.secs)}</b><span class=${!r.far && r.d < -2 ? 'up' : ''}>${r.far ? 'after the training' : r.d == null ? `${clock(r.secs / r.km)} a km` : Math.abs(r.d) < 3 ? 'about the same' : `${clock(Math.abs(r.d))} ${r.d < 0 ? 'quicker' : 'slower'}`}</span></button>`)}</div></${Sec}>
    <${Sec} title="Your paces" note="A kilometre. These go to your watch, and move as you do."><div class="rpaces">${P.map(([k, n, say, a, b]) => html`<div key=${k}><${Level} k=${k} /><span class="grow"><b>${n}</b><small>${say}</small></span><b class="num">${clock(a)} to ${clock(b)}</b></div>`)}</div></${Sec}>`;
}
const GOALS = [['e5k', '5K'], ['e10k', '10K'], ['half', 'Half'], ['marathon', 'Marathon'], ['start', 'Start running'], ['fit', 'Keep fit'], ['back', 'After a break']];
function NoPlan({ hero }) {
  return html`<section class=${'card rplan' + (hero ? ' lead' : '')}><h2>${hero ? 'Have a plan built for you' : 'A plan of your own'}</h2><p class="mut">Say what you want to run and which days suit. Every run comes with paces, and your watch coaches you through it.</p><div class="chips flush wrap" role="group" aria-label="What do you want to run?">${GOALS.map(([k, n]) => html`<button key=${k} onClick=${() => go('runplan/' + k)}>${n}</button>`)}</div><button class="btn primary" onClick=${() => go('runplan')}>Build my running plan</button></section>`;
}
function PlanRow({ p, now }) {
  const ev = p.kind === 'event', g = ev ? standingOf(p, S.workouts, now) : progress(p, S.workouts), w = ev ? g.w : g.next?.w ?? p.weeks - 1, done = ev ? g.done.size : g.count, all = ev ? g.all.length : g.total, togo = ev && g.days;
  return html`<section class="card rpl"><button class="card-t" onClick=${() => go('plan/' + p.id)}><span class="grow"><small>Week ${w + 1} of ${p.weeks}${ev ? `, ${PHASES[phaseOf(p, w)][0].toLowerCase()} phase` : ''}</small><h2>${p.name}</h2><span class="mut">${done} of ${plural(all, 'session')} done${togo > 0 ? `, ${plural(togo, 'day')} to go` : ''}</span></span><${Icon} n="next" /></button><div class="rpl-b" aria-hidden="true"><i style=${`width:${all ? done / all * 100 : 0}%`}></i></div><div class="two-a"><button class="btn" onClick=${() => go('plan/' + p.id)}>See the plan</button><button class="btn" onClick=${() => go('timing/' + p.id)}>Move things</button></div></section>`;
}
const Card = ({ r, P }) => { const l = coachedParts(r, P); return html`<button class="coachc" onClick=${() => go('coached/' + r.id)}><${Intervals} l=${l} h=${44} /><b>${r.name}</b><small>${C.minsOf(l)} minutes</small></button>`; };
const pacesNow = now => { const p = runPlan(); return C.pacesFor(S, now, p?.opts?.t5 ? p : null); };
export function RunHome() {
  useStore(); const now = today(), list = useMemo(() => mine(S.workouts), [S.v]), p = runPlan(), n = useMemo(() => C.nextRun(S, now), [S.v, now]), w = useMemo(() => C.weekRuns(S, now), [S.v, now]), [tag, setTag] = useState('all'), P = pacesNow(now), last = list[0], fresh = last && daysBetween(last.date, now) < 8, ev = p?.kind === 'event', past = ev && p.date < now;
  return html`<main><${Head} back="train" title="Running" sub=${p && !past ? p.name : 'Your coach, plans and results'} /><${TrainTabs} at="run" />
    <p class="rsay">${C.says(S, now, n)}</p>${S.run && S.run.pid !== n?.pid && html`<div class="pad-x"><button class="btn primary xl" onClick=${() => go('running')}>Continue your run</button></div>`}
    ${ev && !past && html`<${NewPace} p=${p} /><${PaceMove} p=${p} /><${Behind} p=${p} />`}${p && html`<div class="pad-x"><${LifeNotes} p=${p} /></div>`}
    ${n ? html`<${Next} n=${n} now=${now} />` : (!p || past) && html`<${NoPlan} hero />`}
    ${(w.of > 0 || list.length > 0) && html`<${Week} w=${w} now=${now} />`}
    ${fresh && html`<${LastRun} w=${last} />`}
    ${p && html`<${Sec} title="Your plan"><${PlanRow} p=${p} now=${now} /></${Sec}>`}
    <${Form} now=${now} />
    <${Sec} title="Coached runs" note=${native ? 'No plan needed. These are in Ledger on your watch as well.' : 'No plan needed. Pick one and the coach talks you through it.'}><${Chips} label="Kind" value=${tag} options=${TAGS} onChange=${setTag} /><div class="rcards">${COACHED.filter(r => tag === 'all' || r.tag === tag).map(r => html`<${Card} key=${r.id} r=${r} P=${P} />`)}</div></${Sec}>
    ${n && (!p || past) && html`<${NoPlan} />`}
    <${Shelf} title="More running" rows=${[['run', 'Record a run', 'Distance, pace and a map, with no coaching', () => go('record')], ['trophy', 'Running results', 'Best times, and the pace for a time you want', () => go('runs')], p && ['flag', 'Build a different plan', 'Another distance, or other days', () => go('runplan')], native && ['watch', 'Running with just your watch', 'What it can do without your phone', () => go('help/runwatch')], ['history', 'Workout history', 'Every run you have logged', () => go('history')]]} /></main>`;
}
function LastRun({ w }) { const c = html`<${RunCoach} w=${w} short />`, s = w.entries[0].sets[0] || {}; return html`<${Sec} title="Your last run"><button class="award" onClick=${() => go('workout/' + w.id)}><span class="grow"><span>${w.name || 'Run'}</span><small>${fWeekday(w.date)} ${fDayMonth(w.date)}${s.d && s.t ? `, ${clock(s.t / s.d)} a km` : ''}</small></span><b class="num">${s.d ? `${km(s.d)} km` : ''}</b><${Icon} n="next" s="20" /></button>${c}</${Sec}>`; }

/** Spoken help, for any run guided on this phone. */
export const Voices = () => html`<${Toggle} label="Speak each change" sub="What is next, ten seconds before it, and how each part went" on=${S.profile.voice !== false} onChange=${voice => saveProfile({ voice })} />${canRecord && S.profile.voice !== false && html`<${Toggle} label="Help me keep to the pace" sub="Says so when you are too quick or too slow. Needs GPS" on=${S.profile.paceVoice !== false} onChange=${paceVoice => saveProfile({ paceVoice })} />`}`;
/** The parts in words, with any that repeat said once. */
export function inLines(l) {
  const one = x => `${sizeOf(x).replace(/ minutes?$/, ' min')} ${paceName(x.k, 'run')[0].toLowerCase()}`, t = l.map(one), out = []; let i = 0;
  while (i < t.length) { let n = 1; if (i + 3 < t.length && t[i] !== t[i + 1]) while (t[i + 2 * n] === t[i] && t[i + 2 * n + 1] === t[i + 1] && i + 2 * n + 1 < t.length) n++; if (n > 1) { out.push(`${n} times: ${t[i]}, then ${t[i + 1]}`); i += 2 * n; } else out.push(t[i++]); } return out.map(s => s[0].toUpperCase() + s.slice(1));
}
export function Coached({ id }) {
  useStore(); const now = today(), r = coachedOf(id); if (!r) return html`<${Gone} back="run" title="Run not found" />`; const P = pacesNow(now), l = coachedParts(r, P), g = guide(r.type, 'run'), kinds = [...new Set(l.map(x => x.k))], t5 = shape(mine(S.workouts), now);
  return html`<main class="spage"><${Head} back="run" title=${r.name} sub=${`${C.minsOf(l)} minutes, about ${about(C.lengthOf(l))} km`} /><div class="pad-x"><${Intervals} l=${l} h=${120} /><p class="lede mt">${r.why}</p></div>
    <${Sec} title="The run"><ol class="method pad-x">${inLines(l).map(s => html`<li>${s}</li>`)}</ol><div class="pad-x">${kinds.map(k => { const x = l.find(q => q.k === k); return html`<div class="kindrow" key=${k}><i class=${'k' + k}></i><b>${paceName(k, 'run')[0]}</b><small>${x.p ? `${clock(x.p[0])} to ${clock(x.p[1])} a kilometre` : r.hill && k === 'F' ? 'By feel, as a hill has its own pace' : paceName(k, 'run')[1]}</small></div>`; })}${!t5 && !P && html`<p class="note flush">Log or record a run of 1.5 km or more and these get paces of your own.</p>`}</div></${Sec}>
    <${Sec} title="Getting it right" note=${`Effort ${/ on /.test(g.feel) ? g.feel.replace(' on ', ' out of 10 on ') : g.feel + ' out of 10'}.`}><ul class="blist">${g.tips.map(t => html`<li>${t}</li>`)}</ul></${Sec}>
    <div class="mt"><${GpsToggle} far=${l.some(x => x.m)} /><${Voices} /></div>${native && html`<p class="note pad-x">On your watch, open Run, then Coached runs. It needs no phone with it.</p>`}
    <div class="startbar"><button class="btn primary xl" onClick=${() => beginRun({ name: r.name, coached: r.id, segs: l })}>Start</button></div></main>`;
}
