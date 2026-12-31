// Two people, two phones, one plan. Each keeps their own log and sends the other a short note of what is done.
import { html, useState, useStore, Icon, Head, Sec, Seg, Toggle, go, toast, openSheet, closeSheet, confirmSheet } from '../ui/kit.js';
import { S, ex, index, savePlan, saveProfile, saveWorkout, saveExercise, uid, clone } from '../lib/store.js';
import { today, daysBetween, fLong, fWeekday, fDayMonth, clock, ago } from '../lib/dates.js';
import { many, kg } from '../lib/stats.js';
import * as E from '../lib/events.js';
import * as P from '../lib/pair.js';
import { KIT } from '../lib/plan.js';
import { levelOf } from '../lib/coach.js';
import { parts, total } from '../lib/programmes.js';
import { COL, Slide, Key } from '../ui/viz.js';
import { Thumb } from '../ui/demo.js';
import { Multi, plural, startPlan } from './plan.js';
import { passOn } from './pass.js';
const ME = COL.gold, THEM = COL.blue, metres = d => d >= 1 ? `${kg(d)} km` : `${Math.round(d * 1000)} m`, hm = m => m < 60 ? `${m} min` : `${(m / 60).toFixed(1).replace('.0', '')} h`;
export const myName = () => S.profile.name || 'Your partner';
export const mine = () => P.rates(S.workouts, today());
export const setPair = (p, pair) => savePlan({ ...clone(p), pair });
export const sendInvite = p => passOn('joint', p);
export const sendProgress = p => passOn('progress', p);
/** The steps of a session, with stations divided when it is done as a pair. */
export const stepsFor = (p, steps, both) => both && (p.pair ? P.doubles(p) : p.prog === 'hyrox') ? P.shareSteps(steps, p.pair || SOLO) : steps;
/** Training with someone who does not have the plan: an even share of everything. */
const SOLO = { split: {}, seat: 'a' };
const heardOn = p => { const t = p.pair.theirs; return !t ? 'Nothing from them yet' : `Heard ${ago(t.on)}`; };

