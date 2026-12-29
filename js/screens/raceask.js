// The two things a race plan asks about: a week that did not happen, and a 5 km test that could set new paces.
import { html, useState, Icon, openSheet, closeSheet, toast } from '../ui/kit.js';
import { S, savePlan, clone } from '../lib/store.js';
import { today, addDays, clock } from '../lib/dates.js';
import { guess5 } from '../lib/far.js';
import * as E from '../lib/events.js';
import { COL, Slide } from '../ui/viz.js';
import { plural } from './plan.js';
const put = (p, n, say) => { const was = clone(S.plans.find(x => x.id === p.id) || p); savePlan(n); toast(say, { action: 'Undo', run: () => savePlan(was) }); };
/** Asked once, while this week is still empty. Any answer closes it. */
export function Behind({ p }) {
  const m = E.missedWeek(p, S.workouts, today()); if (!m) return null; const more = m.n > 1, pick = (how, say) => put(p, E.afterMiss(clone(p), m, how), say);
  const Opt = ({ how, i, t, s, say, best }) => html`<button class=${best ? 'best' : ''} onClick=${() => pick(how, say)}><${Icon} n=${i} /><span class="grow"><b>${t}</b><small>${s}</small></span></button>`;
  return html`<section class="card behind"><h2>${more ? `${plural(m.n, 'week')} without this plan` : m.did ? `${m.did} of ${m.of} last week` : 'Last week did not happen'}</h2><p class="mut">It happens to everyone. How would you like to carry on?</p><div class="bopts">
    <${Opt} how="ease" i="heart" best=${more} t="Ease back in" s="A lighter week now, then the plan as it was" say="This week is an easier one" />
    <${Opt} how="back" i="repeat" best=${!more} t=${more ? 'Go back to where you stopped' : 'Do last week again'} s="The same runs and stations, with the rest a step later. Your date stays" say=${more ? 'Picked up from where you stopped' : 'Last week’s runs and stations again'} />
    <${Opt} how="on" i="next" t="Carry on" s="Leave it behind. Nothing in the plan changes" say="On with this week" /></div>${p.pair && html`<p class="note">This changes your plan only. ${p.pair.name}’s stays as it is.</p>`}</section>`;
}
function Time({ p, w, t }) {
  const [t5, set] = useState(t || guess5(S.workouts, addDays(today(), -60)) || p.opts.t5 || 1680), P = E.pacesFrom(t5);
  return html`<div class="pad"><h2>How long did the 5 km take?</h2><p class="mut">Only the test itself, without the warm-up and cool-down.</p><${Slide} label="Your 5 km" v=${t5} min=${840} max=${3000} step=${5} show=${clock(t5)} col=${COL.blue} on=${set} /><p class="note">Easy runs would be ${clock(Math.round(P.E[0]))} to ${clock(Math.round(P.E[1]))} a kilometre.</p><button class="btn primary mt" onClick=${() => closeSheet(() => use(p, w, t5))}>Set my paces</button></div>`;
}
const use = (p, w, t5) => put(p, { ...clone(p), opts: { ...p.opts, t5, t5w: w.id } }, `Paces set from ${clock(t5)}`);
/** Offered after a 5 km test, on the plan and on the page that follows the run. */
export function NewPace({ p, only }) {
  const r = p?.on && E.tested(p, S.workouts); if (!r || only && r.w.id !== only) return null; const { w, t } = r, was = p.opts.t5, P = t && E.pacesFrom(t), ask = () => openSheet(() => html`<${Time} p=${p} w=${w} t=${t} />`, { label: 'Your 5 km time' });
  return html`<section class="card npace"><h2>${t ? `Your 5 km: ${clock(t)}` : 'You did your 5 km test'}</h2><p class="mut">${t ? was && t < was - 5 ? `${clock(was - t)} quicker than the ${clock(was)} your plan is set to.` : was && t > was + 5 ? `Your plan is set to ${clock(was)}. Matching it to today keeps the easy days easy.` : 'Your plan can use this for your paces and distances.' : 'Say how long it took and your plan will use it for your paces.'}</p>
    ${t && html`<div class="kinds">${[['E', 'Easy'], ['S', 'Steady'], ['F', 'Fast']].map(([k, n]) => html`<div class="kindrow"><i class=${'k' + k}></i><b>${n}</b><small>${clock(Math.round(P[k][0]))} to ${clock(Math.round(P[k][1]))} a kilometre</small></div>`)}</div>`}
    <div class="two-a"><button class="btn primary" onClick=${() => t ? use(p, w, t) : ask()}>${t ? 'Use these paces' : 'Put my time in'}</button><button class="btn" onClick=${() => put(p, { ...clone(p), opts: { ...p.opts, t5w: w.id } }, 'Paces left as they were')}>Leave them</button></div>${t && html`<button class="link" onClick=${ask}>That time is not right</button>`}</section>`;
}
