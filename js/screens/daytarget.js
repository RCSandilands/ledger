import { S, activePlan, activeRun, activeEvent, saveProfile } from '../lib/store.js';
import { targetOn, LOADS } from '../lib/fuelday.js';
import { html } from '../ui/kit.js';
const plans = () => ({ plan: activePlan(), run: activeRun(), event: activeEvent() });
export const hasPlan = () => !!(activePlan() || activeRun() || activeEvent());
/** Today's figures, or any day's. The same every day unless food is matched to training. */
export const targetFor = date => targetOn(date, { ...S.profile, kg: S.bodyweight.at(-1)?.v }, plans());
export const canMatch = () => !!S.profile.target && !S.profile.body?.care;
export const setMatch = on => saveProfile({ fuel: on ? 'match' : 'same' });
/** A short label saying why today's target is what it is. */
export const DayKind = ({ date }) => { const t = targetFor(date); return t?.load == null ? null : html`<span class=${'daykind l' + t.load}><i></i>${t.race ? 'Filling up for your event' : LOADS[t.load][0]}${t.more && S.profile.showEnergy ? `, ${Math.abs(t.more)} kcal ${t.more > 0 ? 'more' : 'less'} than usual` : ''}</span>`; };
