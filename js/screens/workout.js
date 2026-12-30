import { html, useState, useEffect, useStore, Icon, Mark, openSheet, closeSheet, go, goBack, toast, confirmSheet, Toggle, Seg, Head } from '../ui/kit.js';
import { S, ex, index, holdWorkout, setRest, persistActive, newEntry, finishWorkout, leftOpen, saveWorkout, clean, emit, saveExercise, uid } from '../lib/store.js';
import { achievements, kindOf, setText, leftText, many, kg, kg1, records, platesFor, e1rm } from '../lib/stats.js';
import { nextUp, warmups, chain, turn } from '../lib/coach.js';
import { counts, allDone, inView, after, takeOut, moveTo, putIn, planText } from '../lib/session.js';
import { openSetPlan } from './setplan.js';
import { openSoFar } from './sofar.js';
import { openLineup } from './lineup.js';
import { parked, Stopped, JustDone, stopForNow, discard } from './resume.js';
import { LockCard } from './remind.js';
import { feel } from '../ui/feel.js';
import { STEP, BAR } from '../lib/muscles.js';
import { fFull, ago, today, daysBetween, clock } from '../lib/dates.js';
import { PlateDiagram, LineChart } from '../ui/charts.js';
import { BodyPair, exerciseLevels } from '../ui/bodymap.js';
import { Demo, Cues, Thumb } from '../ui/demo.js';
import { pickExercise } from './picker.js';
import { awardText, muscleWords, begin } from './common.js';
import { LeftOpen, startRest, RestBar, Elapsed, armSound } from './timer.js';
import { bandsOf, sayBlock, SAY, warmText, warmMins } from '../lib/blocks.js';
import { KIT, options, slotOf } from '../lib/plan.js';
import { Band } from '../ui/cover.js';
import { BeatChip } from './beat.js';
import { ensure } from '../lib/duo.js';
import { DuoCard, afterSet, askDuo, stopDuo, keepTheirs, mateName } from './duo.js';

