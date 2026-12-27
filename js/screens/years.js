// Any measure from the first day it was recorded: every year side by side, and down to single days.
import { WellTabs } from '../ui/areas.js';
import { html, useState, useStore, Head, Sec, Chips, Empty, Icon, go } from '../ui/kit.js';
import { S } from '../lib/store.js';
import { today, addDays, fFull, fMonth, fDayMonth, fWeekday, fMonthShort } from '../lib/dates.js';
import { weightText, LB } from '../lib/well.js';
import { eUnit, KJ } from '../lib/food.js';
import { span } from '../lib/sleep.js';
import { LineChart, Meter } from '../ui/charts.js';
import { Columns, COL } from '../ui/viz.js';
import * as Y from '../lib/years.js';
import { MEASURES } from '../lib/comp.js';
const MASS = new Set(['kg', 'fatkg', 'smm', 'lean', 'bw', 'bone']), ENERGY = new Set(['act', 'burn', 'bmr']), UNIT = { rhr: ' bpm', nhr: ' bpm', hrv: ' ms', spo2: '%', fat: '%', br: ' a minute' }, one = v => (Math.round(v * 10) / 10).toLocaleString('en-GB'), whole = v => Math.round(v).toLocaleString('en-GB');
export function show(k, v) {
  if (k === 'sleep') return span(v * 60); if (MASS.has(k)) return weightText(v, S.profile.weightUnit); if (ENERGY.has(k)) { const u = eUnit(S.profile); return `${whole(u === 'kJ' ? v * KJ : v)} ${u}`; }
  if (k === 'water') return `${one(v / 1000)} litres`; if (k === 'mood') return `${one(v)} of 5`; if (['steps', 'floors'].includes(k)) return whole(v); return one(v) + (UNIT[k] || '');
}
/** What the line chart is drawn in. */
const drawn = k => MASS.has(k) && S.profile.weightUnit === 'st' ? [v => Math.round(v * LB * 10) / 10, ' lb'] : MASS.has(k) ? [v => Math.round(v * 10) / 10, ' kg'] : ENERGY.has(k) && eUnit(S.profile) === 'kJ' ? [v => Math.round(v * KJ), ' kJ'] : [v => Math.round(v * 10) / 10, ENERGY.has(k) ? ' kcal' : UNIT[k] || ''];
const HUE = { sleep: COL.violet, water: COL.blue };
const SPANS = [['0', 'All'], ['1095', '3 years'], ['365', '1 year'], ['90', '3 months']];
export const YearsLink = ({ k }) => html`<button class="link" onClick=${() => go('years/' + k)}>All of it</button>`;
export function Years({ k: k0 }) {
  useStore(); const now = today(), kinds = Y.have(S, now), k = kinds.some(x => x[0] === k0) ? k0 : kinds[0]?.[0], [r, setR] = useState('0'), [at, setAt] = useState(null), to = x => { setR(x); setAt(null); };
  if (!k) return html`<main><${Head} back="wellbeing" title="Over the years" /><${Empty} title="Nothing recorded yet" body="Bring in your watch’s history and every year of it shows here." action="Bring in watch data" run=${() => go('devices')} /></main>`;
  const [, name, bars] = kinds.find(x => x[0] === k), list = Y.all(S, k, now), first = list[0].date, ys = Y.years(list), month = /^\d{4}-\d\d$/.test(r), year = /^\d{4}$/.test(r) && +r > 1900 && ys.some(y => y.y === r);
  const from = month ? r + '-01' : year ? r + '-01-01' : +r && addDays(now, 1 - r) > first ? addDays(now, 1 - r) : first, end = month ? addDays(addDays(r + '-01', 32).slice(0, 8) + '01', -1) : year ? r + '-12-31' : now, till = end > now ? now : end;
  const g = Y.grouped(list, from, till), rows = g.rows, sel = at == null ? null : rows[at], inside = list.filter(x => x.date >= from && x.date <= till), avg = inside.length ? inside.reduce((a, x) => a + x.v, 0) / inside.length : 0, had = rows.filter(x => x.v != null), top = Math.max(...ys.map(y => y.v)), [draw, unit] = drawn(k);
  const when = x => g.by === 'day' ? `${fWeekday(x.from)} ${fFull(x.from)}` : g.by === 'week' ? `week of ${fFull(x.from)}` : fMonth(x.from), long = g.by === 'month' && rows.length > 14, every = long ? 1 : Math.max(1, Math.ceil(rows.length / 5)), gapY = Math.ceil(ys.length / 7), each = k === 'sleep' ? 'a night' : ['steps', 'act', 'burn', 'floors', 'water'].includes(k) ? 'a day' : 'on average', counted = k === 'sleep' ? 'night' : bars ? 'day' : 'reading';
  const count = n => `${n.toLocaleString('en-GB')} ${n === 1 ? counted : counted + 's'}`, label = month ? fMonth(r + '-01') : year ? r : `${fMonthShort(first > from ? first : from)} to ${fMonthShort(till)}`, note = MEASURES.find(m => m[0] === k)?.[4];
  return html`<main><${Head} back="wellbeing" title="Over the years" sub=${`${name} since ${fMonth(first)}`} /><${WellTabs} at="years" />
    <${Chips} label="Measure" value=${k} onChange=${v => { setAt(null); location.replace('#/years/' + v); }} options=${kinds.map(([a, b]) => [a, b])} />
    <${Chips} label="Period" value=${month ? r.slice(0, 4) : r} onChange=${to} options=${[...SPANS.filter(([d], i) => !i || addDays(now, -d) > first), ...ys.map(y => [y.y, y.y])]} />
    <section class="sec yrs">${had.length ? html`<div class="pad-x"><div class="nighth"><b>${show(k, sel?.v != null ? sel.v : avg)}</b><span>${sel ? sel.v == null ? `average. Nothing for ${when(sel)}` : g.by === 'day' ? '' : each : each}</span></div>
      <p class="mut nightu" aria-live="polite">${sel?.v != null ? `${when(sel)[0].toUpperCase()}${when(sel).slice(1)}${g.by === 'day' ? '' : `, from ${count(sel.n)}`}` : `${label}, from ${count(inside.length)}`}</p>
      ${bars ? html`<${Columns} key=${k + r} label=${`${name}, each ${g.by}`} height=${170} at=${at} onPick=${setAt} every=${every} tick=${i => long ? rows[i].from.slice(5, 7) === '01' && rows.length - i > 3 && +rows[i].from.slice(0, 4) % gapY === 0 ? rows[i].from.slice(0, 4) : '' : g.by === 'month' ? fMonthShort(rows[i].from).slice(0, 3) : fDayMonth(rows[i].from)} rows=${rows.map(x => ({ v: x.v || 0, col: HUE[k], name: `${when(x)}, ${x.v == null ? 'nothing recorded' : show(k, x.v)}` }))} />`
        : had.length > 1 ? html`<${LineChart} key=${k + r} mean points=${had.map(x => ({ date: x.from < from ? from : x.from, v: draw(x.v), tip: g.by === 'day' ? '' : `average for the ${g.by}` }))} unit=${unit} label=${g.by === 'day' ? name : `${name}, average of each ${g.by}`} height=${200} onPick=${i => setAt(i == null ? null : rows.indexOf(had[i]))} />` : html`<p class="chart-empty">One reading in this period. The line starts with the second.</p>`}
      <div class="yrs-go">${sel?.v != null && g.by !== 'day' ? html`<button class="btn sm" onClick=${() => to(sel.from.slice(0, 7))}>${`See ${fMonth(sel.from)} day by day`}</button>` : sel?.v != null && k === 'sleep' ? html`<button class="btn sm" onClick=${() => go('sleep/' + sel.from)}>See this night</button>` : sel?.v != null ? html`<button class="btn sm" onClick=${() => go('wellbeing/' + sel.from)}>See this day</button>` : month ? html`<button class="btn sm" onClick=${() => to(r.slice(0, 4))}>${`Back to ${r.slice(0, 4)}`}</button>` : bars && html`<span class="note flush">Tap the chart to read it.</span>`}</div></div>`
      : html`<p class="chart-empty pad-x">Nothing recorded in this period.</p>`}</section>
    <${Sec} title="Year by year" note=${`Averages for each year. Tap one to see it.`}>${ys.map((y, i) => { const was = ys[i + 1], d = was && y.v - was.v, near = was && Math.abs(d) < Math.abs(was.v) * .005; return html`<button key=${y.y} class=${'lift' + (r.slice(0, 4) === y.y ? ' on' : '')} aria-pressed=${r.slice(0, 4) === y.y} onClick=${() => { to(y.y); scrollTo({ top: 0, behavior: 'smooth' }); }}><span class="lift-t"><span>${y.y}</span><span class="num"><b>${show(k, y.v)}</b></span></span>${bars && html`<${Meter} v=${y.v / top} label=${show(k, y.v)} />`}<small class="yrs-s">${`${count(y.n)}${was ? near ? `, about the same as ${was.y}` : `, ${show(k, Math.abs(d))} ${d > 0 ? 'more' : 'less'} than ${was.y}` : ''}`}</small></button>`; })}</${Sec}>
    ${note && html`<p class="note pad-x mt">${note}</p>`}
    <div class="pad"><button class="btn" onClick=${() => go('devices')}><${Icon} n="watch" />Bring in more history</button></div></main>`;
}
