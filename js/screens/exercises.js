import { TrainTabs } from '../ui/areas.js';
import { familyOf } from '../lib/programmes.js';
import { html, useState, useEffect, useRef, useStore, Head, Seg, Chips, Sec, Line, go, Icon, openSheet, closeSheet, toast, confirmSheet, Gone } from '../ui/kit.js';
import { ResultsLink } from './runs.js';
import { S, ex, exMap, index, saveExercise, saveProfile, applyMerge, newEntry, persistActive } from '../lib/store.js';
import { today, addDays, fFull, fMonth, ago } from '../lib/dates.js';
import { records, kindOf, kg, kg1, setText, e1rm, thousands } from '../lib/stats.js';
import { mergeExercises } from '../lib/model.js';
import { CATEGORIES, MUSCLES, EQUIPMENT, BAR, STEP, exerciseId } from '../lib/muscles.js';
import { BodyPair, exerciseLevels } from '../ui/bodymap.js';
import { Demo, Cues, Thumb } from '../ui/demo.js';
import { forecast } from '../lib/insights.js';
import { Step } from './plan.js';
import { LineChart, Meter, RepCurve } from '../ui/charts.js';
import { searchExercises, SearchBox, NewExercise, pickExercise } from './picker.js';
import { bestText, muscleWords, begin } from './common.js';
import { RANGES } from './progress.js';
import { RestPick } from './workout.js';
import { TidyCard } from './tidy.js';
const url = id => 'exercise/' + encodeURIComponent(id);
let keep = { q: '', cat: null };
export function Exercises() {
  useStore(); const [q, setQ0] = useState(keep.q), [cat, setCat0] = useState(keep.cat), setQ = v => { setQ0(v); setN(40); }, setCat = v => { setCat0(v); setN(40); }; keep = { ...keep, q, cat };
  const all = searchExercises(q, cat), done = all.filter(a => a.ss), rest = all.filter(a => !a.ss), [n, setN] = useState(keep.q === q && keep.cat === cat && keep.n || 40), end = useRef(), more = n < all.length; keep.n = n;
  useEffect(() => { if (!more) return; const o = new IntersectionObserver(([x]) => x.isIntersecting && setN(k => k + 60), { rootMargin: '1200px' }); o.observe(end.current); return () => o.disconnect(); }, [more, n]);
  const row = ({ e, ss }) => html`<button class="pick" key=${e.id} onClick=${() => go(url(e.id))}><${Thumb} x=${e} /><span class="grow"><span>${e.name}</span><small>${ss ? `${ss.length} ${ss.length === 1 ? 'session' : 'sessions'}, ${ago(ss.at(-1).date)}` : e.category}</small></span><span class="num mut">${ss ? bestText(e, ss) : ''}</span></button>`;
  return html`<main><${Head} title="Exercises" right=${html`<button class="iconbtn" aria-label="New exercise" onClick=${() => openSheet(() => html`<${NewExercise} cat=${cat} done=${id => go(url(id))} />`, { label: 'New exercise' })}><${Icon} n="plus" /></button>`} /><${TrainTabs} at="exercises" />
    <div class="pad-x"><${SearchBox} q=${q} set=${setQ} /></div><${Chips} label="Category" value=${cat} onChange=${setCat} options=${[[null, 'All'], ...CATEGORIES.map(c => [c, c])]} />${!q && !cat && html`<${TidyCard} />`}
    ${done.slice(0, n).map(row)}${rest.length > 0 && n > done.length && html`<h2 class="month">${done.length ? 'Not tried yet' : 'Exercise library'}</h2>${rest.slice(0, n - done.length).map(row)}`}${more && html`<div ref=${end} class="note pad">Loading more</div>`}${!all.length && html`<p class="note pad">Nothing matches. Use the plus button to create it.</p>`}</main>`;
}
export function ExercisePage({ id }) {
  useStore(); const x = exMap().get(id), [metric, setMetric] = useState(null), [range, setRange] = useState(() => (index().get(id) || []).filter(s => s.date >= addDays(today(), -365)).length >= 6 ? 365 : 0), [n, setN] = useState(12);
  if (!x) return html`<${Gone} title="Exercise not found" back="exercises" />`;
  const ss = index().get(id) || [], k = kindOf(x, ss), r = records(ss), from = range ? addDays(today(), -range) : '0';
  const M = k === 'cardio' ? [['dist', 'Distance', ' km'], ['time', 'Time', ' min']] : k === 'reps' ? [['reps', 'Most reps', ' reps'], ['total', 'Total reps', ' reps']] : [['e1rm', 'Estimated max', ' kg'], ['top', 'Heaviest', ' kg'], ['vol', 'Volume', ' kg']];
  const cur = M.find(m => m[0] === metric) || M[0], val = s => cur[0] === 'time' ? s.time / 60 : cur[0] === 'total' ? s.sets.reduce((a, q) => a + q.r, 0) : cur[0] === 'vol' ? s.vol * (x.load === 'each' ? 2 : 1) : s[cur[0]];
  const pts = ss.filter(s => s.date >= from && val(s) > 0).map(s => ({ date: s.date, v: val(s) }));
  const askLoad = x.equip === 'dumbbell' && !x.load && ss.length > 0;
  return html`<main><${Head} back="exercises" title=${x.name} sub=${ss.length ? `${ss.length} ${ss.length === 1 ? 'session' : 'sessions'}, last ${ago(ss.at(-1).date)}` : 'Not trained yet'} right=${html`<button class="iconbtn" aria-label="Edit exercise" onClick=${() => openSheet(() => html`<${EditExercise} x=${x} used=${ss.length} />`, { label: 'Edit exercise', full: true })}><${Icon} n="edit" /></button>`} />
    <${Demo} x=${x} /><div class="how"><${Cues} x=${x} /></div>
    <div class="exfig"><${BodyPair} levels=${exerciseLevels(x)} /><dl><dt><i class="sw"></i>Works</dt><dd>${muscleWords(x.muscles.p) || 'Not set'}</dd>${x.muscles.s.length ? html`<dt><i class="sw half"></i>Helps</dt><dd>${muscleWords(x.muscles.s)}</dd>` : ''}<dt>Equipment</dt><dd>${EQUIPMENT[x.equip]}</dd></dl></div>
    ${askLoad && html`<div class="banner col"><span>Do you log this as the weight of one dumbbell, or both added together?</span><div class="two-b"><button onClick=${() => saveExercise({ ...x, load: 'each' })}>One dumbbell</button><button onClick=${() => saveExercise({ ...x, load: 'both' })}>Both together</button></div></div>`}
    ${ss.length > 0 && html`<${Sec} title="Progress"><div class="pad-x"><${Seg} label="Measure" value=${cur[0]} onChange=${setMetric} options=${M.map(m => [m[0], m[1]])} /></div><${Chips} label="Period" value=${range} onChange=${setRange} options=${RANGES} /><div class="pad-x"><${LineChart} points=${pts} unit=${cur[2]} goal=${cur[0] === 'e1rm' ? S.profile.goals?.[id] : 0} label=${`${cur[1]} per session`} /></div></${Sec}>`}
    <${ResultsLink} id=${id} />
    ${k === 'weight' && r.e1rm && html`<${Goal} x=${x} ss=${ss} best=${r.e1rm.v} />`}
    ${k === 'weight' && r.e1rm && html`<${Explore} x=${x} ss=${ss} r=${r} />`}
    ${k === 'weight' && r.weight && html`<${Sec} title="Records"><dl class="facts wide">${r.e1rm && html`<div><dd>${kg1(r.e1rm.v)}</dd><dt>kg estimated max, from ${setText(r.e1rm.set)}</dt></div>`}<div><dd>${kg(r.weight.v)}</dd><dt>kg heaviest, ${fFull(r.weight.date)}</dt></div></dl>
      <table class="rm"><caption class="vh">Heaviest weight for each number of reps</caption><thead><tr><th scope="col">Reps</th><th scope="col">Heaviest</th><th scope="col">Date</th></tr></thead><tbody>${[1, 2, 3, 5, 8, 10, 12].filter(q => r.repMax[q]).map(q => html`<tr><td>${q}</td><td>${kg(r.repMax[q].v)} kg</td><td>${fFull(r.repMax[q].date)}</td></tr>`)}</tbody></table><p class="note pad-x">Heaviest weight lifted for at least that many reps.</p></${Sec}>`}
    ${ss.length > 0 && html`<${Sec} title="Sessions">${ss.slice(-n).reverse().map(s => html`<${Line} m=${+s.date.slice(8)} m2=${fFull(s.date).split(' ')[1]} title=${html`<span class="num sets">${s.all.map(setText).join(',  ')}</span>`} sub=${fFull(s.date)} onClick=${() => go('workout/' + s.wid)} />`)}${n < ss.length && html`<div class="pad"><button class="btn ghost" onClick=${() => setN(n + 40)}>Show earlier sessions</button></div>`}</${Sec}>`}
    <div class="pad"><button class="btn" onClick=${() => { if (S.active) { S.active.entries.push(newEntry(id)); persistActive(); go('workout'); } else begin([newEntry(id)], ''); }}>${S.active ? 'Add to workout' : 'Start a workout with this'}</button></div></main>`;
}
/** Slide along the reps to see what they are worth in kilograms, now and at best. */
function Explore({ x, ss, r }) {
  const [at, setAt] = useState(7), cur = Math.max(0, ...ss.filter(s => s.date >= addDays(today(), -90)).map(s => s.e1rm)), [now, setNow] = useState(cur > 0), base = now && cur ? cur : r.e1rm.v, est = Array.from({ length: 12 }, (_, i) => i ? base / (1 + (i + 1) / 30) : base), real = est.map((_, i) => r.repMax[i + 1]?.v || 0), best = r.repMax[at + 1], step = STEP[x.equip] || 2.5, load = Math.round(est[at] / step) * step;
  return html`<${Sec} title="What could you lift?" note=${`Slide along to pick a number of reps.${cur ? '' : ' Based on your best ever, as you have not done this in 90 days.'}`}><div class="pad-x">${cur > 0 && cur < r.e1rm.v && html`<${Seg} label="Based on" value=${now} onChange=${setNow} options=${[[true, 'Last 90 days'], [false, 'Your best ever']]} />`}
    <div class="big2"><div><b>${kg(load)}<small> kg</small></b><span>estimate for ${at + 1} ${at ? 'reps' : 'rep'}</span></div><div><b>${best ? kg(best.v) : '–'}<small> kg</small></b><span>${best ? `most you have lifted for that, ${fFull(best.date)}` : 'not tried yet'}</span></div></div>
    <${RepCurve} est=${est} real=${real} at=${at} onPick=${setAt} /><p class="note flush"><span class="key"><i></i>Estimate</span> <span class="key b"><i class="d"></i>What you have lifted</span></p></div></${Sec}>`;
}
function Goal({ x, ss, best }) {
  const goal = S.profile.goals?.[x.id], set = v => { const goals = { ...S.profile.goals }; if (v) goals[x.id] = v; else delete goals[x.id]; saveProfile({ goals }); };
  const edit = () => { const cur = Math.max(0, ...ss.filter(s => s.date >= addDays(today(), -90)).map(s => s.e1rm)) || best * .9, start = goal || Math.max(5, Math.round(cur * 1.05 / 2.5) * 2.5); openSheet(() => html`<${GoalSheet} x=${x} start=${start} best=${best} has=${!!goal} set=${set} />`, { label: 'Strength goal' }); };
  if (!goal) return html`<div class="pad"><button class="btn" onClick=${edit}><${Icon} n="star" s="20" />Set a strength goal</button>${familyOf(x) && html`<button class="btn ghost" onClick=${() => go('goal/lift/' + encodeURIComponent(x.id))}>Build a programme for this lift</button>`}</div>`;
  const f = forecast(ss, goal, today());
  return html`<div class="goal"><div class="goal-t"><div><b>${f.cur ? kg1(f.cur) : '–'}</b><small> of ${kg1(goal)} kg</small></div><button class="link" onClick=${edit}>Change goal</button></div><${Meter} v=${f.cur / goal} label=${`${Math.round(f.cur / goal * 100)}% of goal`} /><p>${f.done ? 'You are there. Time for a bigger one?' : !f.cur ? 'Train it again and your progress shows here.' : f.need ? `Train it in ${f.need} more ${f.need === 1 ? 'week' : 'weeks'} for a forecast.` : f.date ? `At your recent pace, around ${fMonth(f.date)}.` : f.perMonth > 0 ? 'Moving the right way, but slowly. A smaller goal first might help.' : 'Your last six months are level or down, so there is no date to give yet.'}</p><small>Estimated one-rep max, best of the last 90 days.</small></div>`;
}
function GoalSheet({ x, start, best, has, set }) {
  const [v, setV] = useState(start);
  return html`<div class="pad"><h2>${x.name} goal</h2><p class="mut">An estimated one-rep max to aim for. Your best ever is ${kg1(best)} kg.</p><div class="bigstep"><${Step} v=${v} min=${2.5} max=${600} step=${2.5} show=${`${kg1(v)} kg`} label="goal" on=${setV} /></div><div class="stack"><button class="btn primary" onClick=${() => closeSheet(() => set(v))}>Save goal</button>${has && html`<button class="btn ghost" onClick=${() => closeSheet(() => set(null))}>Remove goal</button>`}</div></div>`;
}
function EditExercise({ x, used }) {
  const [d, set] = useState({ ...x, muscles: { p: [...x.muscles.p], s: [...x.muscles.s] } }), up = o => set(v => ({ ...v, ...o }));
  const clash = S.exercises.find(e => e.id !== x.id && (exerciseId(e.name) === exerciseId(d.name) || e.id === exerciseId(d.name)));
  const cyc = m => { const { p, s } = d.muscles; up({ muscles: p.includes(m) ? { p: p.filter(a => a !== m), s: [...s, m] } : s.includes(m) ? { p, s: s.filter(a => a !== m) } : { p: [...p, m], s } }); };
  const merge = to => confirmSheet({ title: `Merge into ${to.name}?`, body: `All ${used} sessions of ${x.name} move to ${to.name}, and ${x.name} is removed from your list. Future FitNotes imports follow the same rule. This cannot be undone, so save a backup first if you are unsure.`, yes: 'Merge exercises', run: async () => { try { await applyMerge(x, to, mergeExercises(x.id, to.id, S.workouts, S.routines)); toast(`Merged into ${to.name}`); closeSheet(() => { location.replace('#/' + url(to.id)); }); } catch { toast('The merge could not be saved. Nothing was changed.'); } } });
  return html`<div class="picker"><header class="head"><button class="iconbtn" aria-label="Cancel" onClick=${() => closeSheet()}><${Icon} n="x" /></button><div class="head-t"><h1>Edit exercise</h1></div><button class="btn sm primary" disabled=${!d.name.trim() || clash} onClick=${() => closeSheet(() => saveExercise({ ...d, name: d.name.trim() }))}>Save</button></header><div class="scroll pad">
    <label class="field"><span>Name</span><input value=${d.name} maxlength="80" onInput=${e => up({ name: e.target.value })} /></label>${clash && html`<p class="err">${clash.name} already exists. <button class="link" onClick=${() => merge(clash)}>Merge into it</button></p>`}
    <div class="field"><span>Category</span><${Chips} label="Category" value=${d.category} onChange=${c => up({ category: c })} options=${CATEGORIES.map(c => [c, c])} /></div>
    <div class="field"><span>Equipment</span><${Chips} label="Equipment" value=${d.equip} onChange=${c => up({ equip: c, bar: null })} options=${Object.entries(EQUIPMENT)} /></div>
    ${d.equip === 'dumbbell' && html`<div class="field"><span>Weight is logged as</span><${Seg} label="Weight is logged as" value=${d.load} onChange=${load => up({ load })} options=${[[null, 'Not set'], ['each', 'One dumbbell'], ['both', 'Both together']]} /></div>`}
    ${BAR[d.equip] && html`<label class="field"><span>Bar weight, kg</span><input type="number" inputmode="decimal" min="0" max="50" step="0.5" value=${d.bar ?? BAR[d.equip]} onInput=${e => up({ bar: e.target.value === '' ? null : Math.max(0, +e.target.value) })} /></label>`}
    <div class="field"><span>Rest after each set</span><${RestPick} value=${d.rest} onChange=${rest => up({ rest })} /></div>
    <div class="field"><span>Muscles</span><p class="note flush">Tap once for a main muscle, twice for a helper, again to clear.</p><div class="mus-edit"><${BodyPair} levels=${exerciseLevels(d)} onPick=${cyc} /><div class="tags">${Object.entries(MUSCLES).map(([m, t]) => html`<button class=${d.muscles.p.includes(m) ? 'p' : d.muscles.s.includes(m) ? 's' : ''} aria-label=${`${t}: ${d.muscles.p.includes(m) ? 'main' : d.muscles.s.includes(m) ? 'helper' : 'not used'}`} onClick=${() => cyc(m)}>${t}</button>`)}</div></div></div>
    ${used > 0 && html`<button class="btn ghost" onClick=${() => pickExercise(([id]) => merge(ex(id)), { multi: false, title: 'Merge into', omit: x.id })}>Merge into another exercise</button>`}</div></div>`;
}
