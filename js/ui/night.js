// Pictures of sleep: the stages of one night, and when many nights began and ended.
import { html, useState } from './kit.js';
import { useWidth } from './charts.js';
import { useGrow } from './viz.js';
import { STAGES } from '../lib/watch.js';
import { clockOf, span } from '../lib/sleep.js';
/** Awake, REM, light, deep: one hue that deepens with sleep. Each has its own lane too, so colour is never the only sign. */
export const SHADE = ['#A3B5AD', '#CFC9FA', '#9085E9', '#6655CC'];
/** The stages of a night on four lanes. Run a finger along it to read the time and the stage. */
export function Hypno({ night }) {
  const [ref, W] = useWidth(), [at, setAt] = useState(null), g = useGrow(700), sg = night.sg, total = night.off - night.on, L = 50, R = 8, lane = 34, H = lane * 4 + 26, X = m => L + m / total * (W - L - R), seg = at == null ? null : sg.find(([, a, l]) => at >= a && at < a + l) || sg.at(-1);
  const pick = e => { const b = ref.current.getBoundingClientRect(); setAt(Math.max(0, Math.min(total - 1, (e.clientX - b.left - L) / (W - L - R) * total))); }, hours = [], first = Math.ceil(night.on / 60) * 60, every = total > 9 * 60 || W < 340 ? 120 : 60; for (let m = first; m <= night.off; m += every) hours.push(m);
  return html`<div class="hyp pad-x"><p class="colsay">${seg ? html`<b>${clockOf(night.on + at)}</b> ${STAGES[seg[0]]} for ${span(seg[2])}` : html`<span>Drag along the night to read it</span>`}</p><div ref=${ref}><svg width=${W} height=${H} tabindex="0" role="img" aria-label=${`Stages from ${clockOf(night.on)} to ${clockOf(night.off)}. ${STAGES.map((s, k) => `${s} ${span(night.st[k])}`).join(', ')}.`} onPointerDown=${pick} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && pick(e)} onPointerLeave=${() => setAt(null)} onBlur=${() => setAt(null)} onKeyDown=${e => { const d = { ArrowLeft: -10, ArrowRight: 10 }[e.key]; if (d) { e.preventDefault(); setAt(a => Math.max(0, Math.min(total - 1, (a ?? 0) + d))); } }}>
    ${STAGES.map((s, k) => html`<g key=${s}><text class="tick" x="0" y=${k * lane + 20}>${s}</text><line class="grid" x1=${L} x2=${W - R} y1=${(k + 1) * lane} y2=${(k + 1) * lane} /></g>`)}${hours.map(m => html`<g key=${m}><line class="grid" x1=${X(m - night.on)} x2=${X(m - night.on)} y1="0" y2=${lane * 4} />${X(m - night.on) < W - 14 && X(m - night.on) > L + 6 && html`<text class="tick" x=${Math.max(L + 14, Math.min(W - 16, X(m - night.on)))} y=${H - 6} text-anchor="middle">${clockOf(m)}</text>`}</g>`)}
    ${sg.slice(1).map(([k, a], i) => { const p = sg[i][0]; return html`<line key=${'j' + i} class="hypj" x1=${X(a)} x2=${X(a)} y1=${Math.min(p, k) * lane + lane / 2} y2=${Math.max(p, k) * lane + lane / 2} />`; })}
    ${sg.map(([k, a, l], i) => a / total <= g && html`<rect key=${i} class=${seg && seg !== sg[i] ? 'faint' : ''} x=${X(a)} y=${k * lane + 6} width=${Math.max(2, X(a + l) - X(a))} height=${lane - 12} rx=${Math.min(5, Math.max(1, (X(a + l) - X(a)) / 2))} fill=${SHADE[k]} />`)}
    ${at != null && html`<line class="cross" x1=${X(at)} x2=${X(at)} y1="0" y2=${lane * 4} />`}</svg></div></div>`;
}
/** Each night as a bar from bedtime down to waking. rows: {date, d} */
export function NightBars({ rows, at, onPick, bed, wake }) {
  const [ref, W] = useWidth(), g = useGrow(700), N = rows.filter(r => r.d?.night).map(r => r.d.night), lo = Math.floor(Math.min(...N.map(n => n.on)) / 120) * 120, hi = Math.ceil(Math.max(...N.map(n => n.off)) / 120) * 120, L = 44, H = 214, B = 20, w = (W - L) / rows.length, Y = m => 6 + (m - lo) / (hi - lo) * (H - B - 12), step = hi - lo > 960 ? 240 : 120, ticks = []; for (let m = lo; m <= hi; m += step) ticks.push(m);
  const pick = e => { const b = ref.current.getBoundingClientRect(), i = Math.floor((e.clientX - b.left - L) / w); if (i >= 0 && i < rows.length && i !== at) onPick(i); }, every = rows.length <= 14 ? 2 : rows.length <= 31 ? 5 : 15;
  return html`<div ref=${ref} class="nb"><svg width=${W} height=${H} tabindex="0" role="img" aria-label=${`Bedtime to waking for ${N.length} nights. Usually ${clockOf(bed)} to ${clockOf(wake)}.`} onPointerDown=${pick} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && pick(e)} onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); onPick(Math.max(0, Math.min(rows.length - 1, (at ?? rows.length) + d))); } }}>
    ${ticks.map(m => html`<g key=${m}><line class="grid" x1=${L} x2=${W} y1=${Y(m)} y2=${Y(m)} /><text class="tick" x=${L - 8} y=${Y(m) + 4} text-anchor="end">${clockOf(m)}</text></g>`)}
    ${rows.map((r, i) => { const n = r.d?.night, x = L + i * w; return html`<g key=${r.date}>${i === at && html`<rect x=${x} y="0" width=${w} height=${H - B} fill="var(--veil)" rx="4" />`}${n && html`<rect x=${x + Math.max(.5, w * .16)} width=${Math.max(1.5, w * .68)} y=${Y(n.on)} height=${Math.max(3, (Y(n.off) - Y(n.on)) * g)} rx=${Math.min(5, w * .3)} fill="#9085E9" opacity=${at == null || i === at ? 1 : .55} />`}${(i % every === (rows.length - 1) % every || i === at) && html`<text class="tick" x=${x + w / 2} y=${H - 4} text-anchor="middle">${+r.date.slice(8)}</text>`}</g>`; })}
    ${[bed, wake].map(m => html`<line class="refgoal nbl" x1=${L} x2=${W} y1=${Y(m)} y2=${Y(m)} />`)}</svg><p class="note">Dashed lines are your usual bedtime and wake time.</p></div>`;
}
