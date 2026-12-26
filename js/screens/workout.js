import { html, useState, useEffect, useStore, Icon, Mark, openSheet, closeSheet, go, goBack, toast, confirmSheet, Toggle, Seg } from '../ui/kit.js';
import { S, ex, index, persistActive, newEntry, finishWorkout, discardActive, saveWorkout, clean, emit, saveExercise, uid } from '../lib/store.js';
import { achievements, kindOf, setText, leftText, many, kg, kg1, records, platesFor, e1rm } from '../lib/stats.js';
import { nextUp, warmups, chain, turn } from '../lib/coach.js';
import { STEP, BAR } from '../lib/muscles.js';
import { fFull, ago, today, daysBetween, clock } from '../lib/dates.js';
import { PlateDiagram, LineChart } from '../ui/charts.js';
import { BodyPair, exerciseLevels } from '../ui/bodymap.js';
import { Demo, Cues, Thumb } from '../ui/demo.js';
import { pickExercise } from './picker.js';
import { awardText, muscleWords } from './common.js';
import { startRest, RestBar, Elapsed, armSound } from './timer.js';
import { BeatChip } from './beat.js';
import { ensure } from '../lib/duo.js';
import { DuoCard, afterSet, askDuo, stopDuo, keepTheirs, mateName } from './duo.js';

