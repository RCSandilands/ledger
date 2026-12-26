import { html, useState, useStore, useEffect, useRef, Icon, Head, Line, Sec, go, goBack, toast, confirmSheet, openSheet, closeSheet, Empty } from '../ui/kit.js';
import { TheirHalf } from './duo.js';
import { PairDone } from './pair.js';
import { classOn, minutesOf } from '../lib/classes.js';
import { beginClass } from './classes.js';
import { S, ex, exMap, deleteWorkout, saveWorkout, toDraft, uid, saveRoutine } from '../lib/store.js';
import { fMonth, fWeekday, fLong, fFull, today, clock } from '../lib/dates.js';
import { setCount, workoutVolume, tonnes, setText, muscleSets, thousands, many, leftText } from '../lib/stats.js';
import { normalise } from '../lib/muscles.js';
import { BodyPair } from '../ui/bodymap.js';
import { SearchBox } from './picker.js';
import { workoutTitle, exNames, minutes, repeatWorkout, workoutAwards, awardText } from './common.js';
import { shareWorkout } from './share.js';
import { Pulse } from './body.js';
import { Route, FindRoute, outside } from './route.js';
let keepQ = '';
export function History() {
  useStore(); const [q, setQ] = useState(keepQ), [n, setN] = useState(40), end = useRef(); keepQ = q;
  const words = normalise(q).split(' ').filter(Boolean), list = words.length ? S.workouts.filter(w => { const t = normalise([workoutTitle(w), w.note, fFull(w.date), fMonth(w.date), ...w.entries.map(e => ex(e.ex).name + ' ' + (e.note || ''))].join(' ')); return words.every(x => t.includes(x)); }) : S.workouts;
  useEffect(() => { if (!end.current) return; const o = new IntersectionObserver(e => e[0].isIntersecting && setN(x => x + 40), { rootMargin: '600px' }); o.observe(end.current); return () => o.disconnect(); }, [list.length, n]);
  const add = () => openSheet(() => html`<form class="pad" onSubmit=${e => { e.preventDefault(); const date = e.target.d.value; closeSheet(() => { S.draft = { id: uid(), date, start: null, end: null, name: '', note: '', src: 'ledger', entries: [] }; go('edit'); }); }}><h2>Log a past workout</h2><label class="field"><span>Date</span><input name="d" type="date" required max=${today()} value=${today()} /></label><button class="btn primary">Choose exercises</button></form>`, { label: 'Log a past workout' });
  let month = '';
  return html`<main><${Head} title="History" back="train" sub=${q ? `${thousands(list.length)} found` : `${many(S.workouts.length, 'workout')}`} right=${html`<button class="iconbtn" aria-label="Log a past workout" onClick=${add}><${Icon} n="plus" /></button>`} />
    <div class="pad-x"><${SearchBox} q=${q} set=${v => { setQ(v); setN(40); }} ph="Search exercise, month or note" /></div>
    ${!S.workouts.length ? html`<${Empty} title="Nothing logged yet" body="Finished workouts appear here. You can also bring your history from FitNotes, Strong, Hevy or Strava." action="Bring in my history" run=${() => go('connections')} />` : !list.length && html`<${Empty} title="No matches" body="Try part of an exercise name, or a month such as March 2024." />`}
    ${list.slice(0, n).map(w => { const m = fMonth(w.date), head = m !== month; month = m; return html`${head && html`<h2 class="month" key=${m}>${m}</h2>`}<${Line} key=${w.id} m=${+w.date.slice(8)} m2=${fWeekday(w.date)} title=${workoutTitle(w)} sub=${exNames(w)} right=${html`<span class="num mut">${setCount(w)} ${setCount(w) === 1 ? 'set' : 'sets'}</span>`} onClick=${() => go('workout/' + w.id)} />`; })}
    ${n < list.length && html`<div ref=${end} class="note pad">Loading earlier workouts</div>`}</main>`;
}
export function WorkoutView({ id, done }) {
  useStore(); const w = S.workouts.find(x => x.id === id); if (!w) return html`<main><${Head} title="Workout not found" back="history" /></main>`;
  const pl = done && w.plan && S.plans.find(p => p.id === w.plan.id), fin = pl && classOn(pl.days[w.plan.d], w.plan.w, 'then');
  const v = workoutVolume(w, exMap()), mins = minutes(w), won = workoutAwards(w), ms = muscleSets([w], exMap(), w.date, w.date), max = Math.max(1, ...Object.values(ms)), cardio = w.entries.length > 0 && w.entries.every(e => ex(e.ex).category === 'Cardio'), all = w.entries.flatMap(e => e.sets), km = all.reduce((a, s) => a + (s.d || 0), 0), secs = all.reduce((a, s) => a + (s.t || 0), 0);
  const routine = () => openSheet(() => html`<form class="pad" onSubmit=${e => { e.preventDefault(); const r = { id: uid(), name: e.target.n.value.trim(), items: w.entries.map(x => ({ ex: x.ex, sets: x.sets.filter(s => !s.warm).length || 1, reps: x.sets.at(-1).r || 10 })) }; if (r.name) { saveRoutine(r); closeSheet(() => toast('Routine saved')); } }}><h2>Save as routine</h2><label class="field"><span>Name</span><input name="n" required maxlength="60" value=${workoutTitle(w)} /></label><button class="btn primary">Save routine</button></form>`, { label: 'Save as routine' });
  const del = () => confirmSheet({ title: 'Delete this workout?', body: `${workoutTitle(w)} on ${fFull(w.date)}, ${many(setCount(w), 'set')}.`, yes: 'Delete workout', run: () => { deleteWorkout(w.id); go('history'); toast('Workout deleted', { action: 'Undo', run: () => saveWorkout(w) }); } });
  return html`<main>${done ? html`<header class="donehead"><h1>${workoutTitle(w)}</h1><p>${fLong(w.date)}${w.with ? `, with ${w.with}` : ''}. Saved.</p></header>` : html`<${Head} back="history" title=${workoutTitle(w)} sub=${`${fFull(w.date)}${w.with ? `, with ${w.with}` : ''}`} right=${html`<button class="iconbtn" aria-label="Edit workout" onClick=${() => { S.draft = toDraft(w); go('edit'); }}><${Icon} n="edit" /></button>`} />`}
    ${done && html`<${TheirHalf} w=${w} /><${PairDone} w=${w} />`}${cardio ? html`<dl class="facts wide"><div><dd>${clock(secs)}</dd><dt>time</dt></div>${km > 0 && html`<div><dd>${+km.toFixed(2)}</dd><dt>km</dt></div>`}${km > 0 && secs > 0 && html`<div><dd>${w.watch === 'bike' || w.entries.every(e => /cycl/.test(e.ex)) ? (km * 3600 / secs).toFixed(1) : clock(Math.round(secs / km / (w.entries.every(e => /swim/.test(e.ex)) ? 10 : 1)))}</dd><dt>${w.watch === 'bike' || w.entries.every(e => /cycl/.test(e.ex)) ? 'km/h' : w.entries.every(e => /swim/.test(e.ex)) ? 'per 100 m' : 'a kilometre'}</dt></div>`}</dl>` : html`<div class="wv"><${BodyPair} levels=${Object.fromEntries(Object.entries(ms).map(([k, x]) => [k, x / max]))} /><dl class="facts"><div><dd>${setCount(w)}</dd><dt>${setCount(w) === 1 ? 'set' : 'sets'}</dt></div>${v > 0 && html`<div><dd>${tonnes(v)}</dd><dt>lifted</dt></div>`}${mins && html`<div><dd>${mins}</dd><dt>${mins === 1 ? 'minute' : 'minutes'}</dt></div>`}</dl></div>`}
    ${won.length > 0 && html`<${Sec} title=${won.length === 1 ? 'Record' : 'Records'}>${won.map(a => html`<div class="award"><${Icon} n="trophy" /><span class="grow"><span>${a.x.name}</span><small>${awardText(a)}</small></span><b class="num">${setText(a.set)}</b></div>`)}</${Sec}>`}
    <div class="acts"><button class="btn" onClick=${() => shareWorkout(w)}><${Icon} n="share" s="20" />Share</button>${!cardio && !w.cls && html`<button class="btn" onClick=${routine}><${Icon} n="list" s="20" />Save as routine</button>`}${!done && html`<button class="btn" onClick=${() => w.cls ? go('class/' + w.cls) : repeatWorkout(w)}><${Icon} n="repeat" s="20" />Repeat</button>`}</div>
    ${done && html`<div class="pad"><button class="btn primary xl" onClick=${() => go('today')}>Done</button>${fin && html`<button class="btn mt10" onClick=${() => beginClass({ id: fin.id })}><${Icon} n="play" s="20" />${fin.name}, ${minutesOf(fin)} minutes</button>`}</div>`}
    ${w.note && html`<p class="wnote">${w.note}</p>`}
    ${w.track && html`<${Route} key=${'r' + w.id} w=${w} />`}${!w.track && !done && outside(w) && html`<${FindRoute} key=${'f' + w.id} w=${w} />`}
    ${w.pulse && html`<${Pulse} key=${w.id} w=${w} />`}
    ${w.entries.map(e => { const x = ex(e.ex); let k = 0; return html`<section class="ent ro"><button class="ent-n" onClick=${() => go('exercise/' + encodeURIComponent(x.id))}><h2>${x.name}</h2></button>${e.note && html`<p class="ent-note">${e.note}</p>`}${e.sets.map(s => html`<div class="ro-r"><span class="no">${s.warm ? 'W' : ++k}</span><span class="num">${setText(s)}</span>${s.left != null && html`<small class="mut">${leftText(s)}</small>`}</div>`)}</section>`; })}
    ${!done && html`<div class="pad"><button class="btn ghost" onClick=${del}>Delete workout</button></div>`}</main>`;
}
