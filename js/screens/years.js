// Any measure from the first day it was recorded: every year side by side, and down to single days.
import { WellTabs } from '../ui/areas.js';
import { html, useState, useRef, useEffect, useMemo, useStore, Head, Sec, Chips, Empty, Icon, go } from '../ui/kit.js';
import { S } from '../lib/store.js';
import { today, addDays, fFull, fMonth, fDayMonth, fWeekday, fMonthShort } from '../lib/dates.js';
import { weightText, LB } from '../lib/well.js';
import { eUnit, KJ } from '../lib/food.js';
import { span } from '../lib/sleep.js';
import { LineChart, Meter, YearGrid } from '../ui/charts.js';
import { Roll } from '../ui/motion.js';
import { StoryCard } from './story.js';
import { Columns, COL } from '../ui/viz.js';
import * as Y from '../lib/years.js';
import { MEASURES } from '../lib/comp.js';
const MASS = new Set(['kg', 'fatkg', 'smm', 'lean', 'bw', 'bone']), ENERGY = new Set(['act', 'burn', 'bmr', 'kcal']), UNIT = { rhr: ' bpm', nhr: ' bpm', hrv: ' ms', spo2: '%', fat: '%', br: ' a minute', skin: ' °C', sys: ' mmHg', dia: ' mmHg' }, one = v => (Math.round(v * 10) / 10).toLocaleString('en-GB'), whole = v => Math.round(v).toLocaleString('en-GB');
export function show(k, v) {
  if (k === 'sleep') return span(v * 60); if (MASS.has(k)) return weightText(v, S.profile.weightUnit); if (ENERGY.has(k)) { const u = eUnit(S.profile); return `${whole(u === 'kJ' ? v * KJ : v)} ${u}`; }
  if (k === 'prot') return `${whole(v)} g`; if (k === 'water') return `${one(v / 1000)} litres`; if (k === 'mood') return `${one(v)} of 5`; if (['steps', 'floors'].includes(k)) return whole(v); return one(v) + (UNIT[k] || '');
}
/** What the line chart is drawn in. */
export const drawn = k => MASS.has(k) && S.profile.weightUnit === 'st' ? [v => Math.round(v * LB * 10) / 10, ' lb'] : MASS.has(k) ? [v => Math.round(v * 10) / 10, ' kg'] : ENERGY.has(k) && eUnit(S.profile) === 'kJ' ? [v => Math.round(v * KJ), ' kJ'] : [v => Math.round(v * 10) / 10, ENERGY.has(k) ? ' kcal' : UNIT[k] || ''];
const HUE = { sleep: COL.violet, water: COL.blue, prot: COL.orange, kcal: COL.orange };
const SPANS = [['0', 'All'], ['1095', '3 years'], ['365', '1 year'], ['90', '3 months']];
export const YearsLink = ({ k }) => html`<button class="link" onClick=${() => go('years/' + k)}>All of it</button>`;
/** Two fingers on the chart, or the wheel with Ctrl held, change how much of it shows. */
function usePinch(ref, on) {
  const f = useRef(); f.current = on; useEffect(() => { const e = ref.current; if (!e) return; let was = 0; const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), mid = (x) => { const b = e.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - b.left) / b.width)); };
    const start = ev => { if (ev.touches.length === 2) { was = gap(ev.touches); ev.preventDefault(); } }, move = ev => { if (ev.touches.length !== 2 || !was) return; ev.preventDefault(); const g = Math.max(30, gap(ev.touches)), k = was / g; if (Math.abs(k - 1) < .06) return; was = g; f.current(k, mid((ev.touches[0].clientX + ev.touches[1].clientX) / 2)); }, end = ev => { if (ev.touches.length < 2) was = 0; }, wheel = ev => { if (!ev.ctrlKey) return; ev.preventDefault(); f.current(ev.deltaY > 0 ? 1.25 : .8, mid(ev.clientX)); };
    const o = { passive: false }; e.addEventListener('touchstart', start, o); e.addEventListener('touchmove', move, o); e.addEventListener('touchend', end); e.addEventListener('wheel', wheel, o); return () => { e.removeEventListener('touchstart', start, o); e.removeEventListener('touchmove', move, o); e.removeEventListener('touchend', end); e.removeEventListener('wheel', wheel, o); }; }, [ref.current]);
}
const LOW = { rhr: 1, nhr: 1 };
/** Every day of a year in its own square. Brightness runs across this person's own usual range. */
function Heat({ k, name, list, ys, year }) {
  const [pick, set] = useState(null), y = year || (ys.includes(pick) ? pick : ys[0]), [lo, hi] = useMemo(() => { const v = list.map(x => x.v).sort((a, b) => a - b); return [v[Math.floor(v.length * .05)], v[Math.floor((v.length - 1) * .95)]]; }, [list]), counts = useMemo(() => new Map(list.filter(x => x.date.startsWith(y)).map(x => [x.date, x.v])), [list, y]);
  const read = { tone: v => hi === lo ? 1 : Math.max(0, Math.min(1, (v - lo) / (hi - lo))), say: v => show(k, v), none: 'Nothing recorded', hint: `Each square is a day. ${LOW[k] ? 'Brighter means faster' : 'Brighter means more'}.`, label: `${name}, days recorded`, col: HUE[k] };
  return html`<${Sec} title=${`Every day of ${y}`}>${!year && ys.length > 1 && html`<${Chips} label="Year to show" value=${y} onChange=${set} options=${ys.map(v => [v, v])} />`}<div class="pad-x"><${YearGrid} key=${k + y} year=${y} counts=${counts} read=${read} onPick=${d => go((k === 'sleep' ? 'sleep/' : k === 'prot' || k === 'kcal' ? 'food/' : 'clock/') + d)} /></div></${Sec}>`;
}
export function Years({ k: k0 }) {
  useStore(); const now = today(), kinds = useMemo(() => Y.have(S, now).filter(x => x[0] !== 'kcal' || S.profile.showEnergy), [S.v, now]), k = kinds.some(x => x[0] === k0) ? k0 : kinds[0]?.[0], [r, setR] = useState('0'), [at, setAt] = useState(null), to = x => { setR(x); setAt(null); }, chart = useRef(), zoom = useRef(() => {}); usePinch(chart, (f, c) => zoom.current(f, c)); const list = useMemo(() => k ? Y.all(S, k, now) : [], [k, S.v, now]);
  if (!k) return html`<main><${Head} back="wellbeing" title="Over the years" /><${Empty} title="Nothing recorded yet" body="Bring in your watch’s history and every year of it shows here." action="Bring in watch data" run=${() => go('devices')} /></main>`;
  const [, name, bars] = kinds.find(x => x[0] === k), first = list[0].date, ys = Y.years(list), month = /^\d{4}-\d\d$/.test(r), year = /^\d{4}$/.test(r) && +r > 1900 && ys.some(y => y.y === r), near = r[0] === 'z' ? r.slice(1).split(':') : null;
  const from = near ? near[0] : month ? r + '-01' : year ? r + '-01-01' : +r && addDays(now, 1 - r) > first ? addDays(now, 1 - r) : first, end = near ? near[1] : month ? addDays(addDays(r + '-01', 32).slice(0, 8) + '01', -1) : year ? r + '-12-31' : now, till = end > now ? now : end;
  const g = Y.grouped(list, from, till), rows = g.rows, sel = at == null ? null : rows[at], inside = list.filter(x => x.date >= from && x.date <= till), avg = inside.length ? inside.reduce((a, x) => a + x.v, 0) / inside.length : 0, had = rows.filter(x => x.v != null), top = Math.max(...ys.map(y => y.v)), [draw, unit] = drawn(k);
  const when = x => g.by === 'day' ? `${fWeekday(x.from)} ${fFull(x.from)}` : g.by === 'week' ? `week of ${fFull(x.from)}` : fMonth(x.from), long = g.by === 'month' && rows.length > 14, every = long ? 1 : Math.max(1, Math.ceil(rows.length / 5)), gapY = Math.ceil(ys.length / 7), each = k === 'sleep' ? 'a night' : ['steps', 'act', 'burn', 'floors', 'water'].includes(k) ? 'a day' : 'on average', counted = k === 'sleep' ? 'night' : bars ? 'day' : 'reading';
  const count = n => `${n.toLocaleString('en-GB')} ${n === 1 ? counted : counted + 's'}`, label = near ? `${fFull(from)} to ${fFull(till)}` : month ? fMonth(r + '-01') : year ? r : `${fMonthShort(first > from ? first : from)} to ${fMonthShort(till)}`, note = MEASURES.find(m => m[0] === k)?.[4];
  zoom.current = (f, c = .5) => { const z = Y.zoomed(from, till, f, c, first, now); setAt(null); setR(z ? `z${z[0]}:${z[1]}` : '0'); }; const slide = d => { const n = Math.max(1, Math.round((Date.parse(till) - Date.parse(from)) / 864e5 * .6)) * d, a = addDays(from, n) < first ? first : addDays(till, n) > now ? addDays(from, (Date.parse(now) - Date.parse(till)) / 864e5) : addDays(from, n); setAt(null); setR(`z${a}:${addDays(a, (Date.parse(till) - Date.parse(from)) / 864e5)}`); };
  return html`<main><${Head} back="wellbeing" title="Over the years" sub=${`${name} since ${fMonth(first)}`} /><${WellTabs} at="years" /><${StoryCard} />
    <${Chips} label="Measure" value=${k} onChange=${v => { setAt(null); location.replace('#/years/' + v); }} options=${kinds.map(([a, b]) => [a, b])} />
    <${Chips} label="Period" value=${month ? r.slice(0, 4) : r} onChange=${to} options=${[...SPANS.filter(([d], i) => !i || addDays(now, -d) > first), ...ys.map(y => [y.y, y.y])]} />
    <section class="sec yrs">${had.length ? html`<div class="pad-x"><div class="nighth"><b><${Roll} t=${show(k, sel?.v != null ? sel.v : avg)} /></b><span>${sel ? sel.v == null ? `average. Nothing for ${when(sel)}` : g.by === 'day' ? '' : each : each}</span></div>
      <p class="mut nightu" aria-live="polite">${sel?.v != null ? `${when(sel)[0].toUpperCase()}${when(sel).slice(1)}${g.by === 'day' ? '' : `, from ${count(sel.n)}`}` : `${label}, from ${count(inside.length)}`}</p>
      <div class="zoomer" ref=${chart}>${bars ? html`<${Columns} key=${k} label=${`${name}, each ${g.by}`} height=${170} at=${at} onPick=${setAt} every=${every} tick=${i => long ? rows[i].from.slice(5, 7) === '01' && rows.length - i > 3 && +rows[i].from.slice(0, 4) % gapY === 0 ? rows[i].from.slice(0, 4) : '' : g.by === 'month' ? fMonthShort(rows[i].from).slice(0, 3) : fDayMonth(rows[i].from)} rows=${rows.map(x => ({ v: x.v || 0, col: HUE[k], name: `${when(x)}, ${x.v == null ? 'nothing recorded' : show(k, x.v)}` }))} />`
        : had.length > 1 ? html`<${LineChart} key=${k} mean points=${had.map(x => ({ date: x.from < from ? from : x.from, v: draw(x.v), tip: g.by === 'day' ? '' : `average for the ${g.by}` }))} unit=${unit} label=${g.by === 'day' ? name : `${name}, average of each ${g.by}`} height=${200} onPick=${i => setAt(i == null ? null : rows.indexOf(had[i]))} />` : html`<p class="chart-empty">One reading in this period. The line starts with the second.</p>`}</div>
      ${Date.parse(now) - Date.parse(first) > 14 * 864e5 && html`<div class="zoomb"><button class="iconbtn" aria-label="Earlier" disabled=${from <= first} onClick=${() => slide(-1)}><${Icon} n="back" /></button><button class="btn sm" disabled=${from <= first && till >= now} onClick=${() => zoom.current(2)}>Wider</button><button class="btn sm" disabled=${(Date.parse(till) - Date.parse(from)) / 864e5 <= 6} onClick=${() => zoom.current(.5)}>Closer</button><button class="iconbtn" aria-label="Later" disabled=${till >= now} onClick=${() => slide(1)}><${Icon} n="next" /></button></div>`}
      <div class="yrs-go">${sel?.v != null && g.by !== 'day' ? html`<button class="btn sm" onClick=${() => to(sel.from.slice(0, 7))}>${`See ${fMonth(sel.from)} day by day`}</button>` : sel?.v != null && k === 'sleep' ? html`<button class="btn sm" onClick=${() => go('sleep/' + sel.from)}>See this night</button>` : sel?.v != null ? html`<button class="btn sm" onClick=${() => go('wellbeing/' + sel.from)}>See this day</button>` : month ? html`<button class="btn sm" onClick=${() => to(r.slice(0, 4))}>${`Back to ${r.slice(0, 4)}`}</button>` : bars && html`<span class="note flush">Tap the chart to read it, or pinch to zoom.</span>`}</div></div>`
      : html`<p class="chart-empty pad-x">Nothing recorded in this period.</p>`}</section>
    <${Heat} k=${k} name=${name} list=${list} ys=${ys.map(y => y.y)} year=${year ? r : month ? r.slice(0, 4) : null} />
    <${Sec} title="Year by year" note=${`Averages for each year. Tap one to see it.`}>${ys.map((y, i) => { const was = ys[i + 1], d = was && y.v - was.v, same = was && Math.abs(d) < Math.abs(was.v) * .005; return html`<button key=${y.y} class=${'lift' + (r.slice(0, 4) === y.y ? ' on' : '')} aria-pressed=${r.slice(0, 4) === y.y} onClick=${() => { to(y.y); scrollTo({ top: 0, behavior: 'smooth' }); }}><span class="lift-t"><span>${y.y}</span><span class="num"><b>${show(k, y.v)}</b></span></span>${bars && html`<${Meter} v=${y.v / top} label=${show(k, y.v)} />`}<small class="yrs-s">${`${count(y.n)}${was ? same ? `, about the same as ${was.y}` : `, ${show(k, Math.abs(d))} ${d > 0 ? 'more' : 'less'} than ${was.y}` : ''}`}</small></button>`; })}</${Sec}>
    ${note && html`<p class="note pad-x mt">${note}</p>`}
    <div class="pad"><button class="btn" onClick=${() => go('devices')}><${Icon} n="watch" />Bring in more history</button></div></main>`;
}
