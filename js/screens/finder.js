// "Find my plan": five quick answers, three suggestions, each with its reasons.
import { html, useState, useEffect, useStore, Icon, Head, Seg, go } from '../ui/kit.js';
import { S, ex, index } from '../lib/store.js';
import { today, addDays } from '../lib/dates.js';
import { levelOf } from '../lib/coach.js';
import { find, WANT, PLACE, TIME } from '../lib/finder.js';
import { LEVELS } from '../lib/plan.js';
import { READY, RUNS, makeReady } from '../lib/programmes.js';
import { PHASED, makePhased } from '../lib/phased.js';
import { CLASSPLANS, classById, movesOf } from '../lib/classes.js';
import { Thumb } from '../ui/demo.js';
import { Pick } from './plan.js';
const KEY = 'ledger-find', load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }, keep = a => { try { sessionStorage.setItem(KEY, JSON.stringify(a)); } catch {} };
const drawn = new Map();
/** Five exercises that stand for a programme. Working them out means building it, so each is done once. */
export function facesOf(id) { const key = id + '|' + S.workouts.length + '|' + S.exercises.length; if (!drawn.has(key)) drawn.set(key, choose(id)); return drawn.get(key); }
let queue = [], going = false;
const next = () => { const f = queue.shift(); if (!f) { going = false; return; } f(); setTimeout(next); };
/** The row of small pictures on a programme. Drawn after the page is on screen, one programme at a time, so a long list opens at once. */
export function Faces({ id }) { const [l, setL] = useState(null); useEffect(() => { let on = true; queue.push(() => on && setL(facesOf(id))); if (!going) { going = true; setTimeout(next); } return () => { on = false; }; }, [id]); return html`<span class="thumbs">${l ? l.map(x => html`<${Thumb} x=${ex(x)} s="60" />`) : html`<i class="thumbs-w"></i>`}</span>`; }
function choose(id) {
  const ctx = { exercises: S.exercises, index: index(), now: today() }, r = READY.find(x => x.id === id), p = PHASED.find(x => x.id === id), c = CLASSPLANS.find(x => x.id === id), top = q => [...new Set(q.days.flatMap(d => d.items.slice(0, 2).map(i => i.ex)))].slice(0, 5);
  return r ? top(makeReady(r, ctx)) : p ? top(makePhased(p, {}, ctx)) : c ? [...new Set(c.grid.at(-1).flatMap(k => movesOf(classById(k)).slice(2, 4)))].slice(0, 5) : RUNS.some(x => x.id === id) ? ['running (outdoor)', 'walking'] : [];
}
export function Finder() {
  useStore(); const [a, setA] = useState(() => { const from = addDays(today(), -55), pace = Math.round(new Set(S.workouts.filter(w => w.date >= from).map(w => w.date)).size / 8); return load() || { want: '', place: 'gym', days: Math.max(2, Math.min(6, pace || 3)), mins: 45, level: levelOf(S.workouts), figure: S.profile.figure }; });
  const set = o => { const b = { ...a, ...o }; setA(b); keep(b); }, l = a.want ? find(a) : [];
  return html`<main><${Head} back="programmes" title="Find my plan" sub="Answer what you can, then compare" /><div class="pad"><h3 aria-level="2" class="first">What do you want most?</h3><${Pick} label="What do you want most?" value=${a.want} onChange=${want => set({ want })} options=${WANT} />
    <h3>Where will you train?</h3><div class="chips flush" role="group" aria-label="Where">${PLACE.map(([k, n]) => html`<button aria-pressed=${k === a.place} onClick=${() => set({ place: k })}>${n}</button>`)}</div><h3>Days a week</h3><${Seg} label="Days a week" value=${a.days} onChange=${days => set({ days })} options=${[2, 3, 4, 5, 6].map(n => [n, String(n)])} /><h3>Minutes each time</h3><${Seg} label="Minutes" value=${a.mins} onChange=${mins => set({ mins })} options=${TIME} /><h3>Experience</h3><${Seg} label="Experience" value=${a.level} onChange=${level => set({ level })} options=${LEVELS} /></div>
    ${l.length > 0 ? html`<h2 class="month">${l.length === 1 ? 'Your best match' : 'Your best matches'}</h2>${l.map(({ p, why }, i) => html`<button class="prog" onClick=${() => go(p.to(a))}><span class="prog-t">${i === 0 && html`<em>Closest match</em>`}<b>${p.name}</b><small>${p.who}</small></span><${Faces} id=${p.id} /><ul class="whys">${why.map(t => html`<li><${Icon} n="check" s="16" />${t[0].toUpperCase() + t.slice(1)}</li>`)}</ul></button>`)}<div class="pad"><button class="btn" onClick=${() => go('plan/new')}>None of these? Build one around me</button></div>` : html`<p class="note pad-x">Pick what you want most and your matches appear here.</p>`}</main>`;
}