const barOf = x => x.bar ?? BAR[x.equip];
const save = live => live ? persistActive() : emit();
/** The other person's half of an exercise, in the shape the set list and number pad work with. */
const half = e => ({ id: 'm' + e.id, ex: e.ex, sets: e.mate.sets, of: e });
function tick(e, i, live) {
  const s = e.sets[i]; s.done = !s.done; delete s.left;
  if (s.done && live && S.active.duo) { armSound(); navigator.vibrate?.(12); if (e.of) e.of.mate.known = true; if (!s.warm) afterSet(S.active, e.of ? 'mate' : 'me'); }
  if (e.of) return save(live);
  if (s.done && live) {
    armSound(); navigator.vibrate?.(12);
    const x = ex(e.ex), won = achievements(index().get(e.ex) || [], e.sets.filter((q, j) => j !== i && q.done), s, S.active.date);
    if (won.length) toast(won.map(awardText).join('. '), { big: true });
    const run = chain(S.active.entries, S.active.entries.indexOf(e));
    if (S.active.duo) { /* turns are worked out above */ } else if (!s.warm && run.length > 1) { const n = turn(run, e); if (n.rest) startRest(Math.max(...run.map(q => ex(q.ex).rest ?? S.profile.rest))); if (n.to && n.to !== e) { if (!n.rest) toast(`Now ${ex(n.to.ex).name}`); setTimeout(() => document.getElementById('ent-' + n.to.id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }), 60); } }
    else if (!s.warm) startRest(x.rest ?? S.profile.rest);
  }
  save(live);
}
export function Workout() {
  useStore(); const w = S.active;
  if (!w) return html`<div class="empty"><h2>No workout open</h2><p>Start one from Train.</p><button class="btn primary" onClick=${() => go('train')}>Go to Train</button></div>`;
  if (w.duo) ensure(w, S.profile.mate); const sets = w.entries.flatMap(e => [...e.sets, ...(w.duo ? e.mate.sets : [])]), done = sets.filter(s => s.done).length;
  const finish = () => {
    if (!done) return confirmSheet({ title: 'Nothing ticked yet', body: 'A workout needs at least one ticked set to be saved. Discard this one?', yes: 'Discard workout', run: () => { discardActive(); go('today'); } });
    const end = () => { const t = keepTheirs(w), f = finishWorkout(); location.replace(f ? '#/done/' + f.id : '#/together'); if (!f && t) toast(`${t && S.profile.mate.name}’s sets are saved. You ticked none of your own.`, { ms: 6000 }); };
    if (done < sets.length) confirmSheet({ title: 'Finish workout?', body: `${sets.length - done} of ${sets.length} sets are not ticked. They will be left out.`, yes: 'Finish workout', danger: false, run: end }); else end();
  };
  return html`<main class="wk"><header class="wk-head"><button class="iconbtn" aria-label="Leave open and go back" onClick=${() => go('train')}><${Icon} n="down" /></button>
      <button class="wk-title" onClick=${() => openSheet(() => html`<${Details} w=${w} live />`, { label: 'Workout details' })}><b>${w.name || 'Workout'}</b><span><${Elapsed} from=${w.start} />${sets.length ? `, ${done} of ${many(sets.length, 'set')}` : ''}</span></button><${BeatChip} /><button class="btn sm primary" onClick=${finish}>Finish</button></header>
    ${w.duo && w.entries.length > 0 && html`<${DuoCard} w=${w} onDone=${n => tick(n.who === 'mate' ? half(n.e) : n.e, n.i, true)} onEdit=${n => openSheet(() => html`<${SetPad} w=${w} e=${n.who === 'mate' ? half(n.e) : n.e} i=${n.i} live />`, { label: 'Edit set', cls: 'padsheet' })} />`}
    <${Entries} w=${w} live />${!w.entries.length && html`<${Usual} w=${w} />`}
    <div class="pad stack"><button class="btn" onClick=${() => pickExercise(ids => { w.entries.push(...ids.map(id => newEntry(id))); persistActive(); })}><${Icon} n="plus" />Add exercises</button>
      <button class="btn" onClick=${() => w.duo ? stopDuo() : askDuo(true)}><${Icon} n="user" s="20" />${w.duo ? `Carry on without ${w.duo.name}` : 'Train with someone'}</button>
      <button class="btn ghost" onClick=${() => confirmSheet({ title: 'Discard workout?', body: done ? `The ${many(done, 'set')} you ticked will not be saved.` : 'Nothing has been ticked yet.', yes: 'Discard workout', run: () => { discardActive(); go('today'); } })}>Discard workout</button></div>
    <${RestBar} /></main>`;
}
/** The exercises someone does most lately, to start an empty workout in one tap. */
function Usual({ w }) {
  const l = [...index()].map(([id, ss]) => [id, ss.filter(s => daysBetween(s.date, today()) <= 120).length]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6); if (!l.length) return null;
  return html`<h2 class="month">You often do</h2>${l.map(([id]) => html`<button class="pick" onClick=${() => { w.entries.push(newEntry(id)); persistActive(); }}><${Thumb} x=${ex(id)} /><span class="grow"><span>${ex(id).name}</span><small>Last done ${ago(index().get(id).at(-1).date)}</small></span><${Icon} n="plus" /></button>`)}`;
}
export function EditWorkout() {
  useStore(); const w = S.draft; useEffect(() => { if (!S.draft) location.replace('#/history'); }, []); if (!w) return null;
  const done = () => { const c = clean(w); if (!c.entries.length) return toast('Add at least one set before saving.'); c.src = 'ledger'; const was = S.workouts.some(x => x.id === c.id); S.draft = null; saveWorkout(c); if (was) goBack('history'); else location.replace('#/workout/' + c.id); toast('Workout saved'); };
  return html`<main class="wk"><header class="wk-head"><button class="iconbtn" aria-label="Cancel" onClick=${() => { S.draft = null; goBack('history'); }}><${Icon} n="x" /></button>
      <button class="wk-title" onClick=${() => openSheet(() => html`<${Details} w=${w} />`, { label: 'Workout details' })}><b>${fFull(w.date)}</b><span>Change date, name or note</span></button><button class="btn sm primary" onClick=${done}>Save</button></header>
    <${Entries} w=${w} /><div class="pad"><button class="btn" onClick=${() => pickExercise(ids => { w.entries.push(...ids.map(id => { const e = newEntry(id); e.sets.forEach(s => s.done = true); return e; })); emit(); })}><${Icon} n="plus" />Add exercises</button></div></main>`;
}
const Details = ({ w, live }) => html`<div class="pad"><h2>Workout details</h2>
  <label class="field"><span>Name</span><input value=${w.name || ''} placeholder="Named after its muscles if left blank" maxlength="60" onInput=${e => { w.name = e.target.value; save(live); }} /></label>
  <label class="field"><span>Date</span><input type="date" value=${w.date} max=${today()} onChange=${e => { if (e.target.value && e.target.value <= today()) { w.date = e.target.value; save(live); } }} /></label>
  <label class="field"><span>Note</span><textarea rows="3" onInput=${e => { w.note = e.target.value; save(live); }}>${w.note || ''}</textarea></label><button class="btn primary" onClick=${() => closeSheet()}>Done</button></div>`;