const barOf = x => x.bar ?? BAR[x.equip];
/** Whether a set is measured in distance or time rather than reps. A burpee is cardio, but it is still counted. */
export const timedSet = (s, kind) => kind === 'cardio' ? !(s.r && !s.d && !s.t) : !!(s.d || s.t && !s.r);
const span = t => t < 60 ? [t, 'sec'] : [clock(t), 'min'], far = d => d < 1 ? [Math.round(d * 1000), 'm'] : [kg(d), 'km'];
const save = live => live ? persistActive() : emit();
/** Brings an exercise to the top, under the bar with the clock. */
const show = id => setTimeout(() => document.getElementById('ent-' + id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 60);
/** Adds exercises to the open workout, next or at the end. */
export const addTo = w => pickExercise((ids, next) => { putIn(w, ids.map(id => newEntry(id)), next); persistActive(); }, { w });
export const editList = w => openLineup(w, { live: true, add: () => addTo(w), swap: e => openSwap(w, e, true) });
/** The other person's half of an exercise, in the shape the set list and number pad work with. */
const half = e => ({ id: 'm' + e.id, ex: e.ex, sets: e.mate.sets, of: e });
/** A held set whose time is up. t is how long it really was, if it was cut short. */
export function holdDone(h, t) { if (h.prep) { const p = S.active?.prep?.find(q => q.ex === h.prep); if (!p) return; const n = (p.did || 0) + 1, of = p.sets * (p.side ? 2 : 1); if (n >= of) { p.done = true; delete p.did; feel.done(); } else { p.did = n; feel.set(); } return persistActive(); } const e = S.active?.entries.find(q => q.id === h.id), s = e?.sets[h.i]; if (!s || s.done) return; if (t) s.t = t; tick(e, h.i, true); }
export function tick(e, i, live) {
  const s = e.sets[i]; s.done = !s.done; delete s.left; if (live && s.done) s.at = Date.now(); else delete s.at; if (live && s.done && S.active.held) holdWorkout();
  if (s.done && live && S.active.duo) { armSound(); if (e.of) feel.set(); if (e.of) e.of.mate.known = true; if (!s.warm) afterSet(S.active, e.of ? 'mate' : 'me'); }
  if (e.of) return save(live);
  if (live && !s.done) S.active.open = e.id;
  if (s.done && live) {
    S.active.last = e.id; armSound(); const x = ex(e.ex), won = achievements((index().get(e.ex) || []).filter(q => q.wid !== S.active.id), e.sets.filter((q, j) => j !== i && q.done), s, S.active.date);
    feel[won.length ? 'record' : e.sets.every(q => q.done) ? 'done' : 'set'](); if (won.length) toast(won.map(awardText).join('. '), { big: true });
    const run = chain(S.active.entries, S.active.entries.indexOf(e));
    if (S.active.duo) { /* turns are worked out above */ } else if (S.active.entries.every(allDone)) setRest(null); // Nothing left to rest for.
    else if (!s.warm && run.length > 1) { const n = turn(run, e); if (n.rest) startRest(Math.max(...run.map(q => ex(q.ex).rest ?? q.rest ?? S.profile.rest))); if (n.to && n.to !== e && !S.active.guide) { if (!n.rest) toast(`Now ${ex(n.to.ex).name}`); show(n.to.id); } }
    else if (!s.warm) startRest(x.rest ?? e.rest ?? S.profile.rest);
    // Finished: this one folds away and the next one opens.
    const to = S.active.duo ? null : after(S.active, e); if (to) { S.active.open = to.id; if (!S.active.guide) { if (to.id) show(to.id); else scrollTo({ top: 0 }); } }
  }
  save(live);
}
/** Ends the workout. With sets still to do it offers to stop for now instead, so nothing is lost by leaving early. */
export function finishNow(w) {
  const { all, done } = counts(w), end = () => { const t = keepTheirs(w), f = finishWorkout(); location.replace(f ? '#/done/' + f.id : '#/together'); if (!f && t) toast(`${t && S.profile.mate.name}’s sets are saved. You ticked none of your own.`, { ms: 6000 }); };
  if (done && done === all) return end();
  openSheet(() => html`<div class="pad"><h2>${done ? 'Finish workout?' : 'Nothing ticked yet'}</h2><p class="mut">${done ? `You have ticked ${done} of ${many(all, 'set')}.` : 'A workout needs at least one ticked set to be saved.'}</p><div class="stack ends">
    ${done > 0 && html`<button class="btn primary" onClick=${() => closeSheet(end)}><span>Finish workout<small>Saves what you ticked and leaves out the rest</small></span></button>`}
    ${w.entries.length > 0 && html`<button class=${'btn' + (done ? '' : ' primary')} onClick=${() => closeSheet(stopForNow)}><span>Stop for now<small>Keeps it all, ready to resume later</small></span></button>`}
    <button class="btn ghost" onClick=${() => closeSheet(discard)}>${w.again ? 'Discard changes' : 'Discard workout'}</button></div></div>`, { label: 'Finish workout' });
}
export function Workout() {
  useStore(); const w = S.active;
  // Coming back lands on the exercise being done, not at the top.
  useEffect(() => { if (!w || !w.last || leftOpen()) return; const t = setTimeout(() => { if (scrollY < 10) document.querySelector('.wk .ent:not(.foldw)')?.scrollIntoView({ block: 'start' }); }, 90); return () => clearTimeout(t); }, [w?.id]);
  if (!w) return html`<main><${Head} title="Workout" />${parked().length > 0 ? html`<${Stopped} />` : html`<div class="empty"><h2>No workout open</h2><p>Start one here, or pick a session from Train.</p></div>`}<div class="pad stack"><button class=${'btn' + (parked().length ? '' : ' primary')} onClick=${() => begin([], '')}><${Icon} n="plus" s="20" />Start an empty workout</button><button class="btn" onClick=${() => go('train')}>See my sessions</button></div><${JustDone} /></main>`;
  if (w.duo) ensure(w, S.profile.mate); const sets = w.entries.flatMap(e => [...e.sets, ...(w.duo ? e.mate.sets : [])]), done = sets.filter(s => s.done).length;
  const finish = () => finishNow(w), B = bandsOf(w.entries, q => q.main);
  return html`<main class=${'wk' + (w.held ? ' held' : '') + (w.entries.length ? ' barred' : '')}><header class="wk-head live">
      <h1 class="wk-h1"><button class="wk-title" onClick=${() => openSheet(() => html`<${Details} w=${w} live />`, { label: 'Workout details' })}><b>${w.name || 'Workout'}</b><span>${w.held ? 'Paused, ' : ''}${sets.length ? `${done} of ${many(sets.length, 'set')}` : 'No sets yet'}</span></button></h1><${BeatChip} /><div class="wk-clock"><b><${Elapsed} from=${w.start} held=${w.held} /></b><button class="iconbtn" aria-label=${w.held ? 'Carry on' : 'Pause the clock'} onClick=${holdWorkout}><${Icon} n=${w.held ? 'play' : 'pause'} s="22" /></button></div><button class="btn sm primary" onClick=${finish}>Finish</button>
      ${sets.length > 0 && html`<span class="wk-bars" role="img" aria-label=${`${done} of ${sets.length} sets done`}>${B.map(b => { const q = b.l.flatMap(e => e.sets), n = q.filter(x => x.done).length; return q.length > 0 && html`<i style=${`flex:${q.length}`}><u style=${`width:${n / q.length * 100}%`}></u></i>`; })}</span>`}</header>
    <${LeftOpen} />${w.entries.length > 0 && html`<${LockCard} />`}
    ${w.prep?.length > 0 && html`<${Prep} w=${w} />`}
    ${w.duo && w.entries.length > 0 && html`<${DuoCard} w=${w} onDone=${n => tick(n.who === 'mate' ? half(n.e) : n.e, n.i, true)} onEdit=${n => openSheet(() => html`<${SetPad} w=${w} e=${n.who === 'mate' ? half(n.e) : n.e} i=${n.i} live />`, { label: 'Edit set', cls: 'padsheet' })} />`}
    ${w.entries.length ? html`<${Entries} w=${w} live />` : html`<div class="pad startw"><h2>What are you training?</h2><p class="mut">Your last weights and reps are filled in for you, ready to log.</p><button class="btn primary xl" onClick=${() => addTo(w)}><${Icon} n="plus" />Choose exercises</button></div><${Usual} w=${w} />`}
    <div class="pad stack">${done > 0 && done === sets.length && html`<button class="btn primary xl" onClick=${finish}>Complete workout</button>`}
      <button class="btn" onClick=${() => w.duo ? stopDuo() : askDuo(true)}><${Icon} n="user" s="20" />${w.duo ? `Carry on without ${w.duo.name}` : 'Train with someone'}</button>
      ${w.entries.length > 0 && html`<button class="btn" onClick=${stopForNow}><${Icon} n="pause" s="20" />Stop for now, resume later</button>`}
      <button class="btn ghost" onClick=${() => done ? confirmSheet({ title: w.again ? 'Discard changes?' : 'Discard workout?', body: w.again ? 'It goes back to how you saved it.' : `The ${many(done, 'set')} you ticked will not be saved. To keep them for later, stop it for now instead.`, yes: w.again ? 'Discard changes' : 'Discard workout', run: discard }) : discard()}>${w.again ? 'Discard changes' : 'Discard workout'}</button></div>
    ${w.entries.length > 0 && html`<nav class="wkbar" aria-label="This workout"><button aria-label="Add exercises" onClick=${() => addTo(w)}><${Icon} n="plus" /><span>Add</span></button><button aria-label="Edit workout" onClick=${() => editList(w)}><${Icon} n="list" /><span>Edit</span></button><button aria-label="So far, a summary of this workout" onClick=${() => openSoFar(finish)}><${Icon} n="chart" /><span>So far</span></button>${!w.duo && done < sets.length && html`<button aria-label="Guide me through it, one move at a time" onClick=${() => { armSound(); w.guide = true; persistActive(); go('guided'); }}><${Icon} n="play" /><span>Guide me</span></button>`}</nav>`}
    <${RestBar} /></main>`;
}
/** The warm-up. Ticked off as you go, and left out of the log. */
function Prep({ w }) {
  const all = w.prep.every(i => i.done), left = w.prep.filter(i => !i.done).length, [open, setOpen] = useState(left < w.prep.length && !all), put = f => { f(); persistActive(); };
  if (all && !open || w.prep.off) return html`<button class="prepdone" onClick=${() => setOpen(true)}><${Icon} n="check" s="20" /><span class="grow">Warm-up done</span><${Icon} n="down" s="18" /></button>`;
  if (!open) return html`<button class="prepdone" aria-expanded="false" onClick=${() => setOpen(true)}><${Icon} n="flame" s="20" /><span class="grow">Warm-up<small>${many(left, 'easy move')}, about ${warmMins(w.prep)} minutes</small></span><${Icon} n="down" s="18" /></button>`;
  return html`<section class="blk k-warm prep"><button class="prepup" aria-expanded="true" onClick=${() => setOpen(false)}><span class="grow"><b>Warm-up</b><small>${SAY.warm[1]}</small></span><${Icon} n="down" s="18" /></button>${w.prep.map(i => html`<div class=${'prepr' + (i.done ? ' done' : '')} key=${i.ex}><button class="ent-n" onClick=${() => openSheet(() => html`<${Peek} x=${ex(i.ex)} />`, { label: ex(i.ex).name })}><${Thumb} x=${ex(i.ex)} s="56" /><span class="grow"><b>${ex(i.ex).name}</b><small>${warmText(i)}</small></span></button><button class="tick-b" aria-pressed=${!!i.done} aria-label=${`${ex(i.ex).name} done`} onClick=${() => { put(() => { i.done = !i.done; }); if (w.prep.every(q => q.done)) setOpen(false); }}><${Icon} n="check" s="24" /></button></div>`)}
    <button class="link prep-s" onClick=${() => { const was = w.prep; put(() => { delete w.prep; }); toast('Warm-up skipped', { action: 'Undo', run: () => put(() => { w.prep = was; }) }); }}>${left < w.prep.length ? 'Skip the rest' : 'Skip the warm-up'}</button></section>`;
}
/** The exercises someone does most lately, to start an empty workout in one tap. */
function Usual({ w }) {
  const l = [...index()].map(([id, ss]) => [id, ss.filter(s => daysBetween(s.date, today()) <= 120).length]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6); if (!l.length) return null;
  return html`<h2 class="month">You often do</h2>${l.map(([id]) => html`<button class="pick" onClick=${() => { w.entries.push(newEntry(id)); persistActive(); }}><${Thumb} x=${ex(id)} /><span class="grow"><span>${ex(id).name}</span><small>Last done ${ago(index().get(id).at(-1).date)}</small></span><${Icon} n="plus" /></button>`)}`;
}
export function EditWorkout() {
  useStore(); const w = S.draft; useEffect(() => { if (!S.draft) location.replace('#/history'); }, []); if (!w) return null;
  const done = () => { const c = clean(w); if (!c.entries.length) return toast('Add at least one set before saving.'); c.src = 'ledger'; const was = S.workouts.some(x => x.id === c.id); S.draft = null; if (S.profile.undone?.id === c.id) delete S.profile.undone; saveWorkout(c); if (was) goBack('history'); else location.replace('#/workout/' + c.id); toast('Workout saved'); };
  return html`<main class="wk"><header class="wk-head"><button class="iconbtn" aria-label="Cancel" onClick=${() => { S.draft = null; goBack('history'); }}><${Icon} n="x" /></button>
      <h1 class="wk-h1"><button class="wk-title" onClick=${() => openSheet(() => html`<${Details} w=${w} />`, { label: 'Workout details' })}><b>${fFull(w.date)}</b><span>Change date, name or note</span></button></h1><button class="btn sm primary" onClick=${done}>Save</button></header>
    <${Entries} w=${w} /><div class="pad"><button class="btn" onClick=${() => pickExercise(ids => { w.entries.push(...ids.map(id => { const e = newEntry(id); e.sets.forEach(s => s.done = true); return e; })); emit(); })}><${Icon} n="plus" />Add exercises</button></div></main>`;
}
const Details = ({ w, live }) => html`<div class="pad"><h2>Workout details</h2>
  <label class="field"><span>Name</span><input value=${w.name || ''} placeholder="Named after its muscles if left blank" maxlength="60" onInput=${e => { w.name = e.target.value; save(live); }} /></label>
  <label class="field"><span>Date</span><input type="date" value=${w.date} max=${today()} onChange=${e => { if (e.target.value && e.target.value <= today()) { w.date = e.target.value; save(live); } }} /></label>
  ${!live && w.start && w.end && !w.track && !w.pulse && !w.run && html`<label class="field"><span>Length in minutes</span><input inputmode="numeric" value=${Math.max(1, Math.round((w.end - w.start) / 6e4))} onInput=${e => { const m = parseInt(e.target.value, 10); if (m > 0 && m < 1440) { w.end = w.start + m * 6e4; save(live); } }} /></label>`}
  <label class="field"><span>Note</span><textarea rows="3" onInput=${e => { w.note = e.target.value; save(live); }}>${w.note || ''}</textarea></label><button class="btn primary" onClick=${() => closeSheet()}>Done</button></div>`;

const none = html`<div class="empty"><h2>No exercises yet</h2><p>Add your first one. Your last session's sets will be filled in, ready to tick.</p></div>`;
/** One more round of a circuit or superset, or one fewer. A round with a set already ticked stays. */
function MoreRounds({ w, b, n }) {
  const lists = b.l.flatMap(e => [e.sets, ...(w.duo && e.mate?.sets.length ? [e.mate.sets] : [])]), what = b.kind === 'circuit' ? 'round' : 'set', can = n > 1 && lists.every(l => l.length < 2 || !l.at(-1).done), add = () => { lists.forEach(l => { if (!l.length) return; const { left, ...q } = l.at(-1); l.push({ ...q, warm: false, done: false }); }); save(true); }, cut = () => { lists.forEach(l => { if (l.length > 1) l.pop(); }); save(true); };
  return html`<div class="fitrow live"><b class="grow">${many(n, what)}</b><button class="btn sm" disabled=${!can} aria-label=${`One ${what} fewer`} onClick=${cut}>One fewer</button><button class="btn sm" aria-label=${`One more ${what}`} onClick=${add}>One more</button></div>`;
}
/** The exercises, under a heading for each block when the workout has blocks. */
const Entries = ({ w, live }) => {
  if (!w.entries.length) return none; const B = bandsOf(w.entries, e => e.main), show = live && B.some(b => b.kind !== 'single'), seen = inView(w, !live || w.duo || S.profile.wkAll), one = e => html`<${seen.has(e.id) ? Entry : Folded} key=${e.id} w=${w} e=${e} n=${w.entries.indexOf(e)} live=${live} banded=${show} />`;
  return show ? B.map(b => { const open = b.l[0].sets.filter(s => !s.warm), [t, s] = sayBlock(b, open.length), n = Math.min(...b.l.map(e => e.sets.filter(q => q.done && !q.warm).length)); return html`<section class=${'wblk k-' + b.kind} key=${b.l[0].id}><${Band} kind=${b.kind} t=${t} s=${s} right=${b.kind === 'circuit' && open.length > 1 && (n < open.length ? `Round ${n + 1}` : 'Done')} />${b.l.map(one)}${b.l.length > 1 && html`<${MoreRounds} w=${w} b=${b} n=${open.length} />`}</section>`; }) : w.entries.map(one);
};
/** Swaps one exercise for another mid-workout. Sets already done stay with the one they were done on. */
function swapEntry(w, e, id, live) {
  const y = ex(id), at = w.entries.indexOf(e), did = live ? e.sets.filter(s => s.done) : [], rest = live ? e.sets.filter(s => !s.done && !s.warm) : e.sets, f = newEntry(id, live && rest.length || undefined), joined = w.entries[at - 1]?.pair;
  if (live && y.category !== 'Cardio' && rest.length && rest.every(s => s.r && !s.d)) f.sets.forEach((s, i) => { s.r = rest[i].r; delete s.d; delete s.t; }); if (!live) f.sets.forEach(s => { s.done = true; });
  for (const k of ['pair', 'main', 'fin', 'rest']) if (e[k] != null) f[k] = e[k]; if (live) w.open = f.id;
  if (did.length && rest.length) { e.sets = did; if (joined) e.pair = true; w.entries.splice(at + 1, 0, f); if (!joined) { delete e.pair; delete f.main; } } else w.entries[at] = f; save(live);
}
function SwapSheet({ w, e, live }) {
  const x = ex(e.ex), slot = slotOf(x), p = S.plans.find(q => q.id === w.plan?.id), used = new Set(w.entries.map(q => q.ex)), like = slot ? options(slot, { exercises: S.exercises, index: index(), kit: p?.kit || KIT.map(k => k[0]), level: p?.level, now: today() }).filter(y => !used.has(y.id)).slice(0, 6) : [], pick = id => { swapEntry(w, e, id, live); toast(`Swapped for ${ex(id).name}`); };
  return html`<div class="pad"><h2>Swap ${x.name}</h2>${like.length > 0 && html`<p class="mut">These train the same muscles.</p><div class="swapg">${like.map(y => html`<button onClick=${() => closeSheet(() => pick(y.id))}><${Thumb} x=${y} s="84" /><span>${y.name}</span></button>`)}</div>`}<button class="btn mt" onClick=${() => closeSheet(() => pickExercise(([id]) => pick(id), { multi: false, title: 'Swap for' }))}><${Icon} n="search" s="20" />Choose any exercise</button></div>`;
}
const openSwap = (w, e, live) => openSheet(() => html`<${SwapSheet} w=${w} e=${e} live=${live} />`, { label: 'Swap exercise' });
/** An exercise that is not being done now: what it asks for, how far it has got, and a tap to open it. */
function Folded({ w, e, n, live, banded }) {
  const x = ex(e.ex), did = e.sets.filter(s => s.done).length, all = allDone(e), joined = w.entries[n - 1]?.pair, i = w.last === e.id && did ? e.sets.findLastIndex(s => s.done && !s.warm && s.r) : -1, s = e.sets[i];
  return html`<section id=${'ent-' + e.id} class=${'ent foldw' + (!banded && (e.pair || joined) ? ' run' : '') + (!banded && joined ? ' cont' : '') + (all ? ' alldone' : '')}><div class="ent-h"><button class="ent-n" aria-expanded="false" onClick=${() => { w.open = e.id; persistActive(); show(e.id); }}><${Thumb} x=${x} s="52" /><span class="grow"><h2>${x.name}</h2><span>${all ? doneText(e) : planText(e, x.category === 'Cardio')}</span></span>
      <span class="pips"><span class="vh">${`${did} of ${e.sets.length} sets done`}</span>${all ? html`<${Icon} n="check" s="22" />` : e.sets.length <= 6 ? e.sets.map(q => html`<i class=${q.done ? 'did' : ''}></i>`) : html`<b class="num">${did}/${e.sets.length}</b>`}</span></button>
      <button class="iconbtn" aria-label=${`Options for ${x.name}`} onClick=${() => openSheet(() => html`<${EntryMenu} w=${w} e=${e} n=${n} live=${live} />`, { label: x.name })}><${Icon} n="more" /></button></div>
    ${s && !timedSet(s, kindOf(x, index().get(e.ex))) && html`<div class="after">${S.profile.effort !== false && html`<${Left} key=${'left' + i} s=${s} name=${`${x.name}, set ${i + 1}`} live=${live} />`}<button class="link" onClick=${() => openSheet(() => html`<${SetPad} w=${w} e=${e} i=${i} second live />`, { label: 'Edit set', cls: 'padsheet' })}>Not ${many(s.r, 'rep')}? Change it</button></div>`}</section>`;
}
/** What was done, shortened when every set was the same. */
const doneText = e => { const l = e.sets.filter(s => !s.warm).map(setText); return new Set(l).size === 1 && l.length > 1 ? `${l.length} sets, ${l[0]}` : l.join(', '); };
function Entry({ w, e, n, live, banded }) {
  const x = ex(e.ex), past = (index().get(e.ex) || []).filter(s => s.wid !== w.id && s.date <= w.date), last = past.at(-1), kind = kindOf(x, past), cardio = e.sets.length ? e.sets.some(s => timedSet(s, kind)) : kind === 'cardio', chips = live && !w.duo && !e.rows && S.profile.sets !== 'rows';
  const open = (i, second) => openSheet(() => html`<${SetPad} w=${w} e=${e} i=${i} second=${second} live=${live} />`, { label: 'Edit set', cls: 'padsheet' });
  // Line each set up with the same kind of set last time, so adding warm-ups does not shift the list.
  const was = {}, before = e.sets.map(s => { const k = s.warm ? 'w' : 's', i = was[k] = (was[k] ?? -1) + 1; return last?.all.filter(q => !!q.warm === !!s.warm)[i]; }), joined = w.entries[n - 1]?.pair, live0 = live && !e.goal && !e.sets.some(s => s.done && !s.warm), tip = live0 ? nextUp(x, past, w.date) : null, used = tip && e.sets.filter(s => !s.warm).every(s => s.w === tip.w && s.r === tip.r);
  // The question belongs to the last set ticked, and goes when the next one is.
  const lastOn = live && !cardio ? e.sets.findLastIndex(s => s.done && !s.warm && s.r) : -1, ask = S.profile.effort !== false ? lastOn : -1, peek = () => openSheet(() => html`<${Peek} x=${x} />`, { label: x.name }), at = e.sets.findIndex(s => !s.done), best = last && (last.all.filter(s => !s.warm).sort((a, b) => (b.w || 0) - (a.w || 0) || (b.r || 0) - (a.r || 0))[0] || last.all[0]); let num = 0;
  const more = () => { const p = e.sets.at(-1) || { w: 0, r: kind === 'cardio' ? 0 : 10 }; const { left, ...q } = p; e.sets.push({ ...q, warm: false, done: !live }); save(live); };
  return html`<section id=${'ent-' + e.id} class=${'ent' + (chips ? ' chipped' : '') + (!banded && (e.pair || joined) ? ' run' : '') + (!banded && joined ? ' cont' : '') + (e.sets.length && e.sets.every(s => s.done) && live ? ' alldone' : '')}>
    <div class="ent-h"><button class="ent-n" onClick=${peek}><${Thumb} x=${x} s=${chips ? 72 : 52} /><span class="grow"><h2>${x.name}</h2><span>${last ? `Last trained ${ago(last.date)}` : 'First time'}${x.load === 'each' ? ', kg per hand' : ''}</span></span></button>
      <button class="iconbtn" aria-label=${`Options for ${x.name}`} onClick=${() => openSheet(() => html`<${EntryMenu} w=${w} e=${e} n=${n} live=${live} />`, { label: x.name })}><${Icon} n="more" /></button></div>
    ${e.pair && !joined && !banded && html`<p class="runlabel"><${Icon} n="swap" s="18" />Superset. One set of each in turn, then rest.</p>`}
    ${tip && !used && html`<div class="tip"><span class="grow"><b>Try ${tip.w ? `${kg(tip.w)} kg × ${tip.r}` : many(tip.r, 'rep')}</b><small>${tip.why}</small></span><button onClick=${() => { e.sets.forEach(s => { if (!s.warm) { s.w = tip.w; s.r = tip.r; } }); save(live); }}>Use it</button></div>`}
    ${e.goal && (e.why || !chips) && html`<p class="ent-goal"><b>${e.goal}</b> ${e.why}</p>`}${e.note && html`<p class="ent-note">${e.note}</p>`}
    ${chips ? html`<div class="ent-a"><span class="lastp">${at >= 0 && html`<strong>${e.sets[at].warm ? 'Warm-up set' : `Set ${e.sets.slice(0, at + 1).filter(s => !s.warm).length} of ${e.sets.filter(s => !s.warm).length}`}</strong>`}${(q => q && setText(q) ? html`Last time <b>${setText(q)}</b>` : 'No earlier sets')(before[at] || best)}</span><button class="iconbtn" aria-label=${`How to do ${x.name}`} onClick=${peek}><${Icon} n="info" s="22" /></button><button class="iconbtn" aria-label=${`Swap ${x.name}`} onClick=${() => openSwap(w, e, live)}><${Icon} n="swap" s="22" /></button></div><${ChipSets} e=${e} at=${at} x=${x} kind=${kind} open=${open} more=${more} />${lastOn >= 0 && html`<div class="after">${ask >= 0 && html`<${Left} key=${'left' + ask} s=${e.sets[ask]} name=${`Set ${ask + 1}`} live=${live} />`}<button class="link" onClick=${() => open(lastOn, true)}>Not ${many(e.sets[lastOn].r, 'rep')}? Change it</button></div>`}`
    : html`<div class="tbl" role="group" aria-label=${`${x.name} sets`}><div class="tr th"><span>Set</span><span>Last time</span><span>${cardio ? 'km' : 'kg'}</span><span>${cardio ? 'Time' : 'Reps'}</span><span><span class="vh">${live ? 'Done' : 'Remove'}</span></span></div>
      ${e.sets.map((s, i) => html`<div class=${'tr' + (s.done && live ? ' done' : '')} key=${i}><span class="no">${s.warm ? 'W' : ++num}</span><span class="prev">${before[i] ? setText(before[i]) : ''}</span>
        <button class="val" aria-label=${`Set ${i + 1} ${cardio ? 'distance' : 'weight'}`} onClick=${() => open(i)}>${cardio ? kg(s.d || 0) : s.w ? kg(s.w) : x.equip === 'bodyweight' ? 'BW' : x.equip === 'band' ? 'Band' : '0'}</button><button class="val" aria-label=${`Set ${i + 1} ${cardio ? 'time' : 'reps'}`} onClick=${() => open(i, true)}>${cardio ? clock(s.t || 0) : s.r}</button>
        ${live ? html`<button class="tick-b" aria-pressed=${!!s.done} aria-label=${`Set ${i + 1} done`} onClick=${() => tick(e, i, live)}><${Icon} n="check" s="24" /></button>`
        : html`<button class="tick-b rm" aria-label=${`Remove set ${i + 1}`} onClick=${() => { e.sets.splice(i, 1); emit(); }}><${Icon} n="x" s="20" /></button>`}</div>${i === ask && html`<${Left} key=${'left' + i} s=${s} name=${`Set ${num}`} live=${live} />`}`)}</div>`}
    ${!chips && html`<div class="ent-f"><button class="addset" onClick=${more}><${Icon} n="plus" s="18" />Add set</button><button class="addset ed" onClick=${() => openSetPlan(e, kind, live)}><${Icon} n="edit" s="18" />Sets, reps and weight</button>${live && !w.duo && S.profile.sets !== 'rows' && html`<button class="addset ed" onClick=${() => { delete e.rows; save(live); }}><${Icon} n="check" s="18" />Back to buttons</button>`}</div>`}${live && w.duo && e.mate && html`<${MateSets} w=${w} e=${e} cardio=${cardio} x=${x} />`}</section>`;
}
/** One number with a step either side. The number itself opens the pad. */
const Bump = ({ v, u, d, name, off, on, open, say }) => html`<div class="wbump"><button aria-label=${`${d} less, ${name}`} disabled=${off} onClick=${() => on(-1)}>−</button><button class="wbump-v" aria-label=${`${say}. Change it`} onClick=${open}><b>${v}</b><small>${u}</small></button><button aria-label=${`${d} more, ${name}`} onClick=${() => on(1)}>+</button></div>`;
/** The set to do now, with its weight and reps to adjust and one button to log it, then every set as a button of its own. */
function ChipSets({ e, at, x, kind, open, more }) {
  const cur = e.sets[at], step = STEP[x.equip] || 2.5, name = x.name, T = !!cur && timedSet(cur, kind), heavy = kind === 'weight' || e.sets.some(s => s.w > 0), held = T && !cur.d && cur.t > 0 && cur.t <= 900, going = !!cur && S.rest?.hold?.id === e.id && S.rest.hold.i === at;
  // A new weight carries on to the sets after it. Reps and seconds only change the one being done.
  const bump = d => { (cur.warm ? [cur] : e.sets.filter(s => !s.done && !s.warm)).forEach(s => { s.w = Math.max(0, Math.round(((s.w || 0) + d * step) * 100) / 100); }); persistActive(); }, reps = d => { cur.r = Math.max(1, (cur.r || 0) + d); persistActive(); }, secs = d => { cur.t = Math.max(5, cur.t + d * 5); persistActive(); };
  const press = i => { const s = e.sets[i], h = S.rest?.hold; if (h?.id === e.id && h.i === i) { const t = Math.max(1, Math.round(S.rest.total - (S.rest.end - Date.now()) / 1000)); setRest(null); return holdDone(h, t); } if (s.done || !timedSet(s, kind)) return tick(e, i, true); if (!s.t && !s.d) return open(i); if (s.d || s.t > 900) return tick(e, i, true); if (S.active.held) holdWorkout(); armSound(); setRest({ end: Date.now() + s.t * 1000, total: s.t, hold: { id: e.id, i, name } }); };
  const no = cur && (cur.warm ? 'warm-up' : `set ${e.sets.slice(0, at + 1).filter(s => !s.warm).length}`);
  return html`${cur && html`<div class="nowb"><div class="pairb">${heavy && html`<${Bump} v=${cur.w ? kg(cur.w) : x.equip === 'bodyweight' ? 'Body' : '0'} u=${cur.w || x.equip !== 'bodyweight' ? x.load === 'each' ? 'kg per hand' : 'kg' : 'weight'} d=${`${kg(step)} kg`} name=${name} off=${!cur.w} on=${bump} open=${() => open(at)} say=${`This set, ${kg(cur.w || 0)} kg`} />`}
        ${!T ? html`<${Bump} v=${cur.r} u=${cur.r === 1 ? 'rep' : 'reps'} d="1 rep" name=${name} off=${cur.r < 2} on=${reps} open=${() => open(at, true)} say=${`This set, ${many(cur.r, 'rep')}`} />` : held && html`<${Bump} v=${clock(cur.t)} u=${cur.t < 60 ? 'seconds' : 'minutes'} d="5 seconds" name=${name} off=${going || cur.t <= 5} on=${secs} open=${() => open(at, true)} say=${`This set, ${clock(cur.t)}`} />`}</div>
      <button class="btn primary xl logset" onClick=${() => press(at)}>${going ? 'Stop and log it' : held ? html`<${Icon} n="play" s="20" />Start ${clock(cur.t)}` : T && !cur.d && !cur.t ? 'Enter distance or time' : html`<${Icon} n="check" s="22" />Log ${no}`}</button></div>`}
    <div class="schips" role="group" aria-label=${`${name} sets`}>${e.sets.map((s, i) => { const T = timedSet(s, kind), hold = T && !s.d && s.t > 0 && s.t <= 900, on = S.rest?.hold?.id === e.id && S.rest.hold.i === i, [v, u] = T ? s.d ? far(s.d) : s.t ? span(s.t) : ['Add', 'time'] : [s.r, s.r === 1 ? 'rep' : 'reps']; return html`<button key=${i} class=${'schip' + (s.warm ? ' warm' : '') + (i === at ? ' now' : '') + (on ? ' on' : '')} aria-pressed=${!!s.done} aria-label=${`Set ${i + 1}, ${v} ${u}${s.w ? ` at ${kg(s.w)} kg` : ''}${s.done ? ', done' : hold ? on ? ', stop' : ', start the timer' : ''}`} onClick=${() => press(i)}><b>${v}</b><small>${u}</small>${s.w > 0 ? html`<em>${kg(s.w)} kg</em>` : s.warm ? html`<em>warm-up</em>` : ''}${s.done ? html`<${Icon} n="check" s="16" />` : hold ? html`<${Icon} n=${on ? 'pause' : 'play'} s="16" />` : ''}</button>`; })}</div>
    <div class="setb"><button aria-label=${`Add a set of ${name}`} onClick=${more}><${Icon} n="plus" s="20" />Add set</button><button aria-label=${`Change sets, reps and weight of ${name}`} onClick=${() => openSetPlan(e, kind, true)}><${Icon} n="edit" s="18" />Sets, reps and weight</button></div>`;
}
/** The other person's sets, under this phone's owner's. */
function MateSets({ w, e, cardio, x }) {
  const h = half(e), open = (i, second) => openSheet(() => html`<${SetPad} w=${w} e=${h} i=${i} second=${second} live />`, { label: 'Edit set', cls: 'padsheet' }), name = mateName(), out = !e.mate.sets.length;
  return html`<div class="mateb"><div class="mateh"><b class="grow">${name}</b><button class="link" onClick=${() => { e.mate.sets = out ? [{ w: 0, r: e.sets[0]?.r || 10, done: false }] : []; save(true); }}>${out ? 'Put back in' : 'Sits this out'}</button></div>${!out && html`<div class="tbl" role="group" aria-label=${`${name}, ${x.name} sets`}>${e.mate.sets.map((s, i) => html`<div class=${'tr' + (s.done ? ' done' : '')} key=${i}><span class="no">${i + 1}</span><span class="prev"></span><button class="val" aria-label=${`${name}, set ${i + 1} ${cardio ? 'distance' : 'weight'}`} onClick=${() => open(i)}>${cardio ? kg(s.d || 0) : s.w ? kg(s.w) : x.equip === 'bodyweight' ? 'BW' : x.equip === 'band' ? 'Band' : '0'}</button><button class="val" aria-label=${`${name}, set ${i + 1} ${cardio ? 'time' : 'reps'}`} onClick=${() => open(i, true)}>${cardio ? clock(s.t || 0) : s.r}</button><button class="tick-b" aria-pressed=${!!s.done} aria-label=${`${name}, set ${i + 1} done`} onClick=${() => tick(h, i, true)}><${Icon} n="check" s="24" /></button></div>`)}</div><button class="addset" onClick=${() => { const p = e.mate.sets.at(-1); e.mate.sets.push({ ...p, done: false }); save(true); }}><${Icon} n="plus" s="18" />Add set for ${name}</button>`}</div>`;
}
/** How many more reps there were in a set. The next weight is worked out from it. */
export function Left({ s, name, live }) {
  return html`<div class="left" role="group" aria-label=${`${name}, how many more reps you could have done`}><span>${s.left == null ? 'How many more could you have done?' : s.left === 0 ? 'Nothing left' : `You had ${leftText(s)}`}</span><div>${[0, 1, 2, 3, 4].map(n => html`<button aria-pressed=${s.left === n} aria-label=${n === 4 ? '4 or more' : String(n)} onClick=${() => { if (s.left === n) delete s.left; else s.left = n; save(live); }}>${n === 4 ? '4+' : n}</button>`)}</div></div>`;
}
function EntryMenu({ w, e, n, live }) {
  const x = ex(e.ex), [note, setNote] = useState(e.note || ''), move = d => closeSheet(() => { if (moveTo(w, n, n + d)) save(live); });
  const heavy = e.sets.find(s => !s.warm), warm = live && heavy && !e.sets.some(s => s.warm) && !e.sets.some(s => s.done) ? warmups(x, heavy.w, heavy.r) : [];
  return html`<div class="pad"><h2>${x.name}</h2><label class="field"><span>Note for this workout</span><textarea rows="2" onInput=${v => { setNote(v.target.value); e.note = v.target.value; save(live); }}>${note}</textarea></label>
    ${live && html`<div class="field"><span>Rest after each set</span><${RestPick} value=${x.rest} onChange=${v => saveExercise({ ...x, rest: v })} /></div>`}
    <div class="menu">${warm.length > 0 && html`<button onClick=${() => closeSheet(() => { e.sets.unshift(...warm); save(live); toast(`${warm.length === 1 ? '1 warm-up set' : `${warm.length} warm-up sets`} added`); })}><${Icon} n="up" /><span>Add warm-up sets<small>${warm.map(s => kg(s.w)).join(', ')} kg</small></span></button>`}
    ${live && n < w.entries.length - 1 && html`<button onClick=${() => closeSheet(() => { if (e.pair) delete e.pair; else e.pair = true; save(live); })}><${Icon} n="swap" />${e.pair ? 'End the superset here' : `Superset with ${ex(w.entries[n + 1].ex).name}`}</button>`}
    ${n > 0 && html`<button onClick=${() => move(-1)}><${Icon} n="up" />Move up</button>`}${n < w.entries.length - 1 && html`<button onClick=${() => move(1)}><${Icon} n="down" />Move down</button>`}
    <button onClick=${() => closeSheet(() => openSwap(w, e, live))}><${Icon} n="swap" />Swap for another exercise</button>
    <button class="dang" onClick=${() => closeSheet(() => { const back = takeOut(w, e); save(live); toast(`${x.name} removed`, { action: 'Undo', run: () => { back(); save(live); } }); })}><${Icon} n="trash" />Remove from workout</button></div></div>`;
}
export const RestPick = ({ value, onChange, noDefault }) => html`<div class="chips flush" role="group" aria-label="Rest time">${[...(noDefault ? [] : [[null, 'Default']]), [0, 'Off'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [150, '2:30'], [180, '3:00'], [300, '5:00']].map(([v, t]) => html`<button aria-pressed=${v === (value ?? null)} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
function Peek({ x }) {
  const ss = index().get(x.id) || [], r = records(ss), k = kindOf(x, ss);
  return html`<div class="pad"><h2>${x.name}</h2><${Demo} x=${x} compact /><${Cues} x=${x} /><div class="peekfig"><${BodyPair} levels=${exerciseLevels(x)} /><dl><dt>Works</dt><dd>${muscleWords(x.muscles.p) || 'Not set'}</dd>${x.muscles.s.length ? html`<dt>Helps</dt><dd>${muscleWords(x.muscles.s)}</dd>` : ''}${k === 'weight' && r.weight ? html`<dt>Heaviest</dt><dd>${setText(r.weight.set)}, ${fFull(r.weight.date)}</dd>` : ''}${k === 'weight' && r.e1rm ? html`<dt>Best estimated max</dt><dd>${kg1(r.e1rm.v)} kg</dd>` : ''}</dl></div>
    ${ss.length ? html`<h3>Recent sessions</h3>${ss.slice(-4).reverse().map(s => html`<div class="mini"><span>${fFull(s.date)}</span><span class="num">${s.all.map(setText).join(',  ')}</span></div>`)}` : html`<p class="mut">No sessions yet.</p>`}
    <button class="btn" onClick=${() => go('exercise/' + encodeURIComponent(x.id))}>Open full history</button></div>`;
}
/** Big-button entry for one set. Digits replace the value on first press, then append. */
export function SetPad({ w, e, i, live, second }) {
  const x = ex(e.ex), s = e.sets[i], kind = kindOf(x, index().get(e.ex)), cardio = !!s && timedSet(s, kind), loaded = cardio && kind === 'weight', [f, setF] = useState(cardio ? (second ? 't' : 'd') : second ? 'r' : 'w'), [fresh, setFresh] = useState(true);
  const [v, setV] = useState({ w: kg(s?.w || 0), r: String(s?.r || 0), d: kg(s?.d || 0), t: String(Math.floor((s?.t || 0) / 60) * 100 + (s?.t || 0) % 60) }), [warm, setWarm] = useState(!!s?.warm);
  if (!s) return null;
  const step = f === 'w' ? STEP[x.equip] : f === 'd' ? .1 : f === 't' ? 0 : 1, num = k => k === 't' ? Math.floor((+v.t || 0) / 100) * 60 + (+v.t || 0) % 100 : parseFloat(v[k]) || 0;
  const key = c => { setV(o => { let q = fresh && c !== '⌫' ? '' : o[f]; if (c === '⌫') q = q.slice(0, -1); else if (c === '.') { if ('rt'.includes(f)) return o; q = q.includes('.') ? q : (q || '0') + '.'; } else q = (q === '0' ? '' : q) + c; const lim = { w: 6, r: 3, d: 5, t: 5 }[f]; if (q.length > lim) return o; if (/\.\d{3}/.test(q)) return o; return { ...o, [f]: q || '0' }; }); setFresh(false); };
  const bump = d => { setV(o => ({ ...o, [f]: kg(Math.max(0, (parseFloat(o[f]) || 0) + d * step)) })); setFresh(true); };
  const commit = log => { const n = cardio ? { ...(loaded && { w: num('w') }), d: num('d'), t: num('t') } : { w: num('w'), r: Math.round(num('r')) }; if (log && !(cardio ? n.d || n.t : n.r)) return toast(cardio ? 'Enter a distance or a time first.' : 'Enter the reps first.');
    closeSheet(() => { Object.assign(s, n, { warm }); if (e.of && !cardio) { e.of.mate.known = true; e.sets.slice(i + 1).forEach(q => { if (!q.done) q.w = n.w; }); } if (log && !s.done) tick(e, i, live); else save(live); }); };
  const field = (k, label, show) => html`<button class=${'pf' + (f === k ? ' on' : '')} aria-pressed=${f === k} onClick=${() => { setF(k); setFresh(true); }}><b>${show}</b><span>${label}</span></button>`;
  const bar = !cardio && barOf(x), pl = bar ? platesFor(num('w'), bar, S.profile.plates) : null;
  return html`<div class="padwrap"><div class="pf-row">${cardio ? [loaded && field('w', 'kg', v.w), field('d', 'km', v.d), field('t', 'min:sec', clock(num('t')))] : [field('w', x.load === 'each' ? 'kg per hand' : 'kg', v.w), html`<i>×</i>`, field('r', 'reps', v.r)]}</div>
    ${pl && html`<div class="platebox">${pl.under ? html`<p class="note">Lighter than the ${kg(bar)} kg bar.</p>` : html`<${PlateDiagram} plates=${pl.plates} bar=${bar} /><p>${pl.plates.length ? `${pl.plates.map(kg).join(' + ')} each side` : 'Empty bar'}, ${kg(bar)} kg bar${pl.left > .001 ? html`<br /><span class="err">${kg(pl.left * 2)} kg short with your plates</span>` : ''}</p>`}</div>`}
    <div class="keys">${step > 0 ? html`<button class="stp" onClick=${() => bump(-1)}>−${kg(step)}</button>` : html`<span></span>`}<button class=${'stp' + (warm ? ' on' : '')} aria-pressed=${warm} onClick=${() => setWarm(!warm)}>Warm-up</button>${step > 0 ? html`<button class="stp" onClick=${() => bump(1)}>+${kg(step)}</button>` : html`<span></span>`}
      ${'1 2 3 4 5 6 7 8 9 . 0 ⌫'.split(' ').map(c => html`<button onClick=${() => key(c)} aria-label=${c === '⌫' ? 'Delete digit' : c === '.' ? 'Decimal point' : c}>${c}</button>`)}</div>
    <div class="pad-act"><button class="iconbtn" aria-label="Remove set" onClick=${() => closeSheet(() => { e.sets.splice(i, 1); save(live); })}><${Icon} n="trash" /></button>${live && !s.done ? html`<button class="btn" onClick=${() => commit(false)}>Save</button><button class="btn primary grow" onClick=${() => commit(true)}>Log set</button>` : html`<button class="btn primary grow" onClick=${() => commit(false)}>Save set</button>`}</div></div>`;
}
