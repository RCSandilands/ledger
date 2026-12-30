// Sets, reps and weight of one exercise in one place, for the sets that are still to do.
import { html, useState, useStore, Icon, openSheet, closeSheet, toast } from '../ui/kit.js';
import { S, ex, emit, persistActive, saveExercise } from '../lib/store.js';
import { setCountTo } from '../lib/session.js';
import { kg, many } from '../lib/stats.js';
import { clock } from '../lib/dates.js';
import { STEP } from '../lib/muscles.js';
import { warmups } from '../lib/coach.js';
import { Step } from './plan.js';
import { RestPick, timedSet } from './workout.js';
const Row = ({ t, s, children }) => html`<div class="row"><span class="grow"><span>${t}</span>${s && html`<small>${s}</small>`}</span>${children}</div>`;
function SetPlan({ e, kind, live }) {
  useStore(); const x = ex(e.ex), [f, setF] = useState({}), warm = e.sets.filter(s => s.warm).length, n = e.sets.length - warm, left = e.sets.filter(s => !s.warm && !(live && s.done)), did = n - left.length, a = left[0] || e.sets.at(-1) || { w: 0, r: 10 }, T = timedSet(a, kind), far = T && a.d > 0;
  const keep = () => live ? persistActive() : emit(), all = (k, v) => { left.forEach(s => { s[k] = v; }); setF({ ...f, [k]: 1 }); keep(); }, mixed = k => !f[k] && new Set(left.map(s => s[k] || 0)).size > 1, step = STEP[x.equip] || 2.5;
  const w = live && !T && left[0] && !warm && !did ? warmups(x, left[0].w, left[0].r) : [], heavy = !T || left.some(s => s.w > 0);
  return html`<div class="flushsheet"><div class="pad"><h2>${x.name}</h2><p class="mut">${did ? `${many(did, 'set')} done. Changes here go to the ${left.length ? `${left.length} still to do` : 'ones you add'}.` : 'Changes here go to every set. Tap a set in the workout to change just that one.'}</p></div>
    <${Row} t="Sets"><${Step} v=${n} min=${Math.max(1, did)} max=${20 - warm} label="sets" on=${v => { setCountTo(e, v + warm); keep(); }} /></${Row}>
    ${left.length > 0 && html`${!T && html`<${Row} t="Reps" s=${mixed('r') ? 'They differ now. This makes them all the same' : ''}><${Step} v=${a.r || 0} min=${1} max=${100} label="reps" on=${v => all('r', v)} /></${Row}>`}
      ${T && (far ? html`<${Row} t="Distance" s=${mixed('d') ? 'They differ now. This makes them all the same' : ''}><${Step} v=${a.d} min=${.1} max=${100} step=${a.d < 2 ? .1 : .5} show=${`${kg(a.d)} km`} label="distance" on=${v => all('d', v)} /></${Row}>` : html`<${Row} t="Time" s=${mixed('t') ? 'They differ now. This makes them all the same' : ''}><${Step} v=${a.t || 30} min=${5} max=${7200} step=${(a.t || 30) < 120 ? 5 : 60} show=${clock(a.t || 30)} label="time" on=${v => all('t', v)} /></${Row}>`)}
      ${heavy && html`<${Row} t=${x.load === 'each' ? 'Weight in each hand' : 'Weight'} s=${mixed('w') ? 'They differ now. This makes them all the same' : ''}><${Step} v=${a.w || 0} min=${0} max=${500} step=${step} show=${a.w ? `${kg(a.w)} kg` : x.equip === 'bodyweight' ? 'Body' : '0 kg'} label="weight" on=${v => all('w', v)} /></${Row}>`}`}
    <div class="pad"><div class="field"><span>Rest after each set</span><${RestPick} value=${x.rest} onChange=${v => saveExercise({ ...ex(e.ex), rest: v })} /></div>
      <div class="stack"><button class="btn primary" onClick=${() => closeSheet()}>Done</button>${w.length > 0 && html`<button class="btn" onClick=${() => { e.sets.unshift(...w); keep(); toast(`${many(w.length, 'warm-up set')} added`); }}><${Icon} n="plus" s="20" />Add ${many(w.length, 'warm-up set')}</button>`}${live && !S.active?.duo && !e.rows && S.profile.sets !== 'rows' && html`<button class="btn ghost" onClick=${() => closeSheet(() => { e.rows = true; keep(); })}>Edit each set on its own</button>`}</div></div></div>`;
}
export const openSetPlan = (e, kind, live) => openSheet(() => html`<${SetPlan} e=${e} kind=${kind} live=${live} />`, { label: 'Sets, reps and weight' });