/* ---------- setting it up ---------- */
function Ask({ p }) {
  const [name, setName] = useState(S.profile.mate?.name || ''), [me, setMe] = useState(S.profile.name || ''), ok = name.trim() && me.trim();
  const run = e => { e.preventDefault(); if (!ok) return; closeSheet(() => { if (me.trim() !== S.profile.name) saveProfile({ name: me.trim().slice(0, 40) }); const q = { ...clone(S.plans.find(x => x.id === p.id) || p), pair: { ...P.newPair(name, uid()), since: today() } }; savePlan(q); sendInvite(q); }); };
  return html`<form class="pad" onSubmit=${run}><h2>Do this with someone</h2><p class="mut">You each keep the plan on your own phone, with the same sessions on the same days. ${p.kind === 'event' ? 'They choose their own level and kit, so their weights and runs suit them.' : 'Weights come from each person’s own log.'}</p><label class="field"><span>Who with?</span><input value=${name} maxlength="30" autocomplete="off" placeholder="Their name" onInput=${e => setName(e.target.value)} /></label><label class="field"><span>Your name, so they know who it is from</span><input value=${me} maxlength="40" autocomplete="off" onInput=${e => setMe(e.target.value)} /></label><button class="btn primary" disabled=${!ok}>Next</button></form>`;
}
export const askPair = p => openSheet(() => html`<${Ask} p=${p} />`, { label: 'Do this with someone' });
/** On this phone, the answers that make a shared event this person's own. */
function Join({ v }) {
  const e = E.EVENTS.find(x => x.id === v.event.prog), hx = e.id === 'hyrox', [o, set] = useState(() => ({ level: levelOf(S.workouts), last: 0, kit: S.profile.quick?.kit || KIT.map(k => k[0]), gear: ['ski', 'sled', 'row', 'bag', 'ball'] })), up = x => set(q => ({ ...q, ...x })), days = daysBetween(today(), v.event.date);
  const run = () => closeSheet(() => { const p = { id: uid(), made: today(), on: false, ...P.joinEvent(v, { ...o, last: o.last || undefined }, { exercises: S.exercises, index: index(), now: today() }) }; p.pair.since = today(); startPlan(p, () => { go('plan/' + p.id); toast(`You and ${v.from} are on the same plan`); }); });
  return html`<div class="pad"><small class="mut">${v.from} wants to do this with you</small><h2>${v.event.name}</h2><p class="mut">${fLong(v.event.date)}, ${plural(days, 'day')} away. ${plural(v.event.on7.length, 'session')} a week${v.event.div ? `, ${E.DIVISIONS.find(d => d[0] === v.event.div)[1].toLowerCase()}` : ''}.</p>
    <h3>Your experience</h3><${Seg} label="Experience" value=${o.level} options=${[['new', 'New to it'], ['some', 'Some'], ['lots', 'Lots']]} onChange=${level => up({ level })} />
    <${Slide} label=${`Longest ${e.sport === 'run' ? 'run' : e.sport === 'ride' ? 'ride' : 'walk'} in the last month`} v=${o.last} min=${0} max=${180} step=${5} show=${o.last ? hm(o.last) : 'None yet'} col=${COL[e.col]} on=${last => up({ last })} />
    ${hx && html`<h3>What does your gym have?</h3><${Multi} label="Hyrox kit" value=${o.gear} options=${E.GEAR} onChange=${gear => up({ gear })} />`}<h3>Kit for strength days</h3><${Multi} label="Equipment" value=${o.kit} options=${KIT.filter(k => k[0] !== 'cardio')} onChange=${kit => up({ kit })} />
    <div class="stack mt"><button class="btn primary xl" onClick=${run}>Join the plan</button><button class="btn ghost" onClick=${() => closeSheet()}>Not now</button></div></div>`;
}
const held = id => S.plans.find(p => p.pair?.id === id), OWN = 'You made this one yourself. Open it on the other phone.';
/** An invitation has arrived. */
export function openJoint(r) {
  const v = r.value, p = held(v.id); if (p && p.pair.seat !== v.seat) return toast(OWN);
  if (p && v.event) { const n = P.rejoin(p, v, { exercises: S.exercises, index: index(), now: today() }), same = n.date === p.date && n.on7.join() === p.on7.join() && n.opts.goal === p.opts.goal && n.opts.div === p.opts.div && n.name === p.name && n.start === p.start; if (same) { savePlan(n); go('pair/' + p.id); return toast('You already have this plan, and it matches.'); }
    return confirmSheet({ title: `${v.from} changed the plan`, body: `${n.name} on ${fLong(n.date)}, ${plural(n.on7.length, 'day')} a week. Your own level and kit stay as they are.`, yes: 'Match theirs', danger: false, run: () => { savePlan(n); go('plan/' + p.id); toast('Plan updated to match'); } }); }
  if (p) { go('pair/' + p.id); return toast('You already have this plan.'); }
  if (v.event) return v.event.date <= today() ? toast('That event has already happened.') : openSheet(() => html`<${Join} v=${v} />`, { label: 'Join a shared plan' });
  const q = v.plan; openSheet(() => html`<div class="pad"><small class="mut">${v.from} wants to do this with you</small><h2>${r.name}</h2><p class="mut">${plural(q.days.length, 'day')} a week for ${plural(q.weeks, 'week')}. Weights come from your own log.</p><div class="stack mt"><button class="btn primary xl" onClick=${() => closeSheet(() => { r.added.forEach(saveExercise); const n = { id: uid(), made: today(), on: false, ...q, on7: q.on7.length ? q.on7 : [0, 2, 4], pair: { ...P.newPair(v.from, v.id, v.seat), since: today() } }; startPlan(n, () => go('plan/' + n.id)); })}>Join the plan</button><button class="btn ghost" onClick=${() => closeSheet()}>Not now</button></div></div>`, { label: 'Join a shared plan' });
}
/** News from the other phone. */
export function openProgress(r) {
  const v = r.value, p = held(v.id); if (!p) return toast(`This phone does not have the plan ${v.from} is on. Ask them to send you the plan first.`, { ms: 7000 }); if (v.seat === p.pair.seat) return toast('That is your own update. Open it on the other phone.');
  if (v.at < (p.pair.theirs?.at || 0)) return toast('You already have something newer from them.'); const before = P.unpack(p.pair.theirs?.done).size, q = { ...clone(p), pair: P.heard({ ...p.pair, name: v.from !== 'Your partner' ? v.from : p.pair.name }, v, today()) }; savePlan(q); go('pair/' + q.id);
  const n = P.unpack(v.done).size - before; toast(n > 0 ? `${many(n, 'new session')} from ${q.pair.name}` : `Up to date with ${q.pair.name}`); setTimeout(() => offer(q), 700);
}
const loggable = p => p.kind === 'event' ? P.missing(p, S.workouts).filter(m => m.d < p.keys.length && !['lift', 'race'].includes(E.sess(p, m.w, m.d).kind)) : [];
const SPOT = { run: 'running (outdoor)', ride: 'cycling (outdoor)', hike: 'hiking', swim: 'swimming', erg: 'rowing machine' };
const asMine = (p, m) => { const s = E.sess(p, m.w, m.d), t = Math.max(1, m.mins) * 60, start = Date.parse(m.date + 'T12:00'); let entries; if (s.steps) { const l = stepsFor(p, s.steps, true), all = l.reduce((a, q) => a + q.t, 0), by = new Map(); l.forEach(q => { if (!q.ex) return; const x = P.myPart(q, q.t / all * t); if (x.t < 1) return; if (!by.has(q.ex)) by.set(q.ex, []); by.get(q.ex).push({ w: x.s.w || 0, r: x.s.r || 0, t: Math.round(x.t), ...(x.s.d && { d: x.s.d }) }); }); entries = [...by].map(([ex, sets]) => ({ id: uid(), ex, note: '', sets })); } else entries = [{ id: uid(), ex: SPOT[s.kind] || SPOT.run, note: '', sets: [{ w: 0, r: 0, t, ...(m.km > 0 && { d: m.km }) }] }]; return { id: uid(), date: m.date, start, end: start + t * 1000, name: s.name, note: '', src: 'ledger', with: p.pair.name, plan: { id: p.id, w: m.w, d: m.d }, entries }; };
/** They logged it, and said you were there too. */
function offer(p) { const l = loggable(p); if (!l.length) return; openSheet(() => html`<div class="pad"><h2>Were you there too?</h2><p class="mut">${p.pair.name} logged ${l.length === 1 ? 'this session' : 'these sessions'} as done together, and your log does not have ${l.length === 1 ? 'it' : 'them'}.</p>${l.slice(0, 6).map(m => html`<div class="lookd"><b>${E.sess(p, m.w, m.d).name}</b><span class="mut wd">${fLong(m.date)}, ${m.mins} min</span></div>`)}<div class="stack mt"><button class="btn primary" onClick=${() => closeSheet(() => { l.forEach(m => saveWorkout(asMine(p, m))); toast(`${many(l.length, 'session')} added to your log`); })}>Add ${l.length === 1 ? 'it' : `all ${l.length}`} to my log</button><button class="btn ghost" onClick=${() => closeSheet()}>Leave ${l.length === 1 ? 'it' : 'them'} out</button></div></div>`, { label: 'Sessions done together' }); }

