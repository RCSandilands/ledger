// The weekly look at your plan, and what to do when life gets in the way.
import { html, useState, useStore, Head, Sec, Seg, Icon, go, goBack, toast, Empty, Line } from '../ui/kit.js';
import { S, ex, exMap, index, savePlan, activePlan, activeRun, activeEvent, clone } from '../lib/store.js';
import { today, addDays, daysBetween, fDayMonth, fLong } from '../lib/dates.js';
import { kg, many } from '../lib/stats.js';
import { hours } from '../lib/well.js';
import { progress } from '../lib/plan.js';
import * as W from '../lib/weekly.js';
import * as L from '../lib/life.js';
import * as T from '../lib/timing.js';
import { carryOn } from './timing.js';
import { Thumb } from '../ui/demo.js';
import { Pick, Multi } from './plan.js';
const ctx = () => ({ S, exMap: exMap(), index: index() });

/* ---------- once a week ---------- */
export function CoachCard() {
  const p = activePlan(), now = today(); if (!W.due(p, now) || S.active) return null; const r = W.review(p, ctx(), now); if (!r.ok) return null; const n = r.ideas.length;
  return html`<button class="card linkcard lead" onClick=${() => go('coach')}><span class="lk"><${Icon} n="progress" /></span><span class="grow"><h2>Your week in training</h2><span class="mut">${n ? `${many(n, 'suggestion')} for your plan. You decide.` : 'Going well. See what moved.'}</span></span><${Icon} n="next" /></button>`;
}
export function Coach() {
  useStore(); const p = activePlan(), now = today(), [r] = useState(() => p && !p.classes ? W.review(p, ctx(), now) : null), [said, say] = useState({});
  if (!r) return html`<main><${Head} back="train" title="Your week in training" /><${Empty} title="No plan to look at yet" body="Start a lifting programme and Ledger looks over it once a week: what is moving, what is stuck and what could change." action="See programmes" run=${() => go('programmes')} /></main>`;
  const put = q => savePlan(q), cur = () => S.plans.find(x => x.id === p.id), yes = i => { put(W.accept(cur(), i, exMap(), now)); say({ ...said, [i.id]: 'yes' }); }, no = i => { put(W.pass(cur(), i, now)); say({ ...said, [i.id]: 'no' }); };
  const done = () => { const q = clone(cur()); q.coach = { ...q.coach, seen: now }; put(q); goBack('train'); }, last = p.changes?.at(-1), f = r.facts, left = r.ideas.filter(i => !said[i.id]).length;
  return html`<main><${Head} back="train" title="Your week in training" sub=${p.name} />
    <div class="tiles wfacts"><div><b class="num">${f.n} of ${f.want}</b><small>planned sessions in the last 7 days</small></div>${f.sleep ? html`<div><b class="num">${hours(f.sleep)}</b><small>sleep a night${f.usual ? `, usually ${hours(f.usual)}` : ''}</small></div>` : html`<div><b class="num">${progress(p, S.workouts).count}</b><small>sessions of this plan done so far</small></div>`}</div>
    ${r.wins.length > 0 && html`<${Sec} title="Going up">${r.wins.map(w => html`<button class="qrow" key=${w.x} onClick=${() => go('exercise/' + encodeURIComponent(w.x))}><${Thumb} x=${ex(w.x)} s="60" /><span class="grow"><b>${ex(w.x).name}</b><small>Your estimated max is up ${kg(Math.max(.5, Math.round(w.by * 2) / 2))} kg in six weeks</small></span><${Icon} n="next" s="18" /></button>`)}</${Sec}>`}
    <${Sec} title=${r.ideas.length ? 'Worth changing' : 'Nothing to change'}>${r.ideas.length ? r.ideas.map(i => html`<section class=${'card cidea' + (said[i.id] ? ' said' : '')} key=${i.id}><div class="idea-t">${(i.to || i.ex) && html`<${Thumb} x=${ex(i.to || i.ex)} s="60" />`}<h3>${i.title}</h3></div><p class="mut">${i.why}</p>${said[i.id] ? html`<p class="said-l" role="status"><${Icon} n=${said[i.id] === 'yes' ? 'check' : 'x'} s="18" />${said[i.id] === 'yes' ? 'Changed in your plan' : 'Left as it is'}</p>` : html`<div class="two-a"><button class="btn primary" onClick=${() => yes(i)}>Change it</button><button class="btn" onClick=${() => no(i)}>Not now</button></div>`}</section>`)
      : html`<p class="note pad-x">${r.ok ? 'Your plan fits what you are doing. Weights go up by themselves as you hit your reps, so keep turning up.' : 'Do a couple of sessions first. Then there is something to go on.'}</p>`}</${Sec}>
    ${(p.changes || []).length > 0 && html`<${Sec} title="Changes so far">${[...p.changes].reverse().slice(0, 6).map((c, i) => html`<div class="line two" key=${c.date + c.title}><span class="line-main"><span class="margin"><b>${+c.date.slice(8)}</b><small>${fDayMonth(c.date).split(' ')[1]}</small></span><span class="entry"><span class="t">${c.title}</span></span></span>${!i && last?.was && html`<button class="btn sm" onClick=${() => { put(W.takeBack(cur())); toast('Taken back'); }}>Take back</button>`}</div>`)}</${Sec}>`}
    <div class="pad"><button class=${'btn xl' + (left ? '' : ' primary')} onClick=${done}>${left ? 'Leave the rest for now' : 'Done for this week'}</button><p class="note mt">Ledger looks at your sets, how hard they felt, your sleep and the sessions you did. It uses fixed rules, on this phone.</p></div></main>`;
}

