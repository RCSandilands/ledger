import { Areas } from '../ui/areas.js';
import { html, useState, useStore, Head, Seg, Chips, Sec, Line, go, Empty, Icon } from '../ui/kit.js';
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
const TABS = [['', 'Summary'], ['overview', 'Training'], ['strength', 'Strength'], ['muscles', 'Muscles'], ['calendar', 'Calendar'], ['records', 'Records']];
export function Progress({ tab = '', arg }) {
  useStore();
  return html`<main><${Head} title=${tab === 'overview' ? 'Training overview' : (TABS.find(t => t[0] === tab) || TABS[0])[1]} /><${Areas} of=${TABS.map(([k, t]) => [k ? 'progress/' + k : 'progress', t])} at=${tab ? 'progress/' + tab : 'progress'} label="Summary" />
    ${!TABS.some(t => t[0] && t[0] === tab) ? html`<${Summary} />` : !S.workouts.length ? html`<${Empty} title="No workouts to chart yet" body="Finish a workout, or bring your history from another app, and your progress appears here." action="Go to Train" run=${() => go('train')} />` : tab === 'muscles' ? html`<${Muscles} m=${arg} />` : tab === 'calendar' ? html`<${Calendar} />` : tab === 'records' ? html`<${Records} />` : tab === 'strength' ? html`<${Strength} />` : html`<${Overview} />`}</main>`;
}
export const RANGES = [[90, '3 months'], [365, '1 year'], [1095, '3 years'], [0, 'All']];
function Strength() {
  const list = comeback(index(), exMap(), today(), 8), [id, setId] = useState(null), [range, setRange] = useState(0);
  if (!list.length) return html`<${Empty} title="Not enough sessions yet" body="Strength curves appear once you have trained a lift ten times. You can see any exercise's chart sooner on its own page." action="Open exercises" run=${() => go('exercises')} />`;
  const c = list.find(x => x.ex.id === id) || list[0], ss = index().get(c.ex.id), from = range ? addDays(today(), -range) : '0';
  const pts = ss.filter(s => s.date >= from && s.e1rm > 0).map(s => ({ date: s.date, v: s.e1rm, tip: `from ${setText(s.sets.reduce((a, b) => (b.w * (1 + b.r / 30) * (b.r <= 12)) > (a.w * (1 + a.r / 30) * (a.r <= 12)) ? b : a))}` }));
  return html`<${Sec} title=${c.ex.name} right=${html`<button class="link" onClick=${() => go('exercise/' + encodeURIComponent(c.ex.id))}>Full history</button>`}>
    <${Chips} label="Period" value=${range} onChange=${setRange} options=${RANGES} /><div class="pad-x"><${LineChart} points=${pts} unit=" kg" label="Estimated one-rep max" /></div></${Sec}>
    <${Against} key=${c.ex.id} ss=${ss} name=${c.ex.name} />
    <${Sec} title="Your main lifts" note="Best of the last 90 days against your best ever. Tap one to chart it.">${list.map(x => html`<button class=${'lift' + (x === c ? ' on' : '')} aria-pressed=${x === c} onClick=${() => { setId(x.ex.id); scrollTo({ top: 0, behavior: 'smooth' }); }}><span class="lift-t"><span>${x.ex.name}</span><span class="num">${x.cur ? html`<b>${kg1(x.cur)}</b> of ${kg1(x.best.v)} kg` : `Last trained ${ago(x.last)}`}</span></span><span class="lift-r"><${Meter} v=${x.pct} label=${`${Math.round(x.pct * 100)}% of best`} /><${Spark} v=${index().get(x.ex.id).filter(s => s.e1rm).slice(-20).map(s => s.e1rm)} w=${72} h=${28} /></span></button>`)}
    <p class="note pad-x">Estimated max uses sets of 12 reps or fewer: weight × (1 + reps ÷ 30).</p></${Sec}>`;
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