/* ---------- going it alone ---------- */
const ALONE = { dwomen: 'women', dmen: 'men' };
function Leave({ p, then }) {
  const n = p.pair.name, dbl = P.doubles(p), mate = S.profile.mate?.name === n, [div, setDiv] = useState(dbl ? ALONE[p.opts.div] || 'women' : ''), [solo, setSolo] = useState(dbl), [forget, setForget] = useState(mate);
  const run = () => closeSheet(() => { const was = clone(S.plans.find(x => x.id === p.id) || p), old = S.profile.mate, q = clone(was); delete q.pair; if (solo && dbl) q.opts = { ...q.opts, div }; savePlan(q); if (mate && forget) saveProfile({ mate: null }); then?.(); toast('This plan is yours alone now', { action: 'Undo', run: () => { savePlan(was); if (mate && forget) saveProfile({ mate: old }); }, ms: 9000 }); });
  return html`<div class="pad tsheet"><h2>Carry on without ${n}?</h2><p class="mut">You keep the plan, your place in it and everything in your log. ${n}’s progress is taken off this phone. Sessions you did together still say so.</p>
    ${dbl && html`<${Toggle} label="Change to a solo race" sub="Every station is yours, with the weights for one" on=${solo} onChange=${setSolo} />${solo && !ALONE[p.opts.div] && html`<${Seg} label="Race" value=${div} onChange=${setDiv} options=${[['women', 'Women, open'], ['men', 'Men, open']]} />`}`}
    ${mate && html`<${Toggle} label=${`Forget ${n}’s weights`} sub="The ones kept for taking turns on this phone" on=${forget} onChange=${setForget} />`}
    <p class="note">Nothing is sent, so tell ${n} if they are still using it.</p><button class="btn primary xl" onClick=${run}>Carry on alone</button><button class="btn ghost" onClick=${() => closeSheet()}>Keep training together</button></div>`;
}
export const leavePair = (p, then) => openSheet(() => html`<${Leave} p=${p} then=${then} />`, { label: `Carry on without ${p.pair.name}` });

