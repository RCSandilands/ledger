// How long a session is, and how many rounds: the controls on a session's page and the sheet behind them.
import { html, useState, useStore, Seg, Icon, closeSheet, openSheet, toast } from '../ui/kit.js';
import { S, ex, index, savePlan, clone } from '../lib/store.js';
import { today } from '../lib/dates.js';
import * as P from '../lib/plan.js';
import * as E from '../lib/events.js';
import { LENGTHS, fitDay, canFit, roundsOf } from '../lib/fit.js';
import { Step, plural } from './plan.js';
const ctxNow = () => ({ exercises: S.exercises, index: index(), now: today() });
const itemsIn = (p, w, d) => p.days[d].items.filter(i => P.inWeek(i, w)).map(i => P.itemAt(i, w));
/** Race plans remember what was chosen and can go back to the plan's own. Any other plan is changed where it stands. */
const keeps = (p, d) => p.kind === 'event' && !!p.days[d]?.names && !E.isOld(p);
const saved = (p, w, d) => p.fit?.[`${w}-${d}`] || {};
const put = (p, w, d, v) => { const q = clone(p); savePlan(keeps(p, d) ? E.setFit(q, w, d, v.mins || v.rounds ? v : null, ctxNow()) : { ...q, days: q.days.map((x, i) => i === d ? fitDay(x, w, v, { own: p.kind === 'event' }) : x) }); };
export const fits = (p, w, d) => !!p.days[d] && p.prog !== 'recover' && canFit(itemsIn(p, w, d));

/** Under a circuit: fewer rounds or more. */
export function Rounds({ p, w, d, n }) {
  return html`<div class="fitrow"><span class="grow"><b>Rounds</b><small>${keeps(p, d) ? 'For this session' : p.phases ? 'For this phase' : p.kind === 'event' && p.days[d].names ? 'For this session' : 'For every week'}</small></span><${Step} v=${n} min=${1} max=${8} label="rounds" on=${rounds => put(p, w, d, { ...(keeps(p, d) && saved(p, w, d)), rounds })} /></div>`;
}
export const openFit = (p, w, d) => openSheet(() => html`<${Fit} pid=${p.id} w=${w} d=${d} was=${clone(p)} />`, { label: 'Length and rounds' });
function Fit({ pid, w, d, was }) {
  useStore(); const p = S.plans.find(x => x.id === pid), [all, setAll] = useState(false), [ask, setAsk] = useState(0); if (!p) return null;
  const mem = keeps(p, d), many = mem && p.days[d].name !== 'Core and mobility', items = itemsIn(p, w, d), mins = P.minsIn(p, w, items), loop = roundsOf(items.map(i => ({ ...i, sets: P.setsIn(i, P.easyWeek(p, w)) }))), o = p.opts || {}, mine = saved(p, w, d);
  const now = all ? { mins: o.len || 0, rounds: o.rounds || 0 } : mem ? { mins: mine.mins || 0, rounds: mine.rounds || 0 } : { mins: ask, rounds: loop };
  const set = v => { const q = { ...now, ...v }; if (!all) { setAsk(q.mins); return put(p, w, d, mem ? q : v); } savePlan(E.setAll(clone(p), { len: q.mins || undefined, rounds: q.rounds || undefined }, ctxNow())); };
  const goal = now.mins, off = goal && !all && Math.abs(mins - goal) > 5, plan = [0, 'As planned'];
  return html`<div class="pad"><h2>Length and rounds</h2>${many && html`<${Seg} label="Which sessions" value=${all} options=${[[false, 'This session'], [true, 'All strength days']]} onChange=${setAll} />`}
    <h3>How long?</h3><div class="chips flush wrap" role="group" aria-label="Length">${[...(mem ? [plan] : []), ...LENGTHS.map(n => [n, `${n} min`])].map(([n, t]) => html`<button aria-pressed=${goal === n} onClick=${() => set({ mins: n })}>${t}</button>`)}</div>
    ${loop > 0 && html`<h3>Circuit rounds</h3>${mem ? html`<div class="chips flush wrap" role="group" aria-label="Rounds">${[plan, ...[2, 3, 4, 5, 6].map(n => [n, String(n)])].map(([n, t]) => html`<button aria-pressed=${now.rounds === n} onClick=${() => set({ rounds: n })}>${t}</button>`)}</div>` : html`<${Step} v=${loop} min=${1} max=${8} label="rounds" on=${rounds => set({ rounds })} />`}`}
    <div class="fitsay" role="status"><b>${all ? 'This session, about' : 'About'} ${mins} min</b><small>${plural(items.length, 'exercise')}${loop ? `, ${plural(loop, 'round')} in the circuit` : ''}</small></div>
    <p class="note">${off ? mins < goal ? 'That is as long as this one gets with the exercises it has. Add some to fill the rest.' : mem && now.rounds ? 'The rounds you chose keep it above that. Pick fewer to bring it down.' : 'That is as short as this one gets.' : all ? 'Easier weeks and the last ones before your race stay shorter, so you arrive fresh. A session you set on its own keeps its own length.' : 'Ledger changes the sets and rounds, and leaves the main lift until last.'}</p>
    <div class="stack"><button class="btn primary" onClick=${() => closeSheet()}>Done</button>${JSON.stringify(was.days) !== JSON.stringify(p.days) && html`<button class="btn ghost" onClick=${() => closeSheet(() => { savePlan(was); toast('Put back as it was'); })}>Put it back as it was</button>`}</div></div>`;
}
/** Repeats, minutes or laps for a run, a machine session or a race simulation. */
export function Knob({ p, w, d, s }) {
  const k = s.knob; if (!k || k.min === k.max && k.v === k.min) return null; const id = `${w}-${d}`, on = v => { const { [id]: _, ...rest } = p.fit || {}; savePlan({ ...clone(p), fit: v === k.was ? rest : { ...rest, [id]: { [k.k]: v } } }); };
  return html`<div class="fitrow solo"><span class="grow"><b>${{ reps: 'Repeats', mins: 'Length', laps: 'Rounds' }[k.k]}</b><small>${k.v === k.was ? `About ${s.mins} min` : `About ${s.mins} min. The plan had ${k.k === 'mins' ? `${k.was} min` : k.was}`}</small></span><${Step} v=${k.v} min=${k.min} max=${k.max} step=${k.step || 1} label=${{ reps: 'repeats', mins: 'minutes', laps: 'rounds' }[k.k]} on=${on} /></div>`;
}
/** The two choices for every strength day, for setting a race plan up. */
export const FitAll = ({ len, rounds, set }) => html`<h3 aria-level="2">Strength sessions</h3><${Seg} label="Length of strength sessions" value=${len || 0} options=${[[0, 'As planned'], [45, '45 min'], [60, '1 hour'], [75, '1 h 15']]} onChange=${v => set({ len: v || undefined })} /><p class="note">${len ? 'Every strength day comes out as near to this as its exercises allow, apart from easier weeks and the last ones before the race.' : 'They start shorter and build up to about an hour.'}</p><h3 aria-level="2">Circuit rounds</h3><${Seg} label="Circuit rounds" value=${rounds || 0} options=${[[0, 'As planned'], [3, '3'], [4, '4'], [5, '5']]} onChange=${v => set({ rounds: v || undefined })} />`;
