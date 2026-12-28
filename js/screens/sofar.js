// How the open workout is going: what has been done, set beside last time, and what is left.
import { html, useState, useStore, Icon, Sec, closeSheet, openSheet } from '../ui/kit.js';
import { S, index, exMap, ex } from '../lib/store.js';
import { soFar } from '../lib/session.js';
import { kg, many, setText } from '../lib/stats.js';
import { clock, ago } from '../lib/dates.js';
import { useWidth, niceTicks } from '../ui/charts.js';
import { Key } from '../ui/viz.js';
import { BodyPair } from '../ui/bodymap.js';
import { awardText } from './common.js';
import { RestBar, useTick } from './timer.js';

const big = v => Math.round(v).toLocaleString('en-GB'), amount = (m, v) => m === 'kg' ? `${big(v)} kg` : m === 'km' ? `${kg(v)} km` : m === 'sec' ? clock(v) : many(v, 'rep');
/** The running total, a step for each set. The dashed line is what the same exercises came to last time. */
function Climb({ r }) {
  const load = r.lifted > 0, pts = load ? r.line : r.line.map((p, i) => ({ ...p, v: i + 1 })), goal = load ? r.before : 0, end = pts.at(-1), [ref, W] = useWidth(), [at, setAt] = useState(null), H = 190, L = 54, R = 12, T = 12, B = 24, top = Math.max(end.v, goal), ticks = niceTicks(0, top, 3), hi = ticks.at(-1), span = Math.max(5, r.mins, end.min);
  const X = m => L + m / span * (W - L - R), Y = v => T + (hi - v) / hi * (H - T - B), stop = Math.max(r.mins, end.min), i = at ?? pts.length - 1, p = pts[i], say = v => load ? `${big(v)} kg` : many(v, 'set');
  const line = pts.reduce((d, q) => `${d}H${X(q.min).toFixed(1)}V${Y(q.v).toFixed(1)}`, `M${L} ${Y(0)}`) + `H${X(stop).toFixed(1)}`, near = e => { const m = (e.clientX - ref.current.getBoundingClientRect().left - L) / (W - L - R) * span; setAt(pts.reduce((a, q, k) => Math.abs(q.min - m) < Math.abs(pts[a].min - m) ? k : a, 0)); }, each = span > 60 ? 30 : span > 25 ? 15 : span > 10 ? 5 : 2;
  return html`<div class="chart" ref=${ref}><p class="climb-r"><b>${say(p.v)}</b><span>${at == null ? 'so far' : `${Math.round(p.min)} min in, after ${ex(p.ex).name}, ${p.t}`}</span></p>
    <svg width=${W} height=${H} tabindex="0" role="img" aria-label=${`Running total by minute: ${say(end.v)} after ${Math.round(end.min)} minutes.${goal ? ` The same exercises came to ${big(goal)} kg last time.` : ''} Use the arrow keys to read each set.`} onPointerDown=${near} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && near(e)} onPointerLeave=${() => setAt(null)} onBlur=${() => setAt(null)} onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setAt(Math.max(0, Math.min(pts.length - 1, i + d))); } }}>
      ${ticks.map(t => html`<g><line class="grid" x1=${L} x2=${W - R} y1=${Y(t)} y2=${Y(t)} /><text class="tick" x=${L - 7} y=${Y(t) + 4} text-anchor="end">${big(t)}</text></g>`)}${Array.from({ length: Math.floor(span / each) + 1 }, (_, k) => k * each).map(m => html`<text class="tick" x=${X(m)} y=${H - 5} text-anchor=${m ? X(m) > W - R - 20 ? 'end' : 'middle' : 'start'}>${m ? `${m} min` : '0'}</text>`)}
      <path class="area" d=${`${line}V${Y(0)}z`} />${goal > 0 && html`<line class="ln was" x1=${L} x2=${W - R} y1=${Y(goal)} y2=${Y(goal)} stroke-dasharray="5 5" />`}<path class="ln" d=${line} />${at != null && html`<line class="cross" x1=${X(p.min)} x2=${X(p.min)} y1=${T} y2=${H - B} />`}<circle class="dot" cx=${X(at == null ? stop : p.min)} cy=${Y(p.v)} r="5.5" /></svg>
    ${goal > 0 && html`<${Key} rows=${[['Today', 'var(--hot)'], [`Last time, ${big(goal)} kg in all`, 'var(--mut)', true]]} />`}</div>`;
}
/** One exercise, set by set: today solid, last time behind it in grey, sets still to do as an outline. */
function Row({ r }) {
  const n = Math.max(r.sets.length, r.was.length), hi = Math.max(...r.sets.map(s => s.v), ...r.was.map(s => s.v), 1), h = v => `height:${Math.max(4, v / hi * 100)}%`, left = r.sets.length - r.done;
  return html`<div class="sofr"><div class="sofr-t"><b>${r.x.name}</b><span class=${left ? 'mut' : 'okt'}>${left ? `${r.done} of ${r.sets.length} sets` : html`<${Icon} n="check" s="16" />${many(r.done, 'set')}`}</span></div>
    <div class="sofr-b" role="img" aria-label=${`Set by set. Today: ${r.sets.filter(s => s.done).map(s => s.t).join(', ') || 'none yet'}.${r.was.length ? ` Last time: ${r.was.map(s => s.t).join(', ')}.` : ''}`}>${Array.from({ length: n }, (_, i) => html`<span key=${i}>${r.was[i] && html`<i class="was" style=${h(r.was[i].v)}></i>`}${r.sets[i] && html`<i class=${r.sets[i].done ? 'did' : 'todo'} style=${h(r.sets[i].v)}></i>`}</span>`)}</div>
    <small>${r.done ? `${amount(r.m, r.now)} so far` : 'Not started'}${r.last ? `, ${amount(r.m, r.last)} ${ago(r.date)}` : ', first time'}</small></div>`;
}
export function SoFar({ finish }) {
  useStore(); useTick(10000); const w = S.active; if (!w) return null; const r = soFar(w, index(), exMap()), peak = Math.max(...Object.values(r.muscles), 1), lv = Object.fromEntries(Object.entries(r.muscles).filter(m => m[1] > 0).map(([k, v]) => [k, .25 + .75 * v / peak])), has = r.done > 0;
  return html`<div class="picker"><header class="head"><button class="iconbtn" aria-label="Close" onClick=${() => closeSheet()}><${Icon} n="x" /></button><div class="head-t"><h1>So far</h1></div></header>
    <div class="scroll" tabindex="0"><div class="pad facts2"><div><b>${r.done} of ${r.n}</b><small>sets done</small></div><div><b>${Math.round(r.mins)} min</b><small>${r.toGo ? `about ${r.toGo} min left at this pace` : 'since you started'}</small></div>${r.lifted > 0 && html`<div><b>${big(r.lifted)} kg</b><small>lifted${r.before ? `, ${big(r.before)} kg last time` : ''}</small></div>`}${r.reps > 0 && html`<div><b>${big(r.reps)}</b><small>reps</small></div>`}</div>
      ${!has && html`<p class="pad-x mut">Tick your first set and this page fills in as you go.</p>`}
      ${r.records.length > 0 && html`<${Sec} title=${r.records.length === 1 ? 'A new best' : `${r.records.length} new bests`}><div class="pad-x">${r.records.map(a => html`<p class="sorec"><${Icon} n="trophy" s="22" /><span><b>${a.x.name}</b> ${setText(a.set)}<small>${awardText(a)}</small></span></p>`)}</div></${Sec}>`}
      ${r.line.length > 1 && html`<${Sec} title=${r.lifted > 0 ? 'Weight lifted' : 'Sets done'}><div class="pad-x"><${Climb} r=${r} /></div></${Sec}>`}
      ${r.rows.length > 0 && html`<${Sec} title="Exercise by exercise"><div class="pad-x"><${Key} rows=${[['Today', 'var(--hot)'], ['Last time', 'color-mix(in oklab, var(--mut) 58%, var(--bg))']]} />${r.rows.map(x => html`<${Row} key=${x.e.id} r=${x} />`)}</div></${Sec}>`}
      ${has && html`<${Sec} title="Muscles worked"><div class="pad-x sofm"><${BodyPair} levels=${lv} /></div></${Sec}>`}<div class="gap"></div></div>
    <div class="foot"><button class=${'btn' + (r.left ? '' : ' primary')} onClick=${() => closeSheet(finish)}>Finish workout</button></div><${RestBar} /></div>`;
}
export const openSoFar = finish => openSheet(() => html`<${SoFar} finish=${finish} />`, { full: true, label: 'So far' });
