// Plays everything on record from the first month to this one, and stops for the big moments.
import { WellTabs } from '../ui/areas.js';
import { html, useMemo, useStore, Head, Sec, Icon, Empty, go } from '../ui/kit.js';
import { S, exMap, index } from '../lib/store.js';
import { today, fMonth, fMonthShort } from '../lib/dates.js';
import { timeline } from '../lib/story.js';
import { useWidth } from '../ui/charts.js';
import { AREA } from '../ui/viz.js';
import { Roll, usePlay } from '../ui/motion.js';
import { show } from './years.js';
const HUE = { kg: AREA.kg, sleep: AREA.sleep, steps: AREA.steps, str: AREA.train }, say = (k, v) => k === 'str' ? `${v}%` : show(k, v);
let memo = { v: -1 }; export const lineOf = now => { if (memo.v !== S.v || memo.now !== now) memo = { v: S.v, now, t: timeline(S, exMap(), index(), now) }; return memo.t; };
function Lane({ l, i, W, n }) {
  const has = l.v.filter(v => v != null), lo = Math.min(...has), hi = Math.max(...has), H = 58, X = j => 4 + j / (n - 1) * (W - 8), Y = v => 6 + (hi === lo ? .5 : (hi - v) / (hi - lo)) * (H - 12), path = to => { let d = '', up = true; for (let j = 0; j <= to; j++) { const v = l.v[j]; if (v == null) { up = true; continue; } d += `${up ? 'M' : 'L'}${X(j).toFixed(1)} ${Y(v).toFixed(1)}`; up = false; } return d; };
  let at = i; while (at >= 0 && l.v[at] == null) at--; const old = i - at > 2, v = at < 0 ? null : l.v[at];
  return html`<div class="slane"><p><span>${l.name}</span><b class=${old ? 'mut' : ''}>${v == null ? html`<small>Not started</small>` : html`<${Roll} t=${say(l.k, v)} />`}</b></p><svg width=${W} height=${H} aria-hidden="true"><path d=${path(n - 1)} class="slane-g" /><path d=${path(i)} fill="none" stroke=${HUE[l.k]} stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />${v != null && !old && html`<circle cx=${X(at)} cy=${Y(v)} r="5.5" fill=${HUE[l.k]} stroke="var(--bg)" stroke-width="2" />`}</svg></div>`;
}
export function Story() {
  useStore(); const now = today(), t = lineOf(now), n = t?.ms.length || 2, [ref, W] = useWidth(), each = Math.max(70, Math.min(420, 13000 / n)), p = usePlay(n, i => t?.at.has(t.ms[i]) ? 2100 : each), m = t?.ms[p.i], hit = t?.at.get(m), past = t ? t.ms.slice(0, p.i + 1).filter(x => t.at.has(x)).length : 0, stops = useMemo(() => t ? [...t.at].sort((a, b) => a[0] < b[0] ? -1 : 1) : [], [t]);
  if (!t || !t.lanes.length) return html`<main><div ref=${ref}></div><${Head} back="years" title="Your story so far" /><${Empty} title="It needs a few months" body="Once there are three months of training, sleep, steps or weight, you can play them back here." action="Bring in watch data" run=${() => go('devices')} /></main>`;
  const mean = l => { const v = l.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  return html`<main><${Head} back="years" title="Your story so far" sub=${`${fMonthShort(t.ms[0] + '-01')} to ${fMonthShort(t.ms.at(-1) + '-01')}`} /><${WellTabs} at="years" />
    <div class="pad-x stry" ref=${ref}><div class="stry-h"><button class="playbtn" aria-label=${p.on ? 'Pause' : 'Play from the start'} onClick=${p.toggle}><${Icon} n=${p.on ? 'pause' : 'play'} /></button><div class="grow"><b><${Roll} t=${fMonth(m + '-01')} /></b><span aria-hidden="true">${past ? `${past} of ${stops.length} big moments` : 'The very start'}</span></div></div>
      <input class="stry-r" type="range" min="0" max=${n - 1} value=${p.i} aria-label="Month" aria-valuetext=${fMonth(m + '-01')} onInput=${e => p.pick(+e.target.value)} />
      <div class="stry-m" aria-live="polite">${hit ? html`<div key=${m} class="moment"><${Icon} n="star" s="24" /><span><b>${hit.title}</b><small>${hit.sub}</small></span></div>` : html`<p class="mut">${p.on ? '' : p.at == null ? 'Press play, or slide along the months.' : 'Nothing marked this month.'}</p>`}</div>
      ${t.lanes.map(l => html`<${Lane} key=${l.k} l=${l} i=${p.i} W=${W} n=${n} />`)}${t.lanes.some(l => l.k === 'str') && html`<p class="note flush">Strength is your main lifts, as a share of the best you have done.</p>`}</div>
    <${Sec} title="Then and now" note="Your first three months of each, beside your latest three."><div class="pad-x then">${t.lanes.map(l => { const i = l.v.findIndex(v => v != null), j = l.v.findLastIndex(v => v != null), a = mean(l.v.slice(i, i + 3)), b = mean(l.v.slice(Math.max(0, j - 2), j + 1)); return html`<div key=${l.k}><span>${l.name}</span><b>${say(l.k, l.k === 'str' ? Math.round(a) : a)}</b><i aria-hidden="true"><${Icon} n="next" s="16" /></i><b>${say(l.k, l.k === 'str' ? Math.round(b) : b)}</b></div>`; })}</div></${Sec}>
    ${stops.length > 0 && html`<${Sec} title="The moments"><div class="tline far">${stops.map(([k, x]) => html`<button key=${k} onClick=${() => { p.pick(t.ms.indexOf(k)); scrollTo({ top: 0, behavior: 'smooth' }); }}><span class="num">${fMonthShort(k + '-01')}</span><span class="grow"><b>${x.title}</b><small>${x.sub}</small></span></button>`)}</div></${Sec}>`}</main>`;
}
export function StoryCard() { const t = lineOf(today()); if (!t?.lanes.length || t.ms.length < 6) return null; const y = Math.floor(t.ms.length / 12); return html`<button class="yearcard" onClick=${() => go('story')}><span><b>Your story so far</b><span>${y ? `${y === 1 ? 'A year' : `${y} years`} and counting` : `${t.ms.length} months`}, played back with the big moments</span></span><i><${Icon} n="play" /></i></button>`; }