const Entries = ({ w, live }) => w.entries.length ? w.entries.map((e, n) => html`<${Entry} key=${e.id} w=${w} e=${e} n=${n} live=${live} />`)
  : html`<div class="empty"><h2>No exercises yet</h2><p>Add your first one. Your last session's sets will be filled in, ready to tick.</p></div>`;
function Entry({ w, e, n, live }) {
  const x = ex(e.ex), past = (index().get(e.ex) || []).filter(s => s.wid !== w.id && s.date <= w.date), last = past.at(-1), cardio = kindOf(x, past) === 'cardio';
  const open = (i, second) => openSheet(() => html`<${SetPad} w=${w} e=${e} i=${i} second=${second} live=${live} />`, { label: 'Edit set', cls: 'padsheet' });
  // Line each set up with the same kind of set last time, so adding warm-ups does not shift the list.
  const was = {}, before = e.sets.map(s => { const k = s.warm ? 'w' : 's', i = was[k] = (was[k] ?? -1) + 1; return last?.all.filter(q => !!q.warm === !!s.warm)[i]; }), joined = w.entries[n - 1]?.pair, live0 = live && !e.goal && !e.sets.some(s => s.done && !s.warm), tip = live0 ? nextUp(x, past, w.date) : null, used = tip && e.sets.filter(s => !s.warm).every(s => s.w === tip.w && s.r === tip.r);
  // The question belongs to the last set ticked, and goes when the next one is.
  const ask = live && !cardio && S.profile.effort !== false ? e.sets.findLastIndex(s => s.done && !s.warm && s.r) : -1; let num = 0;
  return html`<section id=${'ent-' + e.id} class=${'ent' + (e.pair || joined ? ' run' : '') + (joined ? ' cont' : '') + (e.sets.length && e.sets.every(s => s.done) && live ? ' alldone' : '')}>
    <div class="ent-h"><button class="ent-n" onClick=${() => openSheet(() => html`<${Peek} x=${x} />`, { label: x.name })}><${Thumb} x=${x} s="52" /><span class="grow"><h2>${x.name}</h2><span>${last ? `Last trained ${ago(last.date)}` : 'First time'}${x.load === 'each' ? ', kg per hand' : ''}</span></span></button>
      <button class="iconbtn" aria-label=${`Options for ${x.name}`} onClick=${() => openSheet(() => html`<${EntryMenu} w=${w} e=${e} n=${n} live=${live} />`, { label: x.name })}><${Icon} n="more" /></button></div>
    ${e.pair && !joined && html`<p class="runlabel"><${Icon} n="swap" s="18" />Superset. One set of each in turn, then rest.</p>`}
    ${tip && !used && html`<div class="tip"><span class="grow"><b>Try ${tip.w ? `${kg(tip.w)} kg × ${tip.r}` : many(tip.r, 'rep')}</b><small>${tip.why}</small></span><button onClick=${() => { e.sets.forEach(s => { if (!s.warm) { s.w = tip.w; s.r = tip.r; } }); save(live); }}>Use it</button></div>`}
    ${e.goal && html`<p class="ent-goal"><b>${e.goal}</b> ${e.why}</p>`}${e.note && html`<p class="ent-note">${e.note}</p>`}
    <div class="tbl" role="group" aria-label=${`${x.name} sets`}><div class="tr th"><span>Set</span><span>Last time</span><span>${cardio ? 'km' : 'kg'}</span><span>${cardio ? 'Time' : 'Reps'}</span><span><span class="vh">${live ? 'Done' : 'Remove'}</span></span></div>
      ${e.sets.map((s, i) => html`<div class=${'tr' + (s.done && live ? ' done' : '')} key=${i}><span class="no">${s.warm ? 'W' : ++num}</span><span class="prev">${before[i] ? setText(before[i]) : ''}</span>
        <button class="val" aria-label=${`Set ${i + 1} ${cardio ? 'distance' : 'weight'}`} onClick=${() => open(i)}>${cardio ? kg(s.d || 0) : s.w ? kg(s.w) : x.equip === 'bodyweight' ? 'BW' : x.equip === 'band' ? 'Band' : '0'}</button><button class="val" aria-label=${`Set ${i + 1} ${cardio ? 'time' : 'reps'}`} onClick=${() => open(i, true)}>${cardio ? clock(s.t || 0) : s.r}</button>
        ${live ? html`<button class="tick-b" aria-pressed=${!!s.done} aria-label=${`Set ${i + 1} done`} onClick=${() => tick(e, i, live)}><${Icon} n="check" s="24" /></button>`
        : html`<button class="tick-b rm" aria-label=${`Remove set ${i + 1}`} onClick=${() => { e.sets.splice(i, 1); emit(); }}><${Icon} n="x" s="20" /></button>`}</div>${i === ask && html`<${Left} key=${'left' + i} s=${s} name=${`Set ${num}`} live=${live} />`}`)}</div>
    <button class="addset" onClick=${() => { const p = e.sets.at(-1) || { w: 0, r: 10 }; const { left, ...q } = p; e.sets.push({ ...q, warm: false, done: !live }); save(live); }}><${Icon} n="plus" s="18" />Add set</button>${live && w.duo && e.mate && html`<${MateSets} w=${w} e=${e} cardio=${cardio} x=${x} />`}</section>`;
}
/** The other person's sets, under this phone's owner's. */
function MateSets({ w, e, cardio, x }) {
  const h = half(e), open = (i, second) => openSheet(() => html`<${SetPad} w=${w} e=${h} i=${i} second=${second} live />`, { label: 'Edit set', cls: 'padsheet' }), name = mateName(), out = !e.mate.sets.length;
  return html`<div class="mateb"><div class="mateh"><b class="grow">${name}</b><button class="link" onClick=${() => { e.mate.sets = out ? [{ w: 0, r: e.sets[0]?.r || 10, done: false }] : []; save(true); }}>${out ? 'Put back in' : 'Sits this out'}</button></div>${!out && html`<div class="tbl" role="group" aria-label=${`${name}, ${x.name} sets`}>${e.mate.sets.map((s, i) => html`<div class=${'tr' + (s.done ? ' done' : '')} key=${i}><span class="no">${i + 1}</span><span class="prev"></span><button class="val" aria-label=${`${name}, set ${i + 1} ${cardio ? 'distance' : 'weight'}`} onClick=${() => open(i)}>${cardio ? kg(s.d || 0) : s.w ? kg(s.w) : x.equip === 'bodyweight' ? 'BW' : x.equip === 'band' ? 'Band' : '0'}</button><button class="val" aria-label=${`${name}, set ${i + 1} ${cardio ? 'time' : 'reps'}`} onClick=${() => open(i, true)}>${cardio ? clock(s.t || 0) : s.r}</button><button class="tick-b" aria-pressed=${!!s.done} aria-label=${`${name}, set ${i + 1} done`} onClick=${() => tick(h, i, true)}><${Icon} n="check" s="24" /></button></div>`)}</div><button class="addset" onClick=${() => { const p = e.mate.sets.at(-1); e.mate.sets.push({ ...p, done: false }); save(true); }}><${Icon} n="plus" s="18" />Add set for ${name}</button>`}</div>`;
}
/** How many more reps there were in a set. The next weight is worked out from it. */
function Left({ s, name, live }) {
  return html`<div class="left" role="group" aria-label=${`${name}, how many more reps you could have done`}><span>${s.left == null ? 'How many more could you have done?' : s.left === 0 ? 'Nothing left' : `You had ${leftText(s)}`}</span><div>${[0, 1, 2, 3, 4].map(n => html`<button aria-pressed=${s.left === n} aria-label=${n === 4 ? '4 or more' : String(n)} onClick=${() => { if (s.left === n) delete s.left; else s.left = n; save(live); }}>${n === 4 ? '4+' : n}</button>`)}</div></div>`;
}
function EntryMenu({ w, e, n, live }) {
  const x = ex(e.ex), [note, setNote] = useState(e.note || ''), move = d => closeSheet(() => { w.entries.splice(n, 1); w.entries.splice(n + d, 0, e); w.entries.forEach(q => delete q.pair); save(live); });
  const heavy = e.sets.find(s => !s.warm), warm = live && heavy && !e.sets.some(s => s.warm) && !e.sets.some(s => s.done) ? warmups(x, heavy.w, heavy.r) : [];
  return html`<div class="pad"><h2>${x.name}</h2><label class="field"><span>Note for this workout</span><textarea rows="2" onInput=${v => { setNote(v.target.value); e.note = v.target.value; save(live); }}>${note}</textarea></label>
    ${live && html`<div class="field"><span>Rest after each set</span><${RestPick} value=${x.rest} onChange=${v => saveExercise({ ...x, rest: v })} /></div>`}
    <div class="menu">${warm.length > 0 && html`<button onClick=${() => closeSheet(() => { e.sets.unshift(...warm); save(live); toast(`${warm.length === 1 ? '1 warm-up set' : `${warm.length} warm-up sets`} added`); })}><${Icon} n="up" /><span>Add warm-up sets<small>${warm.map(s => kg(s.w)).join(', ')} kg</small></span></button>`}
    ${live && n < w.entries.length - 1 && html`<button onClick=${() => closeSheet(() => { if (e.pair) delete e.pair; else e.pair = true; save(live); })}><${Icon} n="swap" />${e.pair ? 'End the superset here' : `Superset with ${ex(w.entries[n + 1].ex).name}`}</button>`}
    ${n > 0 && html`<button onClick=${() => move(-1)}><${Icon} n="up" />Move up</button>`}${n < w.entries.length - 1 && html`<button onClick=${() => move(1)}><${Icon} n="down" />Move down</button>`}
    <button onClick=${() => closeSheet(() => pickExercise(([id]) => { const f = newEntry(id); if (!live) f.sets.forEach(s => s.done = true); w.entries[w.entries.indexOf(e)] = f; save(live); }, { multi: false, title: 'Swap for' }))}><${Icon} n="swap" />Swap for another exercise</button>
    <button class="dang" onClick=${() => closeSheet(() => { const at = w.entries.indexOf(e), p = w.entries[at - 1]; if (p?.pair && !e.pair) delete p.pair; w.entries.splice(at, 1); save(live); toast(`${x.name} removed`, { action: 'Undo', run: () => { w.entries.splice(at, 0, e); save(live); } }); })}><${Icon} n="trash" />Remove from workout</button></div></div>`;
}
export const RestPick = ({ value, onChange, noDefault }) => html`<div class="chips flush" role="group" aria-label="Rest time">${[...(noDefault ? [] : [[null, 'Default']]), [0, 'Off'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [150, '2:30'], [180, '3:00'], [300, '5:00']].map(([v, t]) => html`<button aria-pressed=${v === (value ?? null)} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
function Peek({ x }) {
  const ss = index().get(x.id) || [], r = records(ss), k = kindOf(x, ss);
  return html`<div class="pad"><h2>${x.name}</h2><${Demo} x=${x} compact /><${Cues} x=${x} /><div class="peekfig"><${BodyPair} levels=${exerciseLevels(x)} /><dl><dt>Works</dt><dd>${muscleWords(x.muscles.p) || 'Not set'}</dd>${x.muscles.s.length ? html`<dt>Helps</dt><dd>${muscleWords(x.muscles.s)}</dd>` : ''}${k === 'weight' && r.weight ? html`<dt>Heaviest</dt><dd>${setText(r.weight.set)}, ${fFull(r.weight.date)}</dd>` : ''}${k === 'weight' && r.e1rm ? html`<dt>Best estimated max</dt><dd>${kg1(r.e1rm.v)} kg</dd>` : ''}</dl></div>
    ${ss.length ? html`<h3>Recent sessions</h3>${ss.slice(-4).reverse().map(s => html`<div class="mini"><span>${fFull(s.date)}</span><span class="num">${s.all.map(setText).join(',  ')}</span></div>`)}` : html`<p class="mut">No sessions yet.</p>`}
    <button class="btn" onClick=${() => go('exercise/' + encodeURIComponent(x.id))}>Open full history</button></div>`;
}
/** Big-button entry for one set. Digits replace the value on first press, then append. */
function SetPad({ w, e, i, live, second }) {
  const x = ex(e.ex), s = e.sets[i], cardio = kindOf(x, index().get(e.ex)) === 'cardio', [f, setF] = useState(cardio ? (second ? 't' : 'd') : second ? 'r' : 'w'), [fresh, setFresh] = useState(true);
  const [v, setV] = useState({ w: kg(s?.w || 0), r: String(s?.r || 0), d: kg(s?.d || 0), t: String(Math.floor((s?.t || 0) / 60) * 100 + (s?.t || 0) % 60) }), [warm, setWarm] = useState(!!s?.warm);
  if (!s) return null;
  const step = f === 'w' ? STEP[x.equip] : f === 'd' ? .1 : f === 't' ? 0 : 1, num = k => k === 't' ? Math.floor((+v.t || 0) / 100) * 60 + (+v.t || 0) % 100 : parseFloat(v[k]) || 0;
  const key = c => { setV(o => { let q = fresh && c !== '⌫' ? '' : o[f]; if (c === '⌫') q = q.slice(0, -1); else if (c === '.') { if ('rt'.includes(f)) return o; q = q.includes('.') ? q : (q || '0') + '.'; } else q = (q === '0' ? '' : q) + c; const lim = { w: 6, r: 3, d: 5, t: 5 }[f]; if (q.length > lim) return o; if (/\.\d{3}/.test(q)) return o; return { ...o, [f]: q || '0' }; }); setFresh(false); };
  const bump = d => { setV(o => ({ ...o, [f]: kg(Math.max(0, (parseFloat(o[f]) || 0) + d * step)) })); setFresh(true); };
  const commit = log => { const n = cardio ? { d: num('d'), t: num('t') } : { w: num('w'), r: Math.round(num('r')) }; if (log && !(cardio ? n.d || n.t : n.r)) return toast(cardio ? 'Enter a distance or a time first.' : 'Enter the reps first.');
    closeSheet(() => { Object.assign(s, n, { warm }); if (e.of && !cardio) { e.of.mate.known = true; e.sets.slice(i + 1).forEach(q => { if (!q.done) q.w = n.w; }); } if (log && !s.done) tick(e, i, live); else save(live); }); };
  const field = (k, label, show) => html`<button class=${'pf' + (f === k ? ' on' : '')} aria-pressed=${f === k} onClick=${() => { setF(k); setFresh(true); }}><b>${show}</b><span>${label}</span></button>`;
  const bar = !cardio && barOf(x), pl = bar ? platesFor(num('w'), bar, S.profile.plates) : null;
  return html`<div class="padwrap"><div class="pf-row">${cardio ? [field('d', 'km', v.d), field('t', 'min:sec', clock(num('t')))] : [field('w', x.load === 'each' ? 'kg per hand' : 'kg', v.w), html`<i>×</i>`, field('r', 'reps', v.r)]}</div>
    ${pl && html`<div class="platebox">${pl.under ? html`<p class="note">Lighter than the ${kg(bar)} kg bar.</p>` : html`<${PlateDiagram} plates=${pl.plates} bar=${bar} /><p>${pl.plates.length ? `${pl.plates.map(kg).join(' + ')} each side` : 'Empty bar'}, ${kg(bar)} kg bar${pl.left > .001 ? html`<br /><span class="err">${kg(pl.left * 2)} kg short with your plates</span>` : ''}</p>`}</div>`}
    <div class="keys">${step > 0 ? html`<button class="stp" onClick=${() => bump(-1)}>−${kg(step)}</button>` : html`<span></span>`}<button class=${'stp' + (warm ? ' on' : '')} aria-pressed=${warm} onClick=${() => setWarm(!warm)}>Warm-up</button>${step > 0 ? html`<button class="stp" onClick=${() => bump(1)}>+${kg(step)}</button>` : html`<span></span>`}
      ${'1 2 3 4 5 6 7 8 9 . 0 ⌫'.split(' ').map(c => html`<button onClick=${() => key(c)} aria-label=${c === '⌫' ? 'Delete digit' : c === '.' ? 'Decimal point' : c}>${c}</button>`)}</div>
    <div class="pad-act"><button class="iconbtn" aria-label="Remove set" onClick=${() => closeSheet(() => { e.sets.splice(i, 1); save(live); })}><${Icon} n="trash" /></button>${live && !s.done ? html`<button class="btn" onClick=${() => commit(false)}>Save</button><button class="btn primary grow" onClick=${() => commit(true)}>Log set</button>` : html`<button class="btn primary grow" onClick=${() => commit(false)}>Save set</button>`}</div></div>`;
}