/* ---------- when life gets in the way ---------- */
const lifters = () => [activePlan(), activeRun(), activeEvent()].filter(Boolean);
const setLife = (l, only) => (only ? [activePlan()] : lifters()).filter(Boolean).forEach(p => savePlan(l.kind ? L.withLife(clone(p), l) : L.without(clone(p), l.off)));
const best = id => { const l = index().get(id) || []; return Math.max(0, ...l.slice(-6).map(s => s.top)); };
export function LifeNotes({ p }) {
  const now = today(), all = (p.life || []).filter(x => x.to >= now), rest = all.filter(x => x.rest && x.from <= now), l = rest.length ? rest : all; if (!l.length) return null;
  return l.map(x => html`<div class="banner life" key=${x.kind}><span>${x.from > now ? `From ${fDayMonth(x.from)}. ` : ''}${L.lifeLine(x, fDayMonth)}</span>${x.kind === 'ill' ? html`<button onClick=${() => go('life/ill')}>I’m better</button>` : x.kind === 'hold' ? html`<button onClick=${() => carryOn(p)}>Carry on</button>` : html`<button onClick=${() => { setLife({ off: x.kind }); toast('Back to your plan as it was', { action: 'Undo', run: () => setLife(x, !x.rest) }); }}>End it</button>`}</div>`);
}
const KINDS = [['short', 'Short on time today', 'Fits the session into the minutes you have'], ['away', 'I am going away', 'Pause, or train with what is there'], ['sore', 'Something is sore', 'Swaps the exercises that load it most'], ['ill', 'I am ill, or have been', 'Rest without falling behind, then ease back in']];
export function Life({ kind }) {
  useStore(); const now = today(), p = activePlan(), any = lifters(), K = KINDS.find(k => k[0] === kind), F = { short: Short, away: Away, sore: Sore, ill: Ill }[kind];
  if (!any.length) return html`<main><${Head} back="train" title="When life gets in the way" /><${Empty} title="You are not following a plan" body="This reworks the plan you are on. Without one there is nothing to fall behind on. For a short session, use What should I train today." action="What should I train today?" run=${() => go('quick')} /></main>`;
  if (F && (p || kind === 'away' || kind === 'ill')) return html`<main><${Head} back="life" title=${K[1]} /><${F} now=${now} p=${p} /></main>`;
  return html`<main><${Head} back="train" title="When life gets in the way" sub="Your plan bends, then goes back to normal" />${any.map(q => html`<${LifeNotes} p=${q} key=${q.id} />`).slice(0, 1)}
    <div class="menu pad-x">${any.map(q => html`<button onClick=${() => go('timing/' + q.id)}><${Icon} n="pause" /><span>${any.length > 1 ? `Move ${q.name} about` : 'Pause, delay or skip'}<small>${q.kind === 'event' ? 'Or skip a week, start again or change the date' : 'Or skip a week, go back a week or start again'}</small></span></button>`)}</div>
    <div class="menu pad-x">${KINDS.filter(k => p || ['away', 'ill'].includes(k[0])).map(([k, t, s]) => html`<button onClick=${() => go('life/' + k)}><${Icon} n=${{ short: 'timer', away: 'cal', sore: 'user', ill: 'heart' }[k]} /><span>${t}<small>${s}</small></span></button>`)}<button onClick=${() => go('recover')}><${Icon} n="heart" /><span>I am injured, or have had a baby<small>A plan to come back in stages</small></span></button></div></main>`;
}
const fin = t => { toast(t); go('train'); };
function Short({ now, p }) {
  const [mins, set] = useState(25), g = progress(p, S.workouts).next, items = g ? L.itemsOn({ ...p, life: [...(p.life || []).filter(l => l.kind !== 'short'), { kind: 'short', from: now, to: now, mins }] }, g.w, g.d, now, { exercises: S.exercises, index: index(), exMap: exMap() }).items : [];
  return html`<div class="pad lifep"><h3 class="first">How long have you got?</h3><${Seg} label="Minutes" value=${mins} onChange=${set} options=${[[15, '15 min'], [20, '20'], [25, '25'], [35, '35'], [45, '45']]} /><p class="note">Main lifts stay. Smaller ones are done in pairs, with less waiting around.</p>
    ${g && html`<h3>${p.days[g.d].name}, the short way</h3><div class="shortl">${items.map(i => html`<div class="qrow" key=${i.ex}><${Thumb} x=${ex(i.ex)} s="52" /><span class="grow"><b>${ex(i.ex).name}</b><small>${i.mins ? `${i.mins} minutes` : many(i.sets, 'set')}${i.pair ? ', taking turns with the next one' : ''}</small></span></div>`)}</div>`}
    <button class="btn primary xl mt" onClick=${() => { setLife({ kind: 'short', from: now, to: now, mins }, true); fin('Today’s session is shorter'); }}>Use this today</button></div>`;
}
function Away({ now, p }) {
  const [o, set] = useState({ from: now, to: addDays(now, 7), place: 'rest' }), up = v => set({ ...o, ...v }), n = daysBetween(o.from, o.to) + 1, ok = o.from >= now && n > 0 && n <= 90, pl = L.PLACES.find(x => x[0] === o.place);
  return html`<div class="pad lifep"><div class="two-a"><label class="field"><span>First day away</span><input type="date" min=${now} value=${o.from} onInput=${e => up({ from: e.target.value, ...(e.target.value > o.to && { to: e.target.value }) })} /></label><label class="field"><span>Last day away</span><input type="date" min=${o.from} value=${o.to} onInput=${e => up({ to: e.target.value })} /></label></div>
    <h3>What will be there?</h3><${Pick} label="What will be there" value=${o.place} options=${L.PLACES.map(x => x.slice(0, 3))} onChange=${place => up({ place })} />
    <p class="note">${o.place === 'rest' ? n > 14 ? 'Longer breaks cost a little strength, and it comes back quickly. Weights start lower when you return.' : 'A week or two off does no harm. You may well come back stronger.' : pl[3] ? 'Each exercise becomes the closest one you can do there, and changes back when you are home.' : 'Nothing changes in the plan itself.'}</p>
    <button class="btn primary xl" disabled=${!ok} onClick=${() => { if (o.place === 'rest') setLife({ kind: 'away', from: o.from, to: o.to, rest: true }); else if (p) setLife({ kind: 'away', from: o.from, to: o.to, ...(pl[3] && { kit: pl[3] }) }, true); fin(ok && o.place === 'rest' ? `Paused until ${fDayMonth(o.to)}` : 'Your plan is ready for the trip'); }}>${ok ? `Set it for ${many(n, 'day')}` : 'Check the dates'}</button></div>`;
}
function Sore({ now }) {
  const [spots, set] = useState([]), [n, setN] = useState(7);
  return html`<div class="pad lifep"><h3 class="first">Where?</h3><${Multi} label="Where it is sore" value=${spots} options=${L.SPOTS.map(s => s.slice(0, 2))} onChange=${set} /><h3>For how long?</h3><${Seg} label="How long" value=${n} onChange=${setN} options=${[[7, '1 week'], [14, '2 weeks'], [28, '4 weeks']]} />
    <p class="note">The lifts that load it most are swapped for easier ones. If something still hurts while you do it, stop and leave it out.</p><button class="btn primary xl" disabled=${!spots.length} onClick=${() => { setLife({ kind: 'sore', from: now, to: addDays(now, n - 1), spots }, true); fin('Your sessions now go easy on it'); }}>Go easy on it</button>
    <p class="note mt">This is for ordinary aches. See a physio or your GP if it is sharp, swollen, came from an injury, or is no better in two weeks. Call 111 if you cannot move it or put weight on it.</p></div>`;
}
const OFF = [[4, '3 to 6 days'], [8, '7 to 9 days'], [15, '10 days to 3 weeks'], [25, 'Longer']];
function Ill({ now }) {
  const all = lifters(), on = all.flatMap(p => L.liveLife(p, now, 'ill'))[0], gone = on ? daysBetween(on.from, now) : 0, [n, set] = useState(8);
  const better = d => { all.forEach(p => savePlan(p.kind === 'event' ? T.resume(clone(p), now, { ease: d > 6 }) : p.kind ? L.without(clone(p), 'ill') : L.back(clone(p), d, progress(p, S.workouts).next, now, best))); fin(d < 3 ? 'Welcome back' : d < 7 ? 'Welcome back. This week is lighter' : 'Welcome back. The next week is an easy one'); };
  if (on) return html`<div class="pad lifep"><h2>Feeling better?</h2><p class="mut">Your plan has been paused since ${fLong(on.from)}. ${gone < 3 ? 'It carries on where you left off.' : gone < 7 ? 'You start with lighter sessions this week.' : 'You start with an easy week, and lower weights if it was long.'}</p><div class="stack"><button class="btn primary xl" onClick=${() => better(gone)}>I’m better, carry on</button><button class="btn ghost" onClick=${() => goBack('train')}>Not yet</button></div><p class="note mt">Wait until you have had a day or two without a temperature, and feel fine doing normal things.</p></div>`;
  return html`<div class="pad lifep"><h3 class="first">Ill now</h3><p class="mut">Everything is paused until you say you are better. Nothing counts as missed.</p><button class="btn primary xl" onClick=${() => { setLife({ kind: 'ill', from: now, to: addDays(now, 365), rest: true }); fin('Paused. Rest up'); }}>Pause my plan</button>
    <h3>Already better</h3><p class="mut">How long were you off?</p><${Pick} label="How long you were off" value=${n} onChange=${set} options=${OFF} /><button class="btn" onClick=${() => better(n)}>Ease me back in</button>
    <p class="note mt">With a chest infection, fever or chest pain, do not train. Ask a pharmacist or your GP if you are unsure, call 111 if it gets worse, and 999 for chest pain or trouble breathing.</p></div>`;
}
