import { html, useState } from './kit.js';
import { BODY } from './body-data.js';
import { MUSCLES } from '../lib/muscles.js';
import { S } from '../lib/store.js';
/** `lit` lists muscles in the order they should light up, one by one.
    levels: { muscle: 0..1 }. Darker to brighter in one hue; 0 is the bare figure. */
export function Figure({ view, levels = {}, figure, onPick, picked, lit }) {
  const b = BODY[figure || S.profile?.figure || 'male'][view];
  return html`<svg class="fig" viewBox=${b.vb} role="img" aria-label=${`${view === 'front' ? 'Front' : 'Back'} of body. ${Object.entries(levels).filter(([k, v]) => v > 0 && b.parts[k]).map(([k]) => MUSCLES[k]).join(', ') || 'Nothing highlighted'}`}>
    ${Object.entries(b.parts).map(([k, d]) => {
      const m = MUSCLES[k], v = m ? levels[k] || 0 : 0;
      const fill = v > 0 ? `fill:color-mix(in oklab, var(--hot) ${Math.round(22 + 78 * Math.min(1, v))}%, var(--mus))` : '', slow = lit && v > 0;
      return html`<path key=${k} d=${d} class=${(m ? 'mus' : 'skin') + (picked === k ? ' picked' : '')} style=${slow ? '' : fill} onClick=${m && onPick ? () => onPick(k) : undefined} />${slow && html`<path key=${k + '-lit'} d=${d} class="mus lit" style=${`${fill};--i:${lit.indexOf(k)}`} />`}`;
    })}</svg>`;
}
export const BodyPair = p => html`<div class="pair"><${Figure} view="front" ...${p} /><${Figure} view="back" ...${p} /></div>`;
export const exerciseLevels = x => ({ ...Object.fromEntries(x.muscles.s.map(k => [k, .28])), ...Object.fromEntries(x.muscles.p.map(k => [k, 1])) });
export const Scale = ({ lo, hi }) => html`<div class="scale"><span>${lo}</span><i></i><span>${hi}</span></div>`;
