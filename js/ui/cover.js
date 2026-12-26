// The big pictures on plans and sessions, and the cards built around them.
import { html, Icon, openSheet, closeSheet } from './kit.js';
import { S } from '../lib/store.js';
import { COVERS, ACROSS, coverAt } from '../lib/covers.js';
import { COL } from './viz.js';
import { small } from './demo.js';
import { sheetUrl } from './tint.js';
const DOWN = Math.ceil(COVERS.length / ACROSS), HUES = ['gold', 'blue', 'green', 'violet', 'orange', 'pink'];
/** Each session of a plan keeps one colour wherever it shows. */
export const tint = d => COL[HUES[d % HUES.length]];
/** The athlete doing an exercise, as large as the box it is in. Falls back to the small picture, enlarged. */
export const Cover = ({ x, cls = '' }) => { if (!x) return html`<span class=${'cover ' + cls} aria-hidden="true"></span>`; const i = coverAt(x), st = i < 0 ? small(x) : `background-image:url(${sheetUrl('cover')});background-size:${ACROSS * 100}% ${DOWN * 100}%;background-position:${i % ACROSS / (ACROSS - 1) * 100}% ${Math.floor(i / ACROSS) / (DOWN - 1) * 100}%`; return html`<span class=${'cover ' + cls} aria-hidden="true" style=${st}></span>`; };
/** A session as a picture card. */
export const SessCard = ({ x, title, sub, small: s, done, off, cur, c, onClick, onPlay, children }) => html`<div class=${'scw' + (off ? ' off' : '') + (onPlay ? ' go' : '')} style=${`--c:${c}`}><button class=${'sess sc' + (cur ? ' cur' : '')} onClick=${onClick}><${Cover} x=${x} /><span class="sc-t">${s && html`<small>${s}</small>`}<b>${title}</b><small>${sub}</small></span>${children && html`<span class="sc-x">${children}</span>`}${done && html`<span class="sc-d"><${Icon} n="check" s="20" /></span>`}</button>${onPlay && html`<button class="playb" aria-label=${`Start ${title}`} onClick=${onPlay}><${Icon} n="play" s="22" /></button>`}</div>`;
const Ring = ({ v }) => { const r = 25, L = 2 * Math.PI * r; return html`<span class="pring" role="img" aria-label=${`${Math.round(v * 100)}% done`}><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r=${r} />${v > 0 && html`<circle class="v" cx="30" cy="30" r=${r} stroke-dasharray=${`${Math.min(1, v) * L} ${L}`} transform="rotate(-90 30 30)" />`}</svg><b>${Math.round(v * 100)}%</b></span>`; };
/** The top of a plan: how far through it is, and what comes next. next: { x, when, name, sub, go, play } */
export const PlanCover = ({ x, c, v, state, big, sub, onSwap, next }) => html`<section class="pcov" style=${`--c:${c}`}><div class="pcov-t"><div class="pcov-w"><small>${state}</small><b>${big}</b><span>${sub}</span><div class="pcov-r"><${Ring} v=${v} />${onSwap && html`<button class="btn sm" onClick=${onSwap}><${Icon} n="swap" s="20" />Switch plan</button>`}</div></div><${Cover} x=${x} /></div>
  ${next && html`<div class="pnext"><button class="pnext-b" onClick=${next.go}><${Cover} x=${next.x} /><span class="grow"><small>${next.when}</small><b>${next.name}</b><small>${next.sub}</small></span></button><button class="playb" aria-label=${`Start ${next.name}`} onClick=${next.play}><${Icon} n="play" s="22" /></button></div>`}</section>`;
/** Steps through the weeks, with a list behind the middle for bigger jumps. */
export const WeekStep = ({ w, weeks, on, sub, of }) => html`<div class="wstep"><button class="iconbtn" aria-label="Week before" disabled=${w <= 0} onClick=${() => on(w - 1)}><${Icon} n="back" /></button><button class="wstep-m" onClick=${() => openSheet(() => html`<div class="pad"><h2>Go to week</h2><div class="wgrid">${Array.from({ length: weeks }, (_, i) => html`<button aria-pressed=${i === w} onClick=${() => closeSheet(() => on(i))}><b>${i + 1}</b>${of && html`<small>${of(i)}</small>`}</button>`)}</div></div>`, { label: 'Go to week' })}><b aria-live="polite">Week ${w + 1}</b>${sub && html`<small>${sub}</small>`}</button><button class="iconbtn" aria-label="Week after" disabled=${w >= weeks - 1} onClick=${() => on(w + 1)}><${Icon} n="next" /></button></div>`;
export const RestCard = ({ onAdd }) => html`<button class="restc" onClick=${onAdd}><span class="restc-i"><${Icon} n="moon" s="24" /></span><span class="grow"><b>Rest day</b><small>Take it easy, or add something light</small></span><${Icon} n="plus" s="20" /></button>`;
/** The heading of a block of exercises. */
export const Band = ({ kind, t, s, right }) => html`<header class=${'band b-' + kind}><span class="grow"><h2>${t}</h2><small>${s}</small></span>${right && html`<span class="band-r">${right}</span>`}</header>`;
