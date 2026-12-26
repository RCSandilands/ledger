// Live heart rate from a Bluetooth strap. Only the Android app can listen for one, so nothing shows in a browser.
import { html, useState, useEffect, useRef, useStore, Icon, openSheet, closeSheet, toast } from '../ui/kit.js';
import { S, saveProfile } from '../lib/store.js';
import { native } from '../lib/native.js';
import { add } from '../lib/beat.js';
import { ZONES, zoneOf, topRate } from '../lib/health.js';
const B = { is: 'off', bpm: 0, name: '', bat: null, t: 0 }, subs = new Set(), tell = () => subs.forEach(f => f());
const SAY = { off: 'Not connected', looking: 'Looking for your strap', joining: 'Connecting', on: 'Connected', lost: 'Lost it. Trying again', none: 'No strap found', no: 'Ledger is not allowed to use Bluetooth', bt: 'Bluetooth is switched off', bad: 'It would not connect' };
export const canBeat = !!native?.strap;
if (canBeat) native.onBeat(m => { if (m.is) B.is = m.is; if (m.name) B.name = m.name; if (m.bat != null) B.bat = m.bat; if (m.is === 'on' && !S.profile?.strap) saveProfile({ strap: true }); if (m.bpm > 0) { B.bpm = m.bpm; B.t = Date.now(); if (busy()) add(m.bpm, B.t, B.name); } if (['off', 'none', 'no', 'bt', 'bad'].includes(B.is)) B.bpm = 0; tell(); });
const busy = () => !!(S.active || S.run || S.cls || S.race || S.gps), fresh = () => B.bpm > 0 && Date.now() - B.t < 8000;
export function useBeat() { const [, f] = useState(0); useEffect(() => { const g = () => f(n => n + 1), i = setInterval(g, 4000); subs.add(g); return () => { subs.delete(g); clearInterval(i); }; }, []); return { ...B, bpm: fresh() ? B.bpm : 0 }; }
const start = () => { B.is = 'looking'; tell(); native.strap(true); }, stop = () => { B.is = 'off'; B.bpm = 0; tell(); native.strap(false); };
/** Mounted for the whole app. Once a strap has been used, it is looked for whenever something is under way, and let go afterwards. */
export function BeatWatch() {
  useStore(); const on = busy(), was = useRef(false); useEffect(() => { if (canBeat) { if (on && !was.current && S.profile?.strap && B.is !== 'on') start(); else if (!on && was.current && B.is !== 'off') stop(); } was.current = on; }, [on]); return null;
}
function BeatSheet() {
  useStore(); const b = useBeat(), top = topRate(S.profile), z = top && b.bpm ? zoneOf(b.bpm, top.v) : -1, live = ['looking', 'joining', 'on', 'lost'].includes(b.is);
  return html`<div class="pad beats"><h2>Heart rate strap</h2>${b.bpm > 0 && html`<p class="beatn"><b class="num">${b.bpm}</b><span>beats a minute</span></p>`}<p class="beatz" role="status">${b.bpm ? top ? z < 0 ? 'Below the zones' : `${ZONES[z][0]} zone` : 'Set your age in food targets to see zones' : SAY[b.is]}</p>
    ${top && b.bpm > 0 && html`<div class="zbar" aria-hidden="true">${ZONES.map(([n, col], i) => html`<i key=${n} class=${i === z ? 'zon' : ''} style=${`background:${col}`}></i>`)}</div>`}
    ${b.is === 'on' && html`<p class="note flush">${b.name}${b.bat != null ? `, battery ${b.bat}%` : ''}. While something is under way, its trace is saved with the workout.</p>`}
    ${b.is === 'no' && html`<p class="note flush">Android asks for “Nearby devices”. If it no longer asks, allow it in your phone’s settings, under Apps, Ledger, Permissions.</p>`}
    ${['off', 'none', 'bad', 'bt'].includes(b.is) && html`<ol class="method flushm"><li>Put the strap on. Most only wake up against damp skin.</li><li>Switch Bluetooth on, and close other apps that may be holding the strap.</li><li>Press Connect. Ledger joins the nearest one it finds.</li></ol><p class="note flush">It works with chest straps and armbands that use the standard Bluetooth heart rate signal, which most do. Some watches can send one too, usually called broadcasting your heart rate.</p>`}
    <div class="stack mt">${live ? html`<button class="btn" onClick=${() => { stop(); saveProfile({ strap: false }); }}>Disconnect</button>` : html`<button class="btn primary xl" onClick=${start}>Connect</button>`}<button class="btn ghost" onClick=${() => closeSheet()}>Close</button></div></div>`;
}
export const beatSheet = () => canBeat ? openSheet(() => html`<${BeatSheet} />`, { label: 'Heart rate strap' }) : toast('Live heart rate needs the Ledger app for Android.');
/** The figure in the header while training. */
export function BeatChip() {
  useStore(); const b = useBeat(); if (!canBeat) return null; const top = topRate(S.profile), z = top && b.bpm ? zoneOf(b.bpm, top.v) : -1, wait = ['looking', 'joining', 'lost'].includes(b.is);
  return html`<button class=${'beat' + (wait ? ' wait' : '')} style=${z >= 0 ? `--z:${ZONES[z][1]}` : ''} onClick=${beatSheet} aria-label=${b.bpm ? `Heart rate ${b.bpm}${z >= 0 ? `, ${ZONES[z][0].toLowerCase()} zone` : ''}` : `Heart rate strap. ${SAY[b.is]}`}><${Icon} n="heart" s="20" />${b.bpm > 0 && html`<b class="num">${b.bpm}</b>`}</button>`;
}
