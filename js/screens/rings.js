// The day as five rings: what you did against what you meant to do.
import { html, useState, Icon, go } from '../ui/kit.js';
import { feel } from '../ui/feel.js';
import { S, eaten, dayLog, setDay, activePlan, activeRun, activeEvent } from '../lib/store.js';
import { loadOn } from '../lib/fuelday.js';
import { totals } from '../lib/food.js';
import { hours } from '../lib/well.js';
import { targetFor } from './daytarget.js';
import { Rings, COL } from '../ui/viz.js';
export const HUE = { Training: COL.gold, Water: COL.blue, Steps: COL.green, Food: COL.orange, Sleep: COL.violet };
export function DayRings({ now }) {
  const [at, setAt] = useState(null), p = S.profile, d = dayLog(now), l = eaten(now), t = targetFor(now), g = Math.round(totals(l)[6]), meals = new Set(l.map(i => i.meal)).size, did = S.workouts.some(w => w.date === now), plans = { plan: activePlan(), run: activeRun(), event: activeEvent() }, rest = !did && (plans.plan || plans.run || plans.event) && !loadOn(now, plans), litre = v => Math.round(v / 100) / 10;
  const rows = [
    { k: 'Training', name: 'Training', v: did || rest ? 1 : 0, text: did ? 'Done' : rest ? 'Rest day' : 'Not yet', to: 'train' },
    { k: 'Water', name: 'Water', v: (d.water || 0) / p.water, text: `${litre(d.water || 0)} of ${litre(p.water)} L`, to: 'wellbeing', add: () => setDay(now, { water: (d.water || 0) + p.glass }) },
    { k: 'Steps', name: 'Steps', v: (d.steps || 0) / p.steps, text: d.steps ? d.steps.toLocaleString('en-GB') : 'Not logged', to: 'wellbeing' },
    t ? { k: 'Food', name: 'Protein', v: g / t.prot, text: `${g} of ${t.prot} g`, to: 'food' } : { k: 'Food', name: 'Meals', v: meals / 3, text: meals ? `${meals} logged` : 'None logged', to: 'food' },
    { k: 'Sleep', name: 'Sleep', v: (d.sleep || 0) / p.sleep, text: d.sleep ? hours(d.sleep) : 'Not logged', to: 'wellbeing' }].map(r => ({ ...r, col: HUE[r.k] }));
  const full = rows.filter(r => r.v >= .995).length, sel = rows.find(r => r.k === at);
  return html`<section class="dayrings" aria-label="Today so far"><${Rings} rows=${rows} at=${at} onPick=${k => setAt(at === k ? null : k)} mid=${sel ? `${Math.min(999, Math.round(sel.v * 100))}%` : `${full}/5`} /><ul>${rows.map(r => html`<li class=${at === r.k ? 'hot' : ''} key=${r.k}><button onClick=${() => go(r.to)}><i style=${`background:${r.col}`}></i><span><b>${r.name}</b><small>${r.text}</small></span></button>${r.add && html`<button class="addw" aria-label=${`Add ${p.glass} ml of water`} onClick=${() => { feel.tap(); r.add(); }}><${Icon} n="plus" s="18" /></button>`}</li>`)}</ul></section>`;
}
