import { Areas } from '../ui/areas.js';
import { html, useState, useMemo, useStore, Head, Seg, Chips, Sec, Line, go, Empty, Icon, openSheet, closeSheet } from '../ui/kit.js';
import { S, exMap, index } from '../lib/store.js';
import { today, addDays, fDayMonth, fMonth, fFull, fMonthShort, daysBetween, ago } from '../lib/dates.js';
import { comeback, records, muscleSets, weekly, muscleStatus, workoutVolume, setCount, tonnes, thousands, kg, kg1, setText, kindOf, streakWeeks, many } from '../lib/stats.js';
import { MUSCLES, CATEGORIES } from '../lib/muscles.js';
import { BodyPair, Scale } from '../ui/bodymap.js';
import { LineChart, Bars, YearGrid, Meter, Spark } from '../ui/charts.js';
import { Radar, Key, COL } from '../ui/viz.js';
import { Overview } from './overview.js';
import { Summary } from './summary.js';
import { Against } from './lifted.js';
import { levelsFor } from './today.js';
import { Thumb } from '../ui/demo.js';
import { searchExercises, SearchBox } from './picker.js';
import { bestText } from './common.js';
const TABS = [['', 'Summary'], ['overview', 'Training'], ['strength', 'Strength'], ['muscles', 'Muscles'], ['calendar', 'Calendar'], ['records', 'Records']];
export function Progress({ tab = '', arg }) {
  useStore();
  return html`<main><${Head} title=${tab === 'overview' ? 'Training overview' : (TABS.find(t => t[0] === tab) || TABS[0])[1]} /><${Areas} of=${TABS.map(([k, t]) => [k ? 'progress/' + k : 'progress', t])} at=${tab ? 'progress/' + tab : 'progress'} label="Summary" />
    ${!TABS.some(t => t[0] && t[0] === tab) ? html`<${Summary} />` : !S.workouts.length ? html`<${Empty} title="No workouts to chart yet" body="Finish a workout, or bring your history from another app, and your progress appears here." action="Go to Train" run=${() => go('train')} also="Bring in my history" then=${() => go('connections')} />` : tab === 'muscles' ? html`<${Muscles} m=${arg} />` : tab === 'calendar' ? html`<${Calendar} />` : tab === 'records' ? html`<${Records} />` : tab === 'strength' ? html`<${Strength} id=${arg} />` : html`<${Overview} />`}</main>`;
}
export const RANGES = [[90, '3 months'], [365, '1 year'], [1095, '3 years'], [0, 'All']];
let lastLift = null;
/** What the chart follows for each kind of exercise: [the figure, unit, what it is called, longer name]. */
const FOLLOW = { weight: [s => s.e1rm, ' kg', 'Estimated one-rep max'], reps: [s => s.reps, ' reps', 'Most reps in a set'], dist: [s => s.dist, ' km', 'Distance each time'], time: [s => s.time / 60, ' min', 'Time each time'] };
const followOf = (x, ss) => { const k = kindOf(x, ss); return k !== 'cardio' ? k : ss.some(s => s.dist > 0) ? 'dist' : 'time'; };
/** Every exercise that has been logged, by name or by part of the body. */
function LiftPicker({ at, on }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(null), had = useMemo(() => searchExercises('').filter(a => a.ss), []), cats = CATEGORIES.filter(c => had.some(a => a.e.category === c)), l = searchExercises(q, cat).filter(a => a.ss), all = cat && !l.length && q.trim() ? searchExercises(q).filter(a => a.ss).length : 0;
  return html`<div class="liftpick"><h2>Choose an exercise</h2><div class="pad-x"><${SearchBox} q=${q} set=${setQ} /></div>${cats.length > 1 && html`<${Chips} label="Type of exercise" value=${cat} onChange=${setCat} options=${[[null, 'All'], ...cats.map(c => [c, c])]} />`}
    ${l.map(({ e, ss }) => html`<button class="pick" key=${e.id} aria-pressed=${e.id === at} onClick=${() => closeSheet(() => on(e.id))}><${Thumb} x=${e} /><span class="grow"><span>${e.name}</span><small>${many(ss.length, 'session')}, ${ago(ss.at(-1).date)}</small></span>${e.id === at ? html`<${Icon} n="check" />` : html`<span class="num mut">${bestText(e, ss)}</span>`}</button>`)}
    ${!l.length && html`<p class="note pad">${all ? html`Nothing in ${cat}. <button class="link" onClick=${() => setCat(null)}>Look in every type</button>` : 'Nothing you have logged matches that.'}</p>`}</div>`;
}
function Strength({ id: want }) {
  const list = comeback(index(), exMap(), today(), 8), [range, setRange] = useState(0), ok = k => k && exMap().has(k) && index().get(k)?.length, id = [want, lastLift].find(ok) || list[0]?.ex.id || [...index()].filter(([k]) => exMap().has(k)).sort((a, b) => b[1].length - a[1].length)[0]?.[0];
  if (!id) return html`<${Empty} title="No exercises logged yet" body="Finish a workout and each exercise in it can be charted here." action="Open exercises" run=${() => go('exercises')} />`;
  lastLift = id; const x = exMap().get(id), ss = index().get(id), from = range ? addDays(today(), -range) : '0', kind = followOf(x, ss), [val, unit, label] = FOLLOW[kind];
  const pts = ss.filter(s => s.date >= from && val(s) > 0).map(s => ({ date: s.date, v: val(s), ...(kind === 'weight' && { tip: `from ${setText(s.sets.reduce((a, b) => (b.w * (1 + b.r / 30) * (b.r <= 12)) > (a.w * (1 + a.r / 30) * (a.r <= 12)) ? b : a))}` }) }));
  const pick = k => location.replace('#/progress/strength/' + encodeURIComponent(k)), quick = list.map(l => [l.ex.id, l.ex.name]); if (!quick.some(l => l[0] === id)) quick.unshift([id, x.name]);
  return html`<button class="liftsel" aria-haspopup="dialog" aria-label=${`${x.name}. Change exercise`} onClick=${() => openSheet(() => html`<${LiftPicker} at=${id} on=${pick} />`, { full: true, label: 'Choose an exercise' })}><${Thumb} x=${x} /><span class="grow"><b>${x.name}</b><small>${x.category}, ${many(ss.length, 'session')}</small></span><span class="liftsel-c">Change<${Icon} n="down" s="20" /></span></button>
    ${quick.length > 1 && html`<${Chips} label="Your main lifts" value=${id} onChange=${pick} options=${quick} />`}
    <div class="pad-x liftr"><${Seg} label="Period" value=${range} onChange=${setRange} options=${RANGES} /><${LineChart} key=${id} points=${pts} unit=${unit} label=${label} /><button class="btn" onClick=${() => go('exercise/' + encodeURIComponent(id))}>Records and every session</button></div>
    ${kind === 'weight' && html`<${Against} key=${id} ss=${ss} name=${x.name} />`}
    ${list.length > 0 && html`<${Sec} title="Your main lifts" note="Best of the last 90 days against your best ever. Tap one to chart it.">${list.map(l => html`<button class=${'lift' + (l.ex.id === id ? ' on' : '')} aria-pressed=${l.ex.id === id} onClick=${() => { pick(l.ex.id); scrollTo({ top: 0, behavior: 'smooth' }); }}><span class="lift-t"><span>${l.ex.name}</span><span class="num">${l.cur ? html`<b>${kg1(l.cur)}</b> of ${kg1(l.best.v)} kg` : `Last trained ${ago(l.last)}`}</span></span><span class="lift-r"><${Meter} v=${l.pct} label=${`${Math.round(l.pct * 100)}% of best`} /><${Spark} v=${index().get(l.ex.id).filter(s => s.e1rm).slice(-20).map(s => s.e1rm)} w=${72} h=${28} /></span></button>`)}</${Sec}>`}
    ${(kind === 'weight' || list.length > 0) && html`<p class="note pad-x">Estimated max uses sets of 12 reps or fewer: weight × (1 + reps ÷ 30).</p>`}`;
}
const AREAS = [['chest', 'Chest', ['chest']], ['shoulders', 'Shoulders', ['shoulders']], ['arms', 'Arms', ['biceps', 'triceps', 'forearms']], ['legs', 'Legs', ['quads', 'hamstrings', 'glutes', 'calves', 'adductors']], ['core', 'Core', ['abs', 'obliques', 'lowerback']], ['back', 'Back', ['upperback', 'traps']]];
/** Where the sets went, against the same stretch before it. */
function Shape({ days, now }) {
  const [at, setAt] = useState(null), sum = (o, ks) => ks.reduce((a, k) => a + (o[k] || 0), 0), cur = muscleSets(S.workouts, exMap(), addDays(now, 1 - days), now), old = muscleSets(S.workouts, exMap(), addDays(now, 1 - 2 * days), addDays(now, -days)), rows = AREAS.map(([k, name, ks]) => ({ k, name, n: sum(cur, ks), o: sum(old, ks) })), max = Math.max(...rows.map(r => Math.max(r.n, r.o))), r = rows.find(x => x.k === at) || rows.reduce((a, b) => b.n > a.n ? b : a); if (!max) return null; const any = rows.some(x => x.o), span = days === 7 ? '7 days' : `${days / 7} weeks`;
  return html`<${Sec} title="Your shape of training" note="Tap an area to read it."><div class="pad-x"><${Radar} axes=${rows.map(x => ({ k: x.k, name: x.name, v: x.n / max, was: any ? x.o / max : null, text: `${many(x.n, 'set')}` }))} at=${r.k} onPick=${setAt} /><p class="evload-t" aria-live="polite"><b>${r.name}</b><span>${any ? `${kg1(r.o)} the ${span} before` : ''}</span><b class="num">${many(r.n, 'set')}</b></p>${any && html`<${Key} rows=${[[`Last ${span}`, COL.gold], [`The ${span} before`, COL.blue, true]]} />`}</div></${Sec}>`;
}
function Muscles({ m }) {
  const now = today(), [days, setDays] = useState(28), { sets, levels } = levelsFor(days), wk = weekly(S.workouts, exMap(), now, 16, m), full = wk.slice(0, -1), avg = full.reduce((a, b) => a + b.sets, 0) / full.length;
  const st = Object.fromEntries(muscleStatus(S.workouts, exMap(), now).map(s => [s.muscle, s])), max = Math.max(1, ...Object.values(sets)), order = Object.keys(MUSCLES).sort((a, b) => (sets[b] || 0) - (sets[a] || 0));
  const pick = k => location.replace('#/progress/muscles' + (k && k !== m ? '/' + k : ''));
  return html`<section class="hero"><${BodyPair} levels=${levels} onPick=${pick} picked=${m} /><div class="hero-f"><${Seg} label="Period" value=${days} onChange=${setDays} options=${[[7, '7 days'], [28, '4 weeks'], [84, '12 weeks']]} /><${Scale} lo="Fewer" hi="Most" /></div></section>
    <${Shape} days=${days} now=${now} />
    <${Sec} title=${m ? `${MUSCLES[m]}, sets per week` : 'All sets per week'} right=${m && html`<button class="link" onClick=${() => pick(null)}>Show all</button>`}><div class="pad-x"><${Bars} rows=${wk.map(w => ({ v: w.sets, label: `week of ${fDayMonth(w.week)}`, x: fDayMonth(w.week) }))} avg=${avg} avgLabel=${`Average ${kg1(avg)}`} label="Last 16 weeks" unit=" sets" /></div>${m && st[m] && html`<p class="note pad-x">Last trained ${ago(st[m].last)}. You usually train it every ${st[m].usual === 1 ? 'day' : `${st[m].usual} days`}.</p>`}</${Sec}>
    <${Sec} title="Balance" note=${`Sets in the last ${days === 7 ? '7 days' : days / 7 + ' weeks'}. Exercises that only help a muscle count as half a set.`}>${order.map(k => html`<button class=${'lift' + (k === m ? ' on' : '')} aria-pressed=${k === m} onClick=${() => { pick(k); }}><span class="lift-t"><span>${MUSCLES[k]}</span><span class="num"><b>${kg1(sets[k] || 0)}</b> ${kg1(sets[k] || 0) === '1' ? 'set' : 'sets'}</span></span><${Meter} v=${(sets[k] || 0) / max} label=${`${many(sets[k] || 0, 'set')}`} /></button>`)}</${Sec}>`;
}
function Calendar() {
  const now = today(), W = S.workouts, years = [...new Set(W.map(w => +w.date.slice(0, 4)))].sort((a, b) => b - a), [y, setY] = useState(years[0]), counts = new Map(); W.forEach(w => counts.set(w.date, (counts.get(w.date) || 0) + setCount(w)));
  const wk = weekly(W, exMap(), now, 26), full = wk.slice(0, -1), avg = full.reduce((a, b) => a + b.workouts, 0) / full.length, streak = streakWeeks(W, now), life = W.reduce((a, w) => a + workoutVolume(w, exMap()), 0);
  const by = years.map(v => { const l = W.filter(w => w.date.startsWith(String(v))); return { v, days: new Set(l.map(w => w.date)).size, vol: l.reduce((a, w) => a + workoutVolume(w, exMap()), 0), sets: l.reduce((a, w) => a + setCount(w), 0) }; });
  return html`<${Sec} title=${String(y)}><${Chips} label="Year" value=${y} onChange=${setY} options=${years.map(v => [v, String(v)])} /><div class="pad-x"><${YearGrid} year=${y} counts=${counts} onPick=${d => go('workout/' + W.find(w => w.date === d).id)} /></div></${Sec}>
    <dl class="facts wide"><div><dd>${thousands(counts.size)}</dd><dt>training days</dt></div><div><dd>${tonnes(life)}</dd><dt>lifted in total</dt></div><div><dd>${streak}</dd><dt>${streak === 1 ? 'week' : 'weeks'} in a row</dt></div></dl>
    <${Sec} title="Workouts per week"><div class="pad-x"><${Bars} rows=${wk.map(w => ({ v: w.workouts, label: `week of ${fDayMonth(w.week)}`, x: fDayMonth(w.week) }))} avg=${avg} avgLabel=${`Average ${kg1(avg)}`} label="Last 26 weeks" height=${130} /></div></${Sec}>
    <${Sec} title=${`${y}, month by month`}><div class="chips" role="group" aria-label="Months">${[...new Set(W.filter(w => w.date.startsWith(String(y))).map(w => w.date.slice(0, 7)))].sort().reverse().map(m => html`<button onClick=${() => go('month/' + m)}>${fMonth(m + '-01')}</button>`)}</div></${Sec}>
    <${Sec} title="Year by year">${by.map(b => html`<${Line} m=${b.v} onClick=${() => go('year/' + b.v)} right=${html`<${Icon} n="next" s="18" />`} title=${`${b.days} training days`} sub=${`${many(b.sets, 'set')}, ${tonnes(b.vol)}`} />`)}</${Sec}>`;
}
function Records() {
  const [cat, setCat] = useState(null), rows = [...index()].map(([id, ss]) => ({ x: exMap().get(id), ss })).filter(r => r.x && (!cat || r.x.category === cat) && r.x.category !== 'Cardio').sort((a, b) => b.ss.length - a.ss.length).slice(0, cat ? 100 : 40);
  const recent = d => daysBetween(d, today()) <= 90;
  return html`<div class="gap"></div><${Chips} label="Category" value=${cat} onChange=${setCat} options=${[[null, 'All'], ...CATEGORIES.filter(c => c !== 'Cardio').map(c => [c, c])]} />
    <section class="sec">${rows.map(({ x, ss }) => { const r = records(ss), reps = kindOf(x, ss) === 'reps', b = reps ? r.reps : r.weight; return b && html`<${Line} m=${reps ? b.v : kg(b.v)} m2=${reps ? 'reps' : `kg × ${b.set.r}`} hot=${recent(b.date)} title=${x.name} sub=${`${fFull(b.date)}${r.e1rm && !reps ? `, estimated max ${kg1(r.e1rm.v)} kg` : ''}`} onClick=${() => go('exercise/' + encodeURIComponent(x.id))} />`; })}
    ${!rows.length && html`<p class="note pad-x">No records in this category yet.</p>`}</section>`;
}
