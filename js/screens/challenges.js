// Challenges: pick one, tick off a few habits, and watch the calendar fill.
import { html, useState, useStore, Icon, Head, Sec, Seg, go, toast, confirmSheet, openSheet, closeSheet } from '../ui/kit.js';
import { S, ex, exMap, saveProfile } from '../lib/store.js';
import { today, fLong, fDayMonth, fWeekday } from '../lib/dates.js';
import { CHALLENGES, DAILY, TYPES, byId, standing, ticked, starts } from '../lib/challenges.js';
import { COL } from '../ui/viz.js';
import { Thumb } from '../ui/demo.js';
import { plural, DAY } from './plan.js';
const live = () => S.profile.challenge && byId(S.profile.challenge.id) ? S.profile.challenge : null;
const need = c => Object.entries(c.week).map(([k, n]) => `${n} ${n === 1 ? TYPES[k][1].replace(/es$/, k === 'class' || k === 'move' ? '' : 'es').replace(/sessions$/, 'session') : TYPES[k][1]}`).join(', ');
const setTick = (d, h, v) => { const r = S.profile.challenge; saveProfile({ challenge: { ...r, ticks: { ...r.ticks, [d]: { ...r.ticks?.[d], [h]: v } } } }); };
const Ticks = ({ d }) => { const r = live(); return html`<div class="cticks">${byId(r.id).daily.map(h => { const on = ticked(S, r, d, h), auto = !!DAILY[h][2]?.(S, d); return html`<button aria-pressed=${on} onClick=${() => setTick(d, h, !on)}><i>${on ? html`<${Icon} n="check" s="20" />` : html`<${Icon} n=${DAILY[h][1]} s="20" />`}</i><span>${DAILY[h][0]}${auto && on ? html`<small>From your log</small>` : ''}</span></button>`; })}</div>`; };
const Need = ({ w }) => html`<div class="cneed">${w.need.map(q => html`<div><span>${TYPES[q.k][0]}</span><span class="dots" role="img" aria-label=${`${q.got} of ${q.want}`}>${Array.from({ length: Math.max(q.want, Math.min(q.got, 7)) }, (_, i) => html`<i class=${i < q.got ? 'hit' : ''}></i>`)}</span><b class="num">${q.got} of ${q.want}</b></div>`)}</div>`;
/** For Today, while one is running. */
export function ChallengeCard() {
  const r = live(); if (!r) return null; const now = today(), s = standing(S, r, exMap(), now);
  if (now < r.start) return html`<button class="card linkcard" onClick=${() => go('challenge/' + r.id)}><span class="grow"><h2>${s.c.name}</h2><span class="mut">Starts on ${fLong(r.start)}</span></span><${Icon} n="next" /></button>`;
  if (s.over) return html`<button class="card linkcard lead" onClick=${() => go('challenge/' + r.id)}><span class="grow"><h2>${s.c.name} is finished</h2><span class="mut">See how it went</span></span><${Icon} n="next" /></button>`;
  return html`<div class="card chal" style=${`--c:${COL[s.c.col]}`}><button class="card-t" onClick=${() => go('challenge/' + r.id)}><span class="grow"><small>Week ${s.at + 1} of ${s.c.weeks}</small><h2>${s.c.name}</h2></span><${Icon} n="next" /></button><${Need} w=${s.weeks[s.at]} /><${Ticks} d=${now} /></div>`;
}
export function Challenges() {
  useStore(); const r = live(), past = S.profile.challenges || [];
  return html`<main><${Head} back="train" title="Challenges" sub="A few weeks, a few small habits" />${r && html`<div class="gap"></div><${ChallengeCard} />`}
    <div class="evgrid mt">${CHALLENGES.filter(c => c.id !== r?.id).map(c => html`<button class="evcard" style=${`--c:${COL[c.col]}`} onClick=${() => go('challenge/' + c.id)}><${Thumb} x=${ex(c.x)} s=${84} /><b>${c.name}</b><small>${c.weeks} weeks. ${c.sub}</small></button>`)}</div>
    ${past.length > 0 && html`<${Sec} title="Finished">${past.toReversed().map(p => html`<div class="lift"><span class="lift-t"><span>${byId(p.id)?.name || 'Challenge'}</span><span class="num">${plural(p.sessions, 'session')}</span></span><small class="mut">${fDayMonth(p.start)} to ${fDayMonth(p.end)}, ${plural(p.full, 'full week')}</small></div>`)}</${Sec}>`}
    <p class="note pad mt">Miss a day and nothing resets. Blank squares are just days you were doing something else.</p></main>`;
}
export function Challenge({ id }) {
  useStore(); const r = live(), c = byId(id), now = today(), when = starts(now), [from, setFrom] = useState(when.at(-1)); if (!c) return html`<main><${Head} back="challenges" title="Challenge not found" /></main>`;
  if (r?.id === id) return html`<${Running} r=${r} now=${now} />`;
  const start = () => { const run = () => { saveProfile({ challenge: { id, start: from, ticks: {} } }); toast(from === now ? 'Challenge started' : `It starts on ${fLong(from)}`); }; if (r) confirmSheet({ title: `Switch to ${c.name}?`, body: `${byId(r.id).name} stops here. Your workouts stay in your history.`, yes: 'Switch', danger: false, run }); else run(); };
  return html`<main style=${`--c:${COL[c.col]}`}><${Head} back="challenges" title=${c.name} sub=${c.sub} /><div class="chero"><${Thumb} x=${ex(c.x)} s=${150} /></div><p class="pad-x lede">${c.about}</p><div class="facts wide"><div><dd>${c.weeks}</dd><dt>weeks</dt></div><div><dd>${Object.values(c.week).reduce((a, b) => a + b, 0)}</dd><dt>sessions a week</dt></div><div><dd>${c.daily.length}</dd><dt>daily habits</dt></div></div>
    <${Sec} title="Each week"><div class="pad-x"><p>${need(c)[0].toUpperCase() + need(c).slice(1)}.</p></div></${Sec}><${Sec} title="Each day">${c.daily.map(h => html`<div class="qrow"><${Icon} n=${DAILY[h][1]} /><span class="grow"><b>${DAILY[h][0]}</b><small>${DAILY[h][2] ? 'Ticks itself when you log it, or tap it' : 'Tap to tick it off'}</small></span></div>`)}</${Sec}>
    <div class="pad">${when.length > 1 && html`<div class="field"><span>Start</span><${Seg} label="Start" value=${from} onChange=${setFrom} options=${[[when[0], 'Today'], [when[1], `Monday ${fDayMonth(when[1])}`]]} /></div>`}<button class="btn primary xl" onClick=${start}>Start challenge</button><p class="note">Your sessions count whether they come from a plan, a class or a workout you made up.</p></div></main>`;
}
function Running({ r, now }) {
  const s = standing(S, r, exMap(), now), [w, setW] = useState(s.at), wk = s.weeks[w], done = () => { saveProfile({ challenge: null, challenges: [...(S.profile.challenges || []), { id: r.id, start: r.start, end: s.end, sessions: s.sessions, habits: s.habits, full: s.full }] }); go('challenges'); };
  const stop = () => confirmSheet({ title: 'Stop this challenge?', body: 'Your workouts and daily log stay. Only the challenge goes.', yes: 'Stop challenge', run: () => { const was = r; saveProfile({ challenge: null }); go('challenges'); toast('Challenge stopped', { action: 'Undo', run: () => saveProfile({ challenge: was }) }); } });
  const day = d => openSheet(() => html`<${DaySheet} d=${d} />`, { label: fLong(d) });
  return html`<main style=${`--c:${COL[s.c.col]}`}><${Head} back="challenges" title=${s.c.name} sub=${now < r.start ? `Starts on ${fLong(r.start)}` : s.over ? 'Finished' : `Day ${s.day + 1} of ${s.c.weeks * 7}`} />
    <div class="facts wide"><div><dd>${s.sessions}</dd><dt>${s.sessions === 1 ? 'session' : 'sessions'}</dt></div><div><dd>${s.habits}</dd><dt>${s.habits === 1 ? 'habit ticked' : 'habits ticked'}</dt></div><div><dd>${s.full}</dd><dt>${s.full === 1 ? 'full week' : 'full weeks'}</dt></div></div>
    ${s.over ? html`<div class="pad"><p class="lede">${s.full === s.c.weeks ? 'Every single week, done. Lovely work.' : s.full ? `${plural(s.full, 'full week')} and ${plural(s.sessions, 'session')} that would not have happened by accident.` : `${plural(s.sessions, 'session')} in the bank. Run it again, or try a gentler one.`}</p><button class="btn primary xl" onClick=${done}>Finish and keep the result</button></div>` : now >= r.start && html`<${Sec} title="Today"><div class="pad-x"><${Ticks} d=${now} /></div></${Sec}>`}
    <${Sec} title=${`Week ${w + 1}`} right=${html`<span class="mut">${fDayMonth(wk.from)} to ${fDayMonth(wk.to)}</span>`}><div class="pad-x"><${Need} w=${wk} />${!s.over && w === s.at && wk.need.some(q => (q.k === 'class' || q.k === 'move') && q.got < q.want) && html`<button class="btn mt" onClick=${() => go('classes' + (wk.need.some(q => q.k === 'move') ? '/move' : ''))}>Pick a class</button>`}</div></${Sec}>
    <${Sec} title="The whole thing" note="Fuller squares mean more habits. A dot means you trained."><div class="pad-x ccal"><span></span>${DAY.map((_, i) => html`<small>${fWeekday(s.cells[i].d)[0]}</small>`)}${s.weeks.map((q, i) => html`<button class="cwk" aria-pressed=${w === i} aria-label=${`Week ${i + 1}${q.full ? ', full' : ''}`} onClick=${() => setW(i)}>${q.full ? html`<${Icon} n="check" s="18" />` : i + 1}</button>${s.cells.slice(i * 7, i * 7 + 7).map(x => html`<button class=${'cday' + (x.now ? ' today' : '')} disabled=${x.ahead} style=${`--f:${Math.round(x.share * 100)}%`} aria-label=${`${fLong(x.d)}: ${x.hit} of ${s.c.daily.length} habits${x.trained ? ', trained' : ''}`} onClick=${() => day(x.d)}>${x.trained && html`<i></i>`}</button>`)}`)}</div></${Sec}>
    ${!s.over && html`<div class="pad mt"><button class="btn ghost" onClick=${stop}>Stop this challenge</button></div>`}</main>`;
}
function DaySheet({ d }) { useStore(); const w = S.workouts.filter(x => x.date === d); return live() && html`<div class="pad"><h2>${fLong(d)}</h2><p class="mut">${w.length ? w.map(x => x.name || 'Workout').join(', ') : 'No session'}</p><${Ticks} d=${d} /><button class="btn mt" onClick=${() => closeSheet()}>Done</button></div>`; }