/* ---------- cards ---------- */
export function PairCard({ p }) {
  if (!p.pair) return html`<button class="card pairc ask" onClick=${() => askPair(p)}><span class="evicon"><${Icon} n="user" s="26" /></span><span class="grow"><b>${P.doubles(p) ? 'Doubles needs two of you' : 'Doing this with someone?'}</b><small>${P.doubles(p) ? 'Put the plan on both phones and see how you are getting on together' : 'Share the plan and follow each other’s progress'}</small></span><${Icon} n="next" s="18" /></button>`;
  const g = P.together(p, S.workouts, today()), r = g.rows[g.cur], owe = P.overdue(p, today());
  return html`<div class="card pairc"><button class="card-t" onClick=${() => go('pair/' + p.id)}><span class="grow"><small>Together</small><h2>You and ${p.pair.name}</h2></span><${Icon} n="next" /></button><${Week} r=${r} name=${p.pair.name} /><p class="mut">${g.me.n + g.them.n ? `${many(g.me.n + g.them.n, 'session')} between you${g.both ? `, ${g.both} side by side` : ''}. ${heardOn(p)}.` : 'Your first sessions will show up here.'}</p>${owe && g.me.n > 0 && html`<button class="btn" onClick=${() => sendProgress(p)}><${Icon} n="share" s="20" />Send ${p.pair.name} your update</button>`}<button class="link lifel" onClick=${() => leavePair(p)}>Not training together any more?</button></div>`;
}
const Dot = ({ c, who, name }) => html`<i class=${`pd ${who}${c[who === 'me' ? 'me' : 'them'] ? ' on' : ''}${c.both ? ' both' : ''}`}></i>`;
/** One week, a row each.  */
const Week = ({ r, name }) => html`<div class="pweek" role="img" aria-label=${`You have done ${r.me} of ${r.of} this week and ${name} ${r.them}`}><span>You</span><div>${r.cells.map(c => html`<${Dot} c=${c} who="me" />`)}</div><b class="num">${r.me} of ${r.of}</b><span>${name}</span><div>${r.cells.map(c => html`<${Dot} c=${c} who="them" />`)}</div><b class="num">${r.them} of ${r.of}</b></div>`;
/** After a session on a shared plan. */
export function PairDone({ w }) {
  const p = w.plan && S.plans.find(q => q.id === w.plan.id); if (!p?.pair) return null; const n = p.pair.name, g = P.together(p, S.workouts, today()), tick = v => { const q = clone(w); if (v) q.with = n; else delete q.with; saveWorkout(q); };
  return html`<section class="card pairc"><h2>${w.with ? `Done with ${n}` : `Let ${n} know`}</h2><p class="mut">${g.both > 1 && w.with ? `That is ${g.both} side by side on this plan. ` : ''}Your update holds the dates, times and distances from this plan only.</p><button class="btn" onClick=${() => sendProgress(p)}><${Icon} n="share" s="20" />Send my update</button><${Toggle} label=${`${n} was there too`} on=${!!w.with} onChange=${tick} /></section>`;
}
/** Choosing whether a session is shared. */
export const Both = ({ p, on, set }) => html`<${Seg} label="Who is doing this?" value=${on} options=${[[false, 'On my own'], [true, p.pair ? `With ${p.pair.name}` : 'With a partner']]} onChange=${set} />`;

