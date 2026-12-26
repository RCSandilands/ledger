import { html, useState, useMemo, useStore, Icon, Head, Sec, Seg, Chips, go, openSheet, closeSheet, toast } from '../ui/kit.js';
import { S, ex, exMap, index, saveProfile, saveRoutine, activePlan, uid } from '../lib/store.js';
import { today } from '../lib/dates.js';
import { session, rank, aimFor, swaps, remake, levelOf, readiness, KINDS } from '../lib/coach.js';
import { KIT, AIMS, estimate, targetText } from '../lib/plan.js';
import { MUSCLES, MAIN_MUSCLES } from '../lib/muscles.js';
import { BodyPair, Scale } from '../ui/bodymap.js';
import { Thumb } from '../ui/demo.js';
import { begin } from './common.js';
import { shortNight, span } from '../lib/sleep.js';
const GYM = KIT.map(k => k[0]), ctxNow = () => ({ workouts: S.workouts, exMap: exMap(), exercises: S.exercises, index: index(), now: today() });
/** Builds one session for today out of what is rested, and lets every part of it be changed. */
export function Quick() {
  useStore(); const p = S.profile, plan = activePlan(), [o, setO] = useState(() => ({ kind: null, mins: 45, kit: plan?.kit || GYM, aim: plan?.aim || 'muscle', level: levelOf(S.workouts), ...p.quick })), [edits, setEdits] = useState({});
  const ctx = useMemo(ctxNow, [S.hv]), s = useMemo(() => session(o, ctx), [o, ctx]), top = useMemo(() => rank(ctx.workouts, ctx.exMap, ctx.now)[0].k, [ctx]);
  const items = s.items.map((it, i) => edits[i] === undefined ? it : edits[i]).filter(Boolean), at = it => s.items.findIndex((q, i) => (edits[i] === undefined ? q : edits[i]) === it);
  const set = q => { const n = { ...o, ...q }; setO(n); setEdits({}); const { kind, level, ...keep } = n; saveProfile({ quick: keep }); };
  const swap = it => openSheet(() => html`<${Swap} it=${it} list=${swaps(it, ctx, o, new Set(items.map(i => i.ex))).slice(0, 8)} o=${o} onPick=${x => setEdits(e => ({ ...e, [at(it)]: x ? remake(x, it, o) : null }))} />`, { label: 'Swap exercise' });
  const start = () => begin(items.map(it => { const a = aimFor(ex(it.ex), it, o, ctx); return { id: uid(), ex: it.ex, note: '', goal: a.goal, why: a.why, sets: a.sets.map(q => ({ ...q, done: false })) }; }), s.name);
  const short = shortNight(S.days, today()), tired = MAIN_MUSCLES.filter(m => s.ready[m] < .5);
  return html`<main><${Head} title="Today’s session" sub=${`${s.name}, about ${estimate({ items })} minutes`} back="train" />
    <section class="hero"><${BodyPair} levels=${s.ready} /><div class="hero-f"><p class="note flush">${tired.length ? `Still tired: ${tired.map(m => MUSCLES[m].toLowerCase()).join(', ')}` : 'Every main muscle looks rested'}</p><${Scale} lo="Tired" hi="Rested" /></div></section>
    <${Chips} label="Kind of session" value=${s.kind} onChange=${kind => set({ kind })} options=${KINDS.map(([k, n]) => [k, k === top ? `${n}, best today` : n]).sort((a, b) => (b[0] === top) - (a[0] === top))} />
    <p class="pad-x quickwhy">${s.why}</p>${short && html`<button class="banner" onClick=${() => go('sleep')}><${Icon} n="moon" /><span>You slept ${span(short.hours * 60)}${short.usual ? `, against ${span(short.usual * 60)} usually` : ''}. If it shows, drop a set from each exercise or keep the weights as last time.</span></button>`}
    <div class="pad-x"><${Seg} label="Time" value=${o.mins} onChange=${mins => set({ mins })} options=${[[30, '30 min'], [45, '45 min'], [60, '60 min'], [75, '75 min']]} /></div>
    ${items.length ? items.map(it => { const x = ex(it.ex), a = aimFor(x, it, o, ctx), f = a.sets[0]; return html`<div class="qrow" key=${it.ex}><${Thumb} x=${x} s="60" /><span class="grow"><b>${x.name}</b><small>${targetText(it)}${f?.w ? `, start at ${f.w} kg` : ''}</small></span><button class="iconbtn" aria-label=${`Change ${x.name}`} onClick=${() => swap(it)}><${Icon} n="swap" /></button></div>`; }) : html`<p class="note pad">Nothing fits that equipment. Add some below.</p>`}
    <div class="pad stack"><button class="btn primary xl" disabled=${!items.length} onClick=${start}>Start session</button><button class="btn ghost" disabled=${!items.length} onClick=${() => { saveRoutine({ id: uid(), name: s.name, items: items.map(i => ({ ex: i.ex, sets: i.sets, reps: i.lo || null })) }); toast('Saved to your routines'); }}>Save as a routine</button></div>
    <${Sec} title="Set it up"><div class="pad-x"><div class="field"><span>Training for</span><div class="chips flush" role="group" aria-label="Training for">${AIMS.map(([k, n]) => html`<button aria-pressed=${k === o.aim} onClick=${() => set({ aim: k })}>${n}</button>`)}</div></div>
      <div class="field"><span>Equipment you have today</span><div class="chips flush" role="group" aria-label="Equipment"><button aria-pressed=${o.kit.length === GYM.length} onClick=${() => set({ kit: GYM })}>Full gym</button>${KIT.map(([k, n]) => html`<button aria-pressed=${o.kit.length < GYM.length && o.kit.includes(k)} onClick=${() => set({ kit: o.kit.length === GYM.length ? [k] : o.kit.includes(k) ? o.kit.filter(q => q !== k) : [...o.kit, k] })}>${n}</button>`)}<button aria-pressed=${!o.kit.length} onClick=${() => set({ kit: [] })}>No equipment</button></div></div></div></${Sec}>
    <p class="note pad-x">Rest is estimated from how many sets you did and how long ago. You know best, so if something is sore, leave it out.</p></main>`;
}
const Swap = ({ it, list, onPick }) => html`<div class="flushsheet"><div class="pad"><h2>Instead of ${ex(it.ex).name}</h2></div>${list.map(x => html`<button class="pick" onClick=${() => closeSheet(() => onPick(x))}><${Thumb} x=${x} /><span class="grow"><span>${x.name}</span><small>${index().has(x.id) ? 'You have done this one' : 'New to you'}</small></span></button>`)}<div class="pad"><button class="btn ghost" onClick=${() => closeSheet(() => onPick(null))}>Leave it out</button></div></div>`;
export const readyLevels = () => readiness(S.workouts, exMap(), today());
