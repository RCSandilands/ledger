// How hard a workout felt: five words, and a press again to take it back.
import { html } from '../ui/kit.js';
import { saveWorkout } from '../lib/store.js';
import { EFFORT } from '../lib/felt.js';
/** Bars that rise, with as many lit as it was hard. */
const Bars = ({ v }) => html`<svg class="eff" viewBox="0 0 34 22" width="34" height="22" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => html`<rect key=${i} class=${i <= v ? 'on' : ''} x=${(i - 1) * 7} y=${18.5 - i * 3.5} width="5" height=${3.5 + i * 3.5} rx="1.6" />`)}</svg>`;
export function Effort({ w }) {
  const v = w.felt || 0, put = n => { const { felt, ...x } = w; saveWorkout(n === v ? x : { ...x, felt: n }); };
  return html`<div class="well effw"><span class="well-h"><${Bars} v=${v} /><b class="grow">How hard was it?</b></span><div class="moods" role="group" aria-label="How hard it was">${EFFORT.map(([n, t]) => html`<button key=${n} aria-pressed=${v === n} onClick=${() => put(n)}>${t}</button>`)}</div>${v > 0 && html`<p class="note flush effs">${EFFORT[v - 1][2]}.</p>`}</div>`;
}