/* ---------- the page ---------- */
const Missing = () => html`<main><${Head} back="together" title="Not a shared plan" /><p class="pad mut">Open the plan and press “Doing this with someone?” to share it.</p></main>`;
export function Pair({ id }) {
  useStore(); const p = S.plans.find(x => x.id === id), [at, setAt] = useState(null); if (!p?.pair) return html`<${Missing} />`;
  const now = today(), n = p.pair.name, g = P.together(p, S.workouts, now), next = P.nextJoint(p, S.workouts, now), dbl = P.doubles(p), w = at ?? g.cur, l = loggable(p), days = p.date && daysBetween(now, p.date), most = Math.max(1, g.me.km + g.them.km);
  const more = () => openSheet(() => html`<div class="pad"><h2>You and ${n}</h2><div class="menu"><button onClick=${() => closeSheet(() => sendInvite(p))}><${Icon} n="share" />Send the plan again</button><button onClick=${() => closeSheet(() => openSheet(() => html`<form class="pad" onSubmit=${e => { e.preventDefault(); const v = e.target.n.value.trim(); if (v) closeSheet(() => setPair(p, { ...p.pair, name: v.slice(0, 30) })); }}><h2>Their name</h2><label class="field"><span>Name</span><input name="n" value=${n} maxlength="30" required /></label><button class="btn primary">Save</button></form>`, { label: 'Their name' }))}><${Icon} n="edit" />Change their name</button><button class="dang" onClick=${() => closeSheet(() => leavePair(p, () => go('plan/' + p.id)))}><${Icon} n="x" />Stop training with ${n}</button></div></div>`, { label: 'Sharing options' });
  return html`<main class="ev pairp"><${Head} back=${'plan/' + p.id} title=${`You and ${n}`} sub=${days > 0 ? `${p.name}, ${plural(days, 'day')} to go` : p.name} right=${html`<button class="iconbtn" aria-label="Sharing options" onClick=${more}><${Icon} n="more" /></button>`} />
    <div class="ptop"><div class="pvs"><div style=${`--c:${ME}`}><small>You</small><b class="num">${g.me.n}</b><span>${g.me.n === 1 ? 'session' : 'sessions'}</span><em>${hm(g.me.mins)}</em></div><div class="pmid"><b class="num">${g.both}</b><span>side by side</span></div><div style=${`--c:${THEM}`}><small>${n}</small><b class="num">${g.them.n}</b><span>${g.them.n === 1 ? 'session' : 'sessions'}</span><em>${hm(g.them.mins)}</em></div></div>
      ${g.me.km + g.them.km >= 1 && html`<div class="pkm"><p><b class="num">${kg(Math.round((g.me.km + g.them.km) * 10) / 10)} km</b> covered between you</p><div role="img" aria-label=${`You ${kg(g.me.km)} km, ${n} ${kg(g.them.km)} km`}><i style=${`flex:${g.me.km / most};background:${ME}`}></i><i style=${`flex:${g.them.km / most};background:${THEM}`}></i></div></div>`}
      ${g.run > 1 && html`<p class="prun"><${Icon} n="flame" s="20" />${g.run} weeks running, both of you kept it up</p>`}</div>
    <div class="card pnews"><b>${p.pair.theirs ? `${n}’s last update came ${ago(p.pair.theirs.on)}` : `Waiting for ${n}`}</b><p class="mut">${p.pair.theirs ? 'Swap updates whenever you like, face to face or by message.' : `Once ${n} has joined, they send you an update and their side fills in.`}</p><div class="two-a"><button class="btn primary" onClick=${() => sendProgress(p)}>Send mine</button><button class="btn" onClick=${() => import('./pass.js').then(m => m.openShared())}>Open theirs</button></div>${!p.pair.theirs && html`<button class="link lifel" onClick=${() => sendInvite(p)}>Send the plan to ${n}</button>`}</div>
    ${l.length > 0 && html`<button class="banner asb" onClick=${() => offer(p)}><${Icon} n="check" /><span class="grow">${n} logged ${many(l.length, 'session')} with you that ${l.length === 1 ? 'is' : 'are'} not in your log</span><${Icon} n="next" s="18" /></button>`}
    ${next && html`<${Sec} title="Next one together"><button class="qrow" onClick=${() => go(`plan/${p.id}/${next.w}/${next.d}`)}><span class="evicon"><${Icon} n=${next.s.kind === 'mix' ? 'flame' : next.s.kind === 'ride' ? 'bike' : 'run'} s="24" /></span><span class="grow"><b>${next.s.name}</b><small class="mut">${next.date === now ? 'Today' : daysBetween(now, next.date) < 7 ? fWeekday(next.date) : fLong(next.date)}, about ${hm(next.s.mins)}${next.s.run ? `. ${n}’s may be a different length, so settle on the shorter` : ''}</small></span><${Icon} n="next" s="18" /></button></${Sec}>`}
    ${dbl && html`<${Sec} title="Who does what"><button class="qrow" onClick=${() => go('split/' + p.id)}><span class="evicon"><${Icon} n="swap" s="24" /></span><span class="grow"><b>Share out the stations</b><small class="mut">${Object.keys(p.pair.split || {}).length ? 'Agreed, and you can change it any time' : 'Half each to begin with. Play to your strengths'}</small></span><${Icon} n="next" s="18" /></button></${Sec}>`}
    <${Sec} title="Week by week"><div class="pad-x"><${Key} rows=${[['You', ME], [n, THEM]]} /><p class="note">A ring means you did it side by side.</p></div><div class="pgrid">${g.rows.map(r => html`<button class=${r.w === w ? 'at' : r.w > g.cur ? 'later' : ''} aria-pressed=${r.w === w} aria-label=${`Week ${r.w + 1}: you ${r.me} of ${r.of}, ${n} ${r.them} of ${r.of}`} onClick=${() => setAt(r.w)}><b class="num">${r.w + 1}</b><span>${r.cells.map(c => html`<span class=${c.both ? 'both' : ''}><${Dot} c=${c} who="me" /><${Dot} c=${c} who="them" /></span>`)}</span></button>`)}</div>
      <div class="pdet"><h3>Week ${w + 1}${w === g.cur ? ', this week' : ''}</h3>${g.rows[w].cells.map(c => html`<button onClick=${() => go(`plan/${p.id}/${w}/${c.d}`)}><span class="grow"><b>${p.kind === 'event' ? E.sess(p, w, c.d).name : p.days[c.d].name}</b>${c.date && html`<small>${fWeekday(c.date)} ${fDayMonth(c.date)}</small>`}</span><span class="pwho">${c.both ? 'Together' : c.me && c.them ? 'Both done' : c.me ? 'You' : c.them ? n : ''}</span></button>`)}</div></${Sec}>
    <p class="note pad-x rnote">Nothing travels on its own. ${n} sees what you did on this plan when you send an update, and never the rest of your log.</p><div class="pad"><button class="btn ghost" onClick=${() => leavePair(p, () => go('plan/' + p.id))}>Stop training with ${n}</button></div></main>`;
}

