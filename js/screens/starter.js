// The first few things worth doing in Ledger, ticked off by themselves. Gone once they are done, or when someone says so.
import { html, Icon, go, toast } from '../ui/kit.js';
import { S, saveProfile } from '../lib/store.js';
import { mealNow } from '../lib/food.js';
import { today } from '../lib/dates.js';
export const steps = () => { const p = S.profile, ate = Object.values(S.diary || {}).some(d => d.items?.length); return [
  ['Pick a plan, or train without one', 'Answer a few questions and Ledger builds it', S.plans.some(q => q.on) || S.workouts.length > 0, 'plan/new', 'dumbbell'],
  ['Choose your training days', 'Mornings, afternoons or evenings', (p.on7 || []).length > 0, 'days', 'cal'],
  ['Set your food targets', 'Worked out from your height, weight and week', !!p.target, 'targets', 'flag'],
  ['Log something you ate', 'Scan it, search for it or type it', ate, `add/${today()}/${mealNow()}`, 'food'],
  ['Bring in your watch', 'Or type in last night’s sleep yourself', Object.values(S.days).some(d => d.sleep || d.steps), 'devices', 'watch']]; };
/** Nobody with a history sees this. */
export const isNew = () => !S.profile.firstOff && S.workouts.length < 3 && steps().some(s => !s[2]);
export const bare = () => !S.workouts.length && !Object.values(S.days).some(d => d.sleep || d.steps || d.water);
export function FirstSteps() {
  if (!isNew()) return ''; const l = steps(), done = l.filter(s => s[2]).length, next = l.findIndex(s => !s[2]);
  return html`<section class="card starter" aria-label="First steps"><div class="starter-h"><h2>First steps</h2><span class="mut">${done} of ${l.length} done</span></div><ol>${l.map(([t, sub, ok, to, i], n) => html`<li key=${t} class=${ok ? 'ok' : n === next ? 'now' : ''}><button disabled=${ok} onClick=${() => go(to)}><span class="starter-i"><${Icon} n=${ok ? 'check' : i} s="22" /></span><span class="grow"><b>${t}</b>${!ok && html`<small>${sub}</small>`}</span>${!ok && html`<${Icon} n="next" s="18" />`}</button></li>`)}</ol><button class="link" onClick=${() => { saveProfile({ firstOff: true }); toast('First steps hidden', { action: 'Undo', run: () => saveProfile({ firstOff: false }) }); }}>Hide this list</button></section>`;
}
