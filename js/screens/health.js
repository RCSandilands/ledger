// Sleep, energy, training and body side by side. Tap one to see what moved it, and how it has gone lately.
import { WellTabs } from '../ui/areas.js';
import { html, useState, useMemo, useStore, Icon, Head, Sec, go } from '../ui/kit.js';
import { S } from '../lib/store.js';
import { today, fDayMonth, fWeekday } from '../lib/dates.js';
import { span } from '../lib/sleep.js';
import { LB } from '../lib/well.js';
import { STATE } from '../lib/score.js';
import { SCORES, AIM, four, past, stands } from '../lib/scores.js';
import { Columns, COL, AREA } from '../ui/viz.js';
import { Dialet, Factors } from './factors.js';
const HUE = { sleep: AREA.sleep, energy: COL.orange, train: COL.gold, body: COL.blue }, NAME = Object.fromEntries(SCORES.map(([k, t]) => [k, t]));
const TO = { sleep: 'sleep', energy: 'ready', train: 'progress/overview', body: 'body' }, MORE = { sleep: 'your nights', energy: 'Recovery', train: 'training charts', body: 'body and scans' }, SOFT = { train: 'Room for more', body: 'Moving the other way' };
const WHAT = { sleep: 'Last night, against what is typical and your own goal.', energy: 'How much you are likely to have in you today.', train: 'Whether you are doing enough, of both kinds, and keeping it up.' };
const ring = v => v >= 65 ? 'var(--grn)' : v >= 40 ? '#BF9310' : '#D95926';
/** A small score, or an empty ring where there is nothing to go by. */
const Mini = ({ v }) => { const r = 27, C = 2 * Math.PI * r * .75; return html`<svg viewBox="0 0 68 62" aria-hidden="true"><g fill="none" stroke-width="7" stroke-linecap="round" transform="rotate(135 34 34)"><circle cx="34" cy="34" r=${r} stroke="var(--ring)" stroke-dasharray=${`${C} 999`} />${v != null && html`<circle cx="34" cy="34" r=${r} stroke=${ring(v)} stroke-dasharray=${`${C * Math.max(.02, v / 100)} 999`} />`}</g><text x="34" y="41" text-anchor="middle">${v ?? '?'}</text></svg>`; };
const shown = f => SCORES.filter(([k]) => !f[k]?.stop);
const heads = s => !s ? ['Nearly there', 'Two scores or more and this line tells you what stands out.'] : s.well ? [s.n === 4 ? 'All four are in good shape' : 'In good shape', 'Nothing here needs you to change anything today.'] : [`${s.name} is the one to look at`, `${s.part} held it back the most.`];
/** A change, in the units someone uses. */
const moved = p => { const st = S.profile.weightUnit === 'st' && p.k !== 'fat', a = Math.abs(p.d) * (st ? LB : 1), t = a.toFixed(1); return t === '0.0' ? 'Steady' : `${p.d > 0 ? 'Up' : 'Down'} ${t} ${p.k === 'fat' ? 'points' : st ? 'lb' : 'kg'}`; };
const say = (k, p) => k === 'sleep' ? p.k === 'timing' ? p.v < 5 ? 'On time' : `${span(p.v)} off` : span(p.v) : k === 'energy' ? p.show.sleep ? span(p.show.sleep * 60) : p.show.mins != null ? `${Math.round(p.show.mins)} min` : p.show.bpm ? `${p.show.bpm} bpm` : p.show.ms ? `${p.show.ms} ms` : STATE[p.show.load][0] : k === 'body' ? moved(p) : p.mins != null ? span(p.mins) : p.text;
const LACK = { fat: 'body fat', smm: 'muscle', kg: 'weight' };
/** What a score still needs, and the quickest way to give it that. */
function Needs({ k, x }) {
  const d = S.days[today()], [t, l] = k === 'sleep' ? ['There is no night for this morning yet. Your watch may still have to send it, or you can put it in yourself.', [['devices', 'Update from a watch'], ['wellbeing', 'Log it myself']]] : k === 'energy' ? [d?.sleep ? 'This needs a heart reading from last night and a week or so of nights to compare it with. A watch or ring worn to bed gives both.' : 'This needs last night’s sleep and a heart reading. A watch or ring worn to bed gives both.', [['devices', 'Connect a watch']]] : k === 'train' ? ['Log a workout, a run or a class in the next few weeks and this fills in.', [['train', 'Go to Train']]]
    : [`This follows where you are heading, so it needs three readings over two weeks or more of your weight and either fat or muscle. Still short of ${x.need.map(n => LACK[n]).join(' and ').replace(/^(.*) and (.*) and /, '$1, $2 and ')}.`, [['body', 'Add a reading']]];
  return html`<div class="pad-x hneed"><p>${t}</p><div class=${l.length > 1 ? 'two-a' : ''}>${l.map(([to, n], i) => html`<button key=${to} class=${'btn' + (i ? '' : ' primary')} onClick=${() => go(to)}>${n}</button>`)}</div></div>`;
}
function Lately({ k }) {
  const now = today(), l = useMemo(() => past(S, k, now), [S.v, k, now]), [at, set] = useState(null), has = l.filter(x => x.v != null); if (has.length < 2) return null;
  const c = l[at], avg = Math.round(has.reduce((a, x) => a + x.v, 0) / has.length), when = d => k === 'body' ? `Week to ${fDayMonth(d)}` : `${fWeekday(d)} ${fDayMonth(d)}`;
  return html`<div class="pad-x hpast"><h3>${k === 'body' ? 'The last 12 weeks' : 'The last two weeks'}</h3><p class="colsay">${c ? html`<b>${c.v ?? 'Nothing to go by'}</b> <span>${when(c.date)}</span>` : html`<b>${avg}</b> <span>on average. Tap one to read it</span>`}</p><${Columns} label=${`${NAME[k]} score, ${k === 'body' ? 'week by week' : 'day by day'}`} height=${96} top=${100} rows=${l.map(x => ({ v: x.v || 0, col: HUE[k], name: `${when(x.date)}, ${x.v ?? 'nothing to go by'}` }))} at=${at} onPick=${set} every=${k === 'body' ? 4 : 3} tick=${i => fDayMonth(l[i].date)} /></div>`;
}
let was = null;
export function Health({ tab }) {
  useStore(); const now = today(), f = useMemo(() => four(S, now), [S.v, now]), l = shown(f), s = stands(f), first = s?.k || l.find(([k]) => f[k]?.v != null)?.[0] || 'sleep', [pick, setPick] = useState(tab || was), k = l.some(x => x[0] === pick) ? pick : first, x = f[k], ok = x?.v != null, [big, small] = heads(s);
  return html`<main><${Head} back="wellbeing" title="Your health" sub="This morning" /><${WellTabs} at="health" />
    <section class="hhead"><h2>${big}</h2><p>${small}</p></section>
    <div class="h4" style=${`--n:${l.length}`} role="group" aria-label="Your scores">${l.map(([q, t]) => { const v = f[q]?.v; return html`<button key=${q} aria-pressed=${q === k} aria-label=${`${t}, ${v != null ? `${v} out of 100, ${f[q].word.toLowerCase()}` : 'not enough to go by yet'}`} onClick=${() => { was = q; setPick(q); }}><${Mini} v=${v} /><b>${t}</b><small>${v != null ? f[q].word : 'Needs more'}</small></button>`; })}</div>
    <section class="hone" key=${k}>${ok ? html`<div class="pad-x"><${Dialet} v=${x.v} word=${`${NAME[k]}: ${x.word.toLowerCase()}`} say=${k === 'body' ? `Where you are heading, ${AIM[x.goal]}.` : WHAT[k]} /></div><h3 class="pad-x hwhy">What moved it</h3><${Factors} list=${x.list.map(p => ({ ...p, text: say(k, p), low: SOFT[k], usual: p.show?.usual && `Your usual is ${Math.round(p.show.usual)}.` }))} />` : html`<div class="pad-x"><h3 class="hwhy">${NAME[k]}</h3></div><${Needs} k=${k} x=${x} />`}
      <${Lately} k=${k} />
      ${ok && html`<div class="pad"><button class="btn" onClick=${() => go(TO[k])}>${`Open ${MORE[k]}`}</button>${k === 'body' && html`<button class="btn ghost" onClick=${() => go('targets')}>Change what you are aiming for</button>`}</div>`}</section>
    <p class="note pad-x mt">${k === 'body' ? 'The body score looks only at changes over the last six weeks, never at how much you weigh or how you look. Change is over four weeks. Scans from a watch vary from day to day, so one odd reading is ignored.' : 'Worked out on this phone from what you have logged and what your watch has measured. How you feel counts for more than any score.'} It is not medical advice. If something worries you, speak to your GP.</p>
    ${f.body?.stop && html`<p class="note pad-x">${{ care: 'The body score is left out because of an answer in your food targets.', young: 'The body score is only for adults, as bodies change a lot while they grow.', low: 'The body score is left out because your weight is on the low side for your height. If it has been dropping without you meaning it to, have a word with your GP.' }[f.body.stop]}</p>`}<div class="pad"></div></main>`;
}
/** The four together as one button, for other pages. Nothing until two of them have something to say. */
export function HealthCard() {
  const now = today(), f = useMemo(() => four(S, now), [S.v, now]), s = stands(f); if (!s) return null; const l = shown(f).filter(([k]) => f[k]?.v != null);
  return html`<button class="card hcard" onClick=${() => go('health')}><span class="hcard-h"><b>${heads(s)[0]}</b><${Icon} n="next" /></span><span class="h4" style=${`--n:${l.length}`}>${l.map(([k, t]) => html`<span key=${k}><${Mini} v=${f[k].v} /><b>${t}</b></span>`)}</span><span class="sr">${l.map(([k, t]) => `${t} ${f[k].v}`).join(', ')}</span></button>`;
}
