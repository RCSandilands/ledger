import { html, useState, useStore, Icon, Head, Sec, Line, Empty, go, toast, openSheet, closeSheet, confirmSheet } from '../ui/kit.js';
import { S, ex, index, saveProfile, persistActive, uid, setRest } from '../lib/store.js';
import { mateFor, whose, restLeft, theirs, remember, numbers } from '../lib/duo.js';
import { kg, many, kindOf, setText } from '../lib/stats.js';
import { today, fDayMonth, clock, ago } from '../lib/dates.js';
import { Thumb } from '../ui/demo.js';
import { useTick, startRest, chime } from './timer.js';
import { RestPick } from './workout.js';
import { passOn, openShared, scanShared } from './pass.js';
import { PairCard } from './pair.js';
import { begin } from './common.js';
import { canPass } from '../lib/pass.js';
export const mateName = () => S.active?.duo?.name || S.profile.mate?.name || 'Your partner';
const restOf = (w, who, e) => who === 'mate' && w.duo.rest != null ? w.duo.rest : ex(e.ex).rest ?? S.profile.rest;
/** After either person's set: rest for whoever is next, counted from when they last lifted. */
export function afterSet(w, who) { (w.duo.last ||= {})[who] = Date.now(); const n = whose(w), left = n ? restLeft(w, n.who, restOf(w, n.who, n.e), Date.now()) : 0; left > 0 ? startRest(left) : setRest(null); }
export function DuoCard({ w, onDone, onEdit }) {
  useTick(500); const n = whose(w); if (!n) return html`<div class="duoc"><b>Both of you are done</b><p class="mut">Add another exercise, or press Finish.</p></div>`;
  const them = n.who === 'mate', l = them ? n.e.mate.sets : n.e.sets, s = l[n.i], x = ex(n.e.ex), left = restLeft(w, n.who, restOf(w, n.who, n.e), Date.now()), name = mateName(), cardio = kindOf(x, index().get(x.id)) === 'cardio', sets = l.filter(q => !q.warm).length, no = l.slice(0, n.i + 1).filter(q => !q.warm).length;
  return html`<section class=${'duoc' + (them ? ' them' : '')} aria-live="polite"><div class="duoc-t"><${Thumb} x=${x} s="60" /><span class="grow"><b>${them ? `${name}’s turn` : 'Your turn'}</b><small>${x.name}, ${s.warm ? 'warm-up' : `set ${no} of ${sets}`}</small></span></div>
    <button class="duoc-n" aria-label="Change weight or reps" onClick=${() => onEdit(n)}>${cardio ? `${kg(s.d || 0)} km, ${clock(s.t || 0)}` : them && !n.e.mate.known && !s.w && x.equip !== 'bodyweight' && x.equip !== 'band' ? 'Set a weight' : `${s.w ? `${kg(s.w)} kg × ` : ''}${s.r}${s.w ? '' : ' reps'}`}</button>
    ${left > 0 && html`<p class="mut">Rest ${clock(left)} more before this set</p>`}<button class="btn primary xl" onClick=${() => onDone(n)}>Done</button></section>`;
}
function Setup({ live }) {
  const m = S.profile.mate || {}, [name, setName] = useState(m.name || ''), [rest, setR] = useState(m.rest ?? null), [first, setF] = useState('me'), ok = name.trim();
  const run = () => closeSheet(() => { const mate = { ...mateFor(S.profile.mate, ok.slice(0, 30)), rest }; saveProfile({ mate }); const duo = { name: mate.name, rest, first }; if (live && S.active) { S.active.duo = duo; persistActive(); toast(`You and ${mate.name}, taking turns`); } else begin([], '', { duo }); });
  return html`<form class="pad" onSubmit=${e => { e.preventDefault(); if (ok) run(); }}><h2>Train together</h2><p class="mut">One phone, two people, turn about. Each of you has your own weights and rest. Their sets stay out of your log, and you can send them over at the end.</p><label class="field"><span>Who is with you?</span><input value=${name} maxlength="30" placeholder="Their name" autocomplete="off" onInput=${e => setName(e.target.value)} /></label>
    <div class="field"><span>Their rest</span><${RestPick} value=${rest} onChange=${setR} /></div><div class="field"><span>Who goes first?</span><div class="chips flush" role="group" aria-label="Who goes first">${[['me', 'Me'], ['mate', ok || 'Them']].map(([k, n]) => html`<button type="button" aria-pressed=${first === k} onClick=${() => setF(k)}>${n}</button>`)}</div></div><button class="btn primary" disabled=${!ok}>${live ? 'Take turns' : 'Start a workout together'}</button></form>`;
}
export const askDuo = live => openSheet(() => html`<${Setup} live=${live} />`, { label: 'Train together' });
export function stopDuo() { const w = S.active; confirmSheet({ title: `Carry on without ${w.duo.name}?`, body: 'The sets they have done are kept, ready to send.', yes: 'Carry on alone', danger: false, run: () => { keepTheirs(w); delete w.duo; w.entries.forEach(e => delete e.mate); setRest(null); persistActive(); } }); }
/** Puts the other person's part of a session aside for them. Gives it back, or null. */
export function keepTheirs(w) { const t = w?.duo && theirs(w, uid(), Date.now()); if (!t) return null; const p = w.plan && S.plans.find(q => q.id === w.plan.id); if (p?.pair) t.plan = { pair: p.pair.id, w: w.plan.w, d: w.plan.d }; saveProfile({ mate: remember(mateFor(S.profile.mate, w.duo.name), t) }); return t; }
const setsIn = t => t.entries.reduce((a, e) => a + e.sets.length, 0);
export const sendTheirs = t => passOn('workout', { ...t, from: S.profile.name || '', name: t.name || 'Workout together' });
/** On the page after a workout: their half of it. */
export function TheirHalf({ w }) { const m = S.profile.mate, t = m?.out?.find(t => t.start === w.start && t.date === w.date); if (!t) return null; return html`<section class="card"><h2>${t.who} did ${many(setsIn(t), 'set')}</h2><p class="mut">${t.entries.map(e => ex(e.ex).name).join(', ')}</p><button class="btn" onClick=${() => sendTheirs(t)}><${Icon} n="share" s="20" />Send it to ${t.who}</button></section>`; }
export function Together() {
  useStore(); const shared = S.plans.filter(p => p.pair && (!p.date || p.date >= today())).sort((a, b) => !!b.on - !!a.on), plan = S.plans.find(p => p.on && !p.pair && (p.kind === 'event' || canPass(p))),  m = S.profile.mate, out = [...(m?.out || [])].reverse(), log = Object.entries(m?.log || {}).filter(([k]) => S.exercises.some(e => e.id === k)).sort((a, b) => a[1].date < b[1].date ? 1 : -1), mine = numbers(index(), today()).filter(e => ex(e.ex).category !== 'Cardio');
  return html`<main><${Head} back="train" title="Train together" sub="On one phone, or on two" />
    ${shared.map(p => html`<${PairCard} key=${p.id} p=${p} />`)}
    <div class="acts"><button class="btn" onClick=${scanShared}><${Icon} n="scan" s="20" />Scan their code</button><button class="btn" onClick=${openShared}><${Icon} n="down" s="20" />Open a file or text</button></div>
    <${Sec} title=${shared.length ? 'Start another plan together' : 'A plan for two'} note="The same sessions on the same days, one plan on each phone. Each of you trains at your own level, then you swap updates and watch it fill in.">${plan && html`<${PairCard} p=${plan} />`}<div class="tiles"><button onClick=${() => go('event/hyrox')}><${Icon} n="flame" /><b>Hyrox doubles</b><small>Run together, share the stations</small></button><button onClick=${() => go('programmes')}><${Icon} n="flag" /><b>An event or programme</b><small>A 10K, a big ride, a strength block</small></button></div></${Sec}>
    <${Sec} title="One phone, taking turns"><p class="pad-x lede">Go through the same session together. It says whose turn it is, with that person’s own weight, reps and rest.</p><div class="pad stack"><button class="btn primary xl" onClick=${() => S.active ? S.active.duo ? go('workout') : (go('workout'), setTimeout(() => askDuo(true), 250)) : askDuo(false)}>${S.active?.duo ? 'Back to the workout' : S.active ? 'Add someone to this workout' : 'Start together'}</button><p class="note">Following a plan? Start your session as usual, then press “Train with someone” at the bottom of it.</p></div></${Sec}>
    ${out.length > 0 && html`<${Sec} title="Sessions to hand over" note="Send each one, and they open it in their own Ledger to add it to their log.">${out.map(t => html`<div class="line two"><button class="line-main" onClick=${() => sendTheirs(t)}><span class="margin"><b>${+t.date.slice(8)}</b><small>${fDayMonth(t.date).split(' ')[1]}</small></span><span class="entry"><span class="t">${t.who}: ${t.name || 'workout'}${t.sent ? ', sent' : ''}</span><span class="s">${many(setsIn(t), 'set')}: ${t.entries.map(e => ex(e.ex).name).join(', ')}</span></span></button><button class="btn sm" onClick=${() => sendTheirs(t)}>Send</button></div>`)}</${Sec}>`}
    <${Sec} title="Share your numbers first"><div class="pad-x"><p class="note">Training on their phone today? Send them your latest weights, so your half starts where you left off. It holds your name and last sets, nothing else.</p><button class="btn" disabled=${!mine.length} onClick=${() => passOn('numbers', { name: S.profile.name || 'My weights', list: mine })}><${Icon} n="share" s="20" />Send my weights</button></div></${Sec}>
    ${log.length > 0 && html`<${Sec} title=${`What ${m.name} lifted last`}>${log.slice(0, 12).map(([k, v]) => html`<div class="line"><span class="line-main"><span class="entry"><span class="t">${ex(k).name}</span><span class="s">${ago(v.date).replace(/^./, c => c.toUpperCase())}: ${v.sets.map(setText).join(', ')}</span></span></span></div>`)}<div class="pad"><button class="btn ghost" onClick=${() => confirmSheet({ title: `Forget ${m.name}?`, body: `Their weights${out.length ? ` and ${many(out.length, 'session')} you have not cleared` : ''} are removed from this phone. Your own log is not touched.`, yes: 'Forget them', run: () => { saveProfile({ mate: null }); toast('Removed'); } })}>Forget ${m.name}</button></div></${Sec}>`}</main>`;
}
