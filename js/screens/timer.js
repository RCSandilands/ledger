import { html, useState, useEffect, Icon, useStore, go, useRoute } from '../ui/kit.js';
import { S, ex, setRest, leftOpen, carryOn, finishWorkout, discardActive } from '../lib/store.js';
import { clock, iso, ago } from '../lib/dates.js';
import { reopen } from './common.js';
import { armSound, play } from '../ui/feel.js';
export { armSound };
export function chime() {
  if (S.profile?.sound) play([[880, 0, .3, .35], [880, .18, .3, .35], [1175, .36, .3, .35]]);
}
export function useTick(ms = 500, on = true) { const [, f] = useState(0); useEffect(() => { if (!on) return; const i = setInterval(() => f(n => n + 1), ms); return () => clearInterval(i); }, [on]); }
export function startRest(sec) { if (sec > 0) { armSound(); setRest({ end: Date.now() + sec * 1000, total: sec }); } }
/** Mounted once for the whole app: ends the rest, chimes, and keeps the screen on while training. */
export function Watch() {
  useStore(); useTick(250, !!S.rest);
  useEffect(() => { if (S.rest && Date.now() >= S.rest.end) { const late = Date.now() - S.rest.end; const hold = S.rest.hold; setRest(null); if (late < 5000) { chime(); navigator.vibrate?.([200, 100, 200]); } if (hold) import('./workout.js').then(m => m.holdDone(hold)); } });
  const want = !!S.active && S.profile?.awake;
  useEffect(() => {
    if (!want || !navigator.wakeLock) return; let lock, off = false;
    const get = () => document.visibilityState === 'visible' && navigator.wakeLock.request('screen').then(l => { if (off) l.release(); else lock = l; }).catch(() => {});
    get(); document.addEventListener('visibilitychange', get); return () => { off = true; lock?.release(); document.removeEventListener('visibilitychange', get); };
  }, [want]);
  return null;
}
export function RestBar() {
  useTick(250); const r = S.rest; if (!r) return null; const left = Math.max(0, (r.end - Date.now()) / 1000);
  const add = n => setRest({ end: Math.max(Date.now(), r.end + n * 1000), total: Math.max(1, r.total + n) });
  return html`<div class="restbar" role="timer" aria-label=${r.hold ? r.hold.name : 'Rest timer'}><i style=${`transform:scaleX(${Math.min(1, left / r.total)})`}></i>
    <button onClick=${() => add(-15)} aria-label="15 seconds less">−15</button><b>${clock(Math.ceil(left))}${r.hold && html`<small>${r.hold.name}</small>`}</b><button onClick=${() => add(15)} aria-label="15 seconds more">+15</button><button onClick=${() => { if (!r.hold) return setRest(null); const t = Math.max(1, Math.round(r.total - left)); setRest(null); import('./workout.js').then(m => m.holdDone(r.hold, t)); }}>${r.hold ? 'Done' : 'Skip'}</button></div>`;
}
export const Elapsed = ({ from, held }) => { useTick(1000, !held); return html`<span class="num">${clock(((held || Date.now()) - from) / 1000)}</span>`; };
/** Asks about a workout nobody has touched for hours. Its real end is the last set that was ticked. */
export function LeftOpen() {
  useStore(); useTick(6e4, !!S.active); const l = leftOpen(); if (!l) return null; const at = new Date(l.at), time = at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), day = ago(iso(at));
  return html`<section class="card leftop" role="status"><h2>${S.active.name || 'Your workout'} is still open</h2><p class="mut">${l.n ? `You ticked your last set ${day} at ${time}. Finish it there, and the hours since will not count.` : `You opened it ${day} at ${time} and have not ticked anything yet.`}</p><div class="two-a">${l.n ? html`<button class="btn primary" onClick=${() => { const f = finishWorkout(); if (f) go('done/' + f.id); }}>Finish at ${time}</button>` : html`<button class="btn primary" onClick=${() => { discardActive(); go('today'); }}>Close it</button>`}<button class="btn" onClick=${() => { carryOn(); reopen(); }}>Carry on now</button></div></section>`;
}
export function MiniBar() {
  useTick(500, !!S.active); if (!S.active) return null; if (leftOpen()) return html`<button class="minibar" onClick=${() => reopen()}><${Icon} n="timer" /><span class="grow">A workout is still open</span><b>Look</b></button>`; const left = S.rest ? (S.rest.end - Date.now()) / 1000 : 0;
  const e = nowOn(S.active), k = e ? e.sets.findIndex(s => !s.done) : -1;
  return html`<button class="minibar" aria-label="Back to your workout" onClick=${() => reopen()}><${Icon} n=${S.active.held ? 'pause' : 'timer'} /><span class="grow mini-w"><b>${e ? ex(e.ex).name : S.active.entries.length ? 'Every set is done' : 'Workout in progress'}</b>${e && html`<small>${S.active.held ? 'Paused at ' : ''}${e.sets[k].warm ? S.active.held ? 'a warm-up set' : 'Warm-up set' : `${S.active.held ? 'set' : 'Set'} ${e.sets.slice(0, k + 1).filter(s => !s.warm).length} of ${e.sets.filter(s => !s.warm).length}`}</small>`}</span><b class="num">${left > 0 ? `${S.rest.hold ? 'Hold' : 'Rest'} ${clock(Math.ceil(left))}` : clock(((S.active.held || Date.now()) - S.active.start) / 1000)}</b><${Icon} n="up" s="18" /></button>`;
}
/** The exercise being done: the one that is open, or the first with sets left. */
const nowOn = w => { const left = e => e.sets.some(s => !s.done); return w.entries.find(e => e.id === w.open && left(e)) || w.entries.find(left); };
/** Whether the bar at the bottom has a tab for the workout: while one is open, and for a day after one is stopped. */
export const hasWorkout = () => !!S.active || (S.profile?.parked || []).some(w => Date.now() - w.held < 18 * 36e5);
/** The tab itself. It counts the rest down, so that can be seen from any page. */
export function WorkTab({ on }) {
  useTick(500, !!S.rest); const left = S.rest ? (S.rest.end - Date.now()) / 1000 : 0;
  const tap = e => { e.preventDefault(); if (!on) return S.active ? reopen() : go('workout'); (document.querySelector('.wk .ent:not(.foldw)') || document.body).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  return html`<a href="#/workout" class=${'wtab' + (S.active ? ' going' : '')} aria-label=${S.active ? 'Workout, open now' : 'Workout, stopped'} aria-current=${on ? 'page' : undefined} onClick=${tap}><${Icon} n=${S.active && !S.active.held ? 'timer' : 'pause'} /><span class="num">${left > 0 ? clock(Math.ceil(left)) : 'Workout'}</span></a>`;
}
