// A year of nights as a landscape. Each ridge is a week, from six in the evening to midday.
import { WellTabs } from '../ui/areas.js';
import { html, useState, useMemo, useStore, Head, Chips, Empty, Icon, go } from '../ui/kit.js';
import { S } from '../lib/store.js';
import { today, fDayMonth, fWeekday, fMonthShort } from '../lib/dates.js';
import { clockOf, span } from '../lib/sleep.js';
import { useWidth } from '../ui/charts.js';
import { weeks, nightYears, FROM, TO, STEP, N } from '../lib/ridges.js';
import { plural } from './plan.js';
export function Landscape({ y }) {
  useStore(); const now = today(), ys = nightYears(S.days), year = ys.includes(y) ? y : ys[0], list = useMemo(() => year ? weeks(S.days, year, now) : [], [year, S.v, now]), [ref, W] = useWidth(), [at, setAt] = useState(null), [open, setOpen] = useState(null);
  const gap = 11, tall = 46, L = 34, T = tall + 4, H = T + list.length * gap + 26, X = i => L + i / (N - 1) * (W - L - 4), max = Math.max(.3, ...list.flatMap(w => w.v)), sel = open == null ? null : list[open];
  const late = list.filter(w => w.on != null).reduce((a, w) => !a || w.on > a.on ? w : a, null), best = list.filter(w => w.list.length >= 4).reduce((a, w) => !a || w.hours > a.hours ? w : a, null), i = e => { const b = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(list.length - 1, Math.round((e.clientY - b.top - T + 6) / gap))); };
  const shape = (w, j) => { const base = T + j * gap, l = w.v.map((v, k) => `${X(k).toFixed(1)} ${(base - v / max * tall).toFixed(1)}`); return { line: 'M' + l.join('L'), fill: `M${X(0)} ${base}L${l.join('L')}L${X(N - 1)} ${base}Z` }; };
  if (!ys.length) return html`<main><div ref=${ref}></div><${Head} back="sleep" title="A year of nights" /><${WellTabs} at="sleep" /><${Empty} title="No bedtimes yet" body="This picture needs the times you fell asleep and woke. A watch records both." action="Bring in watch data" run=${() => go('devices')} /></main>`;
  let month = ''; return html`<main><${Head} back="sleep" title="A year of nights" sub="Each ridge is a week. Higher means more sleep, and deeper" /><${WellTabs} at="sleep" />
    ${ys.length > 1 && html`<${Chips} label="Year" value=${year} onChange=${v => { setOpen(null); location.replace('#/landscape/' + v); }} options=${ys.map(v => [v, v])} />`}
    <div class="pad-x land" ref=${ref}><p class="colsay" aria-live="polite">${sel ? sel.list.length ? html`<b>${span(sel.hours * 60)}</b> <span>a night, week of ${fDayMonth(sel.from)}</span>` : html`<span>${`Nothing recorded in the week of ${fDayMonth(sel.from)}`}</span>` : html`<span>Tap a ridge to see its nights</span>`}</p>
      <svg key=${year} width=${W} height=${H} tabindex="0" role="slider" aria-label=${`Weeks of ${year}`} aria-valuemin="1" aria-valuemax=${list.length} aria-valuenow=${(open ?? 0) + 1} aria-valuetext=${sel ? `Week of ${fDayMonth(sel.from)}, ${sel.hours ? `${span(sel.hours * 60)} a night` : 'nothing recorded'}` : 'None chosen'} onClick=${e => setOpen(i(e))} onKeyDown=${e => { const k = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); setOpen(o => Math.max(0, Math.min(list.length - 1, (o ?? -1) + k))); } }}>
        ${[-120, 0, 120, 240, 360, 480, 600].map(m => { const x = X((m - FROM) / STEP); return html`<g key=${m}><line class="grid" x1=${x} x2=${x} y1=${T - 30} y2=${H - 22} />${m % 240 === 0 && html`<text class="tick" x=${x} y=${H - 5} text-anchor="middle">${clockOf(m)}</text>`}</g>`; })}
        ${list.map((w, j) => { const s = shape(w, j), m = w.from.slice(0, 4) < year ? year + '-01' : w.from.slice(0, 7), say = m !== month; month = m; return html`<g key=${w.from} class=${'ridge' + (open === j ? ' on' : open != null ? ' off' : '')} style=${`--i:${j}`}>${w.list.length > 0 && html`<path class="ridge-f" d=${s.fill} /><path class="ridge-l" d=${s.line} />`}${say && html`<text class="tick" x="0" y=${T + j * gap + 3}>${fMonthShort(m + '-01').slice(0, 3)}</text>`}</g>`; })}</svg></div>
    ${sel?.list.length > 0 && html`<div class="tline landsel">${sel.list.map(({ date, d }) => html`<button key=${date} onClick=${() => go('sleep/' + date)}><span class="num">${fWeekday(date)}</span><span class="grow"><b>${span(d.sleep * 60)}</b><small>${`${clockOf(d.night.on)} to ${clockOf(d.night.off)}`}</small></span><${Icon} n="next" s="18" /></button>`)}</div>`}
    ${!sel && best && late && html`<div class="pad-x facts2"><div><b>${fDayMonth(best.from)}</b><small>${`Your longest week of sleep, ${span(best.hours * 60)} a night`}</small></div><div><b>${fDayMonth(late.from)}</b><small>${`Your latest week, asleep around ${clockOf(late.on)}`}</small></div></div>`}
    <p class="note pad-x mt">${`${plural(list.reduce((a, w) => a + w.list.length, 0), 'night')} with times in ${year}. A gap means your watch was off or the night was typed in without times.`}</p></main>`;
}
