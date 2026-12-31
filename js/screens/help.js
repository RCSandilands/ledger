// The help guide: type a question, or browse by area. Each answer is a few steps and a button that goes to the place itself.
import { html, useState, useEffect, Icon, Sec, Fold, Head, Empty, go } from '../ui/kit.js';
import { SearchBox } from './picker.js';
import { HELP, GROUPS, findHelp } from '../lib/help.js';
import { demo } from '../lib/demo.js';
import { openTour } from './tour.js';
const COMMON = ['workout', 'food', 'plan', 'samsung', 'backup'];
const of = id => HELP.find(h => h[0] === id);
/** A step, with the names of buttons in bold. */
const Step = ({ t }) => html`<li>${t.split('*').map((s, i) => i % 2 ? html`<b>${s}</b>` : s)}</li>`;
export const HelpRow = ({ h, sub }) => html`<button class="pick" onClick=${() => go('help/' + h[0])}><span class="lk"><${Icon} n=${h[2]} /></span><span class="grow"><span>${h[3]}</span>${sub && html`<small>${h[1]}</small>`}</span><${Icon} n="next" s="18" /></button>`;
let keep = '';
export function Help({ id }) {
  const [q, setQ] = useState(keep), t = q.trim(), h = id && of(id); keep = q; useEffect(() => () => { if (!location.hash.startsWith('#/help')) keep = ''; }, []);
  if (id && !h) return html`<main><${Head} back="help" title="Help guide" /><${Empty} title="That answer has moved" body="Search the guide, or browse it by area." action="Open the guide" run=${() => go('help')} /></main>`;
  if (h) { const more = HELP.filter(x => x[1] === h[1] && x !== h).slice(0, 4);
    return html`<main><${Head} back="help" title=${h[3]} sub=${h[1]} /><ol class="method helps">${h[5].map(s => html`<${Step} key=${s} t=${s} />`)}</ol>
      ${h[6].length > 0 && html`<div class="pad stack">${h[6].map(([r, n], i) => html`<button class=${'btn' + (i ? '' : ' primary')} onClick=${() => go(r)}>${n}</button>`)}</div>`}
      <${Sec} title="Also useful">${more.map(x => html`<${HelpRow} key=${x[0]} h=${x} />`)}<div class="pad"><button class="btn" onClick=${() => go('help')}><${Icon} n="search" s="20" />Search the help guide</button></div></${Sec}></main>`; }
  const found = t ? findHelp(t) : [];
  return html`<main><${Head} back="settings" title="Help guide" sub=${`${HELP.length} short answers`} /><div class="pad-x"><${SearchBox} q=${q} set=${setQ} ph="What do you want to do?" /></div>
    ${t ? html`<div class="mt10" role="status"><p class="vh">${`${found.length} answers`}</p>${found.map(x => html`<${HelpRow} key=${x[0]} h=${x} sub />`)}${!found.length && html`<p class="note pad">No answer matches. Try one or two plain words, such as rest, barcode or backup.</p>`}</div>`
    : html`<${Sec} title="Asked most">${COMMON.map(x => html`<${HelpRow} key=${x} h=${of(x)} />`)}</${Sec}><${Sec} title="Browse">${GROUPS.map(g => { const l = HELP.filter(x => x[1] === g); return html`<${Fold} key=${g} title=${g} sub=${`${l.length} answers`}>${l.map(x => html`<${HelpRow} key=${x[0]} h=${x} />`)}</${Fold}>`; })}</${Sec}>
      ${!demo && html`<${Sec} title="Rather be shown?" note="The real app on a made-up log. Nothing of yours is touched."><div class="pad-x"><button class="btn" onClick=${openTour}><${Icon} n="play" s="20" />Take the tour</button></div></${Sec}>`}<div class="pad"></div>`}</main>`;
}
