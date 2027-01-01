// What the coach says after a run: how each part went against the pace it asked for, and when a plan's paces should move.
import { html, useState, Icon, Sec, toast, go } from '../ui/kit.js';
import { S, savePlan, clone } from '../lib/store.js';
import { today, clock, fLong, daysBetween } from '../lib/dates.js';
import { review, newPaces, nextRun } from '../lib/runcoach.js';
import { pacesFrom, tested, paceName } from '../lib/events.js';
import { useWidth } from '../ui/charts.js';
import { COL } from '../ui/viz.js';
const HUE = { 1: COL.orange, 0: COL.green, [-1]: COL.blue }, WORD = { 1: 'quicker than asked', 0: 'on pace', [-1]: 'slower than asked' };
/** Every hard part as a dot, against the band of pace it was meant to sit in. Quicker is higher. */
export function OnPace({ l }) {
  const [ref, W] = useWidth(), [at, set] = useState(null), H = 148, L = 8, R = 8, T = 14, B = 22, off = x => x.went ? (x.p[0] + x.p[1]) / 2 - x.v : Math.max(-half(x), Math.min(half(x), (x.p[0] + x.p[1]) / 2 - x.v)), half = x => (x.p[1] - x.p[0]) / 2, lim = Math.min(60, Math.max(16, ...l.map(x => Math.abs(off(x)) * 1.1), ...l.map(x => half(x) * 2))), mid = T + (H - T - B) / 2, Y = v => mid - Math.max(-lim, Math.min(lim, v)) / lim * (H - T - B) / 2, step = (W - L - R) / l.length, X = i => L + step * (i + .5), x = l[at];
  const pick = e => { const r = e.currentTarget.getBoundingClientRect(); set(Math.max(0, Math.min(l.length - 1, Math.floor((e.clientX - r.left - L) / step)))); };
  return html`<div class="chart onp" ref=${ref}><p class="readout">${x ? html`<b>${clock(x.v)}</b> a kilometre, ${WORD[x.went]}. Target ${clock(x.p[0])} to ${clock(x.p[1])}` : html`<span>Each dot is one part, and the band is the pace asked for. Tap one to read it.</span>`}</p>
    <svg width=${W} height=${H} tabindex="0" role="img" aria-label=${l.map((q, i) => `Part ${i + 1}, ${clock(q.v)} a kilometre, ${WORD[q.went]}`).join('. ')} onPointerDown=${pick} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && pick(e)} onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); set(a => Math.max(0, Math.min(l.length - 1, (a ?? (d > 0 ? -1 : l.length)) + d))); } }}>
      ${l.map((q, i) => html`<rect key=${'b' + i} x=${L + step * i} width=${step + .5} y=${Y(half(q))} height=${Y(-half(q)) - Y(half(q))} fill="var(--s2)" />`)}
      ${l.map((q, i) => { const y = Y(off(q)), edge = q.went > 0 ? Y(half(q)) : Y(-half(q)); return html`<g key=${i}>${q.went !== 0 && html`<line x1=${X(i)} x2=${X(i)} y1=${edge} y2=${y} stroke=${HUE[q.went]} stroke-width="2" />`}<circle cx=${X(i)} cy=${y} r=${i === at ? 9 : Math.min(7, step / 3)} fill=${HUE[q.went]} stroke="var(--bg)" stroke-width="2" />${(l.length < 13 || !(i % 2)) && html`<text class="tick" x=${X(i)} y=${H - 5} text-anchor="middle">${i + 1}</text>`}</g>`; })}</svg>
    <p class="onp-k"><span><i style=${`background:${COL.orange}`}></i>Quicker, above</span><span><i style=${`background:${COL.green}`}></i>On pace</span><span><i style=${`background:${COL.blue}`}></i>Slower, below</span></p></div>`;
}
/** The coach's view of one run. short is for the Running page, where the chart stays on the run's own page. */
export function RunCoach({ w, done, short }) {
  const r = review(w, S); if (!r) return null; const hard = r.parts.filter(x => (x.k === 'F' || x.k === 'S') && x.went != null), now = today(), n = done || short ? null : nextRun(S, now);
  const body = html`<h3>${r.title}</h3><p>${r.text}</p>${hard.length > 1 && !short && html`<${OnPace} l=${hard} />`}<p class="rc-n"><${Icon} n=${r.sort === 'good' ? 'check' : 'info'} s="20" /><span>${r.next}</span></p>`;
  if (short) return html`<button class=${`card rcoach ${r.sort}`} onClick=${() => go('workout/' + w.id)}>${body}</button>`;
  return html`<${Sec} title="From your coach"><div class=${`pad-x rcoach ${r.sort}`}>${body}${n && n.date > w.date && html`<button class="btn" onClick=${() => go(`plan/${n.pid}/${n.w}/${n.d}`)}>Next: ${n.name}, ${daysBetween(now, n.date) === 0 ? 'today' : daysBetween(now, n.date) === 1 ? 'tomorrow' : fLong(n.date).split(' ')[0]}</button>`}</div></${Sec}>`;
}
/** Offered when two hard sessions agree that a plan's paces no longer fit. */
export function PaceMove({ p }) {
  const now = today(); if (!p?.on || tested(p, S.workouts)) return null; const r = newPaces(S, p, now); if (!r) return null; const a = pacesFrom(r.was), b = pacesFrom(r.t5), put = (o, say) => { const was = clone(p); savePlan({ ...clone(p), opts: { ...p.opts, ...o, t5at: now } }); toast(say, { action: 'Undo', run: () => savePlan(was) }); };
  return html`<section class="card npace"><h2>${r.dir > 0 ? 'You are ready for quicker paces' : 'Time to ease your paces'}</h2><p class="mut">${r.why}</p><div class="kinds">${['E', 'S', 'F'].map(k => html`<div class="kindrow" key=${k}><i class=${'k' + k}></i><b>${paceName(k, 'run')[0].replace(' run', '')}</b><small>${clock(a[k][0])} to ${clock(a[k][1])} becomes <strong>${clock(b[k][0])} to ${clock(b[k][1])}</strong></small></div>`)}</div>
    <div class="two-a"><button class="btn primary" onClick=${() => put({ t5: r.t5 }, `Paces set from a ${clock(r.t5)} 5 km`)}>Use these paces</button><button class="btn" onClick=${() => put({}, 'Paces left as they were')}>Leave them</button></div></section>`;
}