/* ---------- sharing out the stations ---------- */
export function Split({ id }) {
  useStore(); const p = S.plans.find(x => x.id === id), r = mine(), [v, set] = useState(() => p?.pair && Object.fromEntries(E.STATIONS.map(s => [s.k, P.shareOf(p.pair, s.k)]))); if (!p?.pair || !P.doubles(p)) return html`<${Missing} />`;
  const n = p.pair.name, th = p.pair.theirs?.rates, T = E.splits(p.opts.goal || 5700, p.opts.run || E.splits(p.opts.goal || 5700).run).stations, steps = Object.fromEntries(E.raceSteps(p).filter(s => s.k).map(s => [s.k, s])), a = E.STATIONS.reduce((x, s, i) => x + T[i] * v[s.k] / 100, 0), b = T.reduce((x, y) => x + y, 0) - a, was = JSON.stringify(E.STATIONS.map(s => P.shareOf(p.pair, s.k))), dirty = JSON.stringify(E.STATIONS.map(s => v[s.k])) !== was, known = E.STATIONS.filter(s => r[s.k] && th?.[s.k]);
  const save = () => { let q = p.pair; const at = Date.now(); for (const s of E.STATIONS) q = P.setShare(q, s.k, v[s.k], at); setPair(p, q); toast(`Saved. ${n} gets it with your next update.`); };
  return html`<main class="ev"><${Head} back=${'pair/' + p.id} title="Who does what" sub="You run every kilometre side by side. The stations are yours to divide." />
    <div class="pad-x"><div class="pbal" role="img" aria-label=${`Station work: you ${clock(Math.round(a))}, ${n} ${clock(Math.round(b))}`}><div><span>You<b class="num">${clock(Math.round(a))}</b></span><span>${n}<b class="num">${clock(Math.round(b))}</b></span></div><p><i style=${`flex:${a};background:${ME}`}></i><i style=${`flex:${b};background:${THEM}`}></i></p><small>Station work each, at your target finish</small></div>
      <div class="two-a mt"><button class="btn" onClick=${() => set(Object.fromEntries(E.STATIONS.map(s => [s.k, 50])))}>Half each</button><button class="btn" disabled=${!known.length} onClick=${() => set(Object.fromEntries(E.STATIONS.map(s => [s.k, P.suggest(s.k, r, th)])))}>Suggest for us</button></div><p class="note">${known.length ? `Suggestions use ${known.length === 8 ? 'your' : `the ${known.length}`} station times you have both logged alone. Whoever is quicker takes more, up to 70%.` : `Once you have each logged stations on your own and swapped updates, Ledger can suggest a split.`}</p></div>
    ${E.STATIONS.map(s => { const c = P.cut(steps[s.k], v[s.k]), q = { ...steps[s.k], part: c }; return html`<section class="pst"><${Thumb} x=${ex(s.ex)} s=${64} /><div><${Slide} label=${s.n} v=${v[s.k]} min=${0} max=${100} step=${5} show=${`${v[s.k]}%`} col=${ME} on=${x => set(o => ({ ...o, [s.k]: x }))} /><p><b>${P.shareText(q, n, metres)}</b></p>${v[s.k] > 0 && v[s.k] < 100 && html`<small>${P.SWAP[s.k]}</small>`}${r[s.k] && th?.[s.k] ? html`<small>Alone, you take ${clock(r[s.k])} and ${n} ${clock(th[s.k])}</small>` : ''}</div></section>`; })}
    <p class="note pad-x rnote">In doubles only one of you works at a time, and you may swap as often as you like. Check the rulebook for your race, as rules can change.</p>${dirty && html`<div class="psave"><button class="btn primary xl" onClick=${save}>Save this split</button></div>`}</main>`;
}
