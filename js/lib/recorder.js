// Recording a run or ride. In the Android app a service of the phone does the listening, so it goes on with the screen off, and this reads what it kept.
// In a browser the page listens itself, which only works while it is open on the screen.
import { S, setGps, keepPoints, readPoints, dropPoints } from './store.js';
import { native } from './native.js';
import { newTrip, take, steady, calls } from './trip.js';
import { today } from './dates.js';
const inApp = !!native?.track, geo = () => globalThis.navigator?.geolocation;
export const canRecord = inApp || (!globalThis.claude && !native && !!geo()), background = inApp;
/** What the screens show. is: '', wait, on, weak, no (not allowed), rough (only roughly allowed), off (switched off) or none. */
export const G = { trip: null, pts: [], is: '', here: null, ac: null, lost: 0, why: '' };
const subs = new Set(); export const listenGps = f => { subs.add(f); return () => subs.delete(f); }; const tell = () => subs.forEach(f => f());
export const elapsed = (g = S.gps) => !g ? 0 : g.base + (g.at ? Math.max(0, Date.now() - g.at) / 1000 : 0);
let calm = null, watch = null, warm = false, seen = 0, brk = false, saved = 0, poll = null, onKm = null, up = null, asked = 0; export const whenKm = f => { onKm = f; };
const say = is => { if (G.is !== is) { G.is = is; tell(); } };
/** Puts a reading in. Returns true if it moved the trip on. */
function feed(f, quiet) {
  const was = G.trip.d, n = G.trip.laps.length; if (!take(G.trip, f)) return false; G.pts.push(f); const said = quiet ? '' : calls(G.trip, was, n, S.gps?.goal); if (said) onKm?.(said); return true;
}
const load = l => { G.trip = newTrip(S.gps.kind); G.pts = []; for (const f of l) feed(f, true); saved = G.pts.length; };
/* ---------- a browser's own location ---------- */
function got(p) {
  // Some phones give the time of a reading on a clock of their own.
  let x; const now = Date.now(), c = p.coords, t = Math.abs(p.timestamp - now) < 60000 ? Math.round(p.timestamp) : now, f = { t, la: +c.latitude.toFixed(6), lo: +c.longitude.toFixed(6), ac: Math.round(c.accuracy), al: c.altitude != null && !(c.altitudeAccuracy > 20) ? Math.round(c.altitude * 10) / 10 : null, v: c.speed ?? null };
  G.here = f; G.ac = f.ac; seen = now; say(f.ac <= 30 ? 'on' : 'weak'); if (S.gps?.at && f.t >= S.gps.at - 1000 && (calm ||= steady(S.gps.kind), x = calm(brk ? { ...f, b: 1 } : f)) && feed(x)) { brk = false; if (G.pts.length - saved >= 5) { keepPoints(G.pts, saved); saved = G.pts.length; } } tell();
}
function lost(e) { if (e.code === 1) { stopWatch(); say('no'); } else say(e.code === 2 ? 'none' : G.is === 'on' ? 'weak' : 'wait'); }
function startWatch() { if (watch != null || !geo()) return; G.is = 'wait'; watch = geo().watchPosition(got, lost, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }); tell(); }
function stopWatch() { if (watch != null) geo().clearWatch(watch); watch = null; }
/* ---------- the Android service ---------- */
function read() {
  if (!S.gps && !warm) return; let r; try { r = JSON.parse(native.track.read(S.gps ? G.pts.length : 0)); } catch { return; } const g = S.gps;
  G.ac = r.ac ?? null; if (r.la != null) G.here = { la: r.la, lo: r.lo, ac: r.ac }; const is = r.sig || ''; if (is && G.is !== 'no' && G.is !== 'rough') G.is = is;
  if (g && r.id === g.id) {
    for (const [t, la, lo, al, ac, b] of r.l) feed({ t, la, lo, al, ac, ...(b && { b: 1 }) }, true);
    // It can be paused from the notification as well.
    if (r.on && ((r.at || null) !== g.at || Math.abs(r.base - g.base) > .5)) setGps({ ...g, at: r.at || null, base: r.base });
  }
  // The phone closed the service. Start it again where it left off, if Ledger is on the screen, which Android insists on.
  if (g?.at && !(r.on && r.id === g.id) && document.visibilityState === 'visible' && Date.now() - asked > 8000) { asked = Date.now(); native.track.start({ ...g, keep: r.id === g.id }).catch(() => {}); }
  tell();
}
const beat = () => { const on = S.gps || warm; if (on && !poll) { read(); poll = setInterval(() => document.visibilityState === 'visible' && read(), 1000); } else if (!on && poll) { clearInterval(poll); poll = null; } };
/* ---------- the controls ---------- */
/** Finds the phone's position before the start, so the first metres count. Only once someone has allowed it. */
export async function warmUp() {
  if (!canRecord || S.gps) return; if (inApp) { if (native.track.warm(true)) { warm = true; G.is = 'wait'; beat(); } return; }
  let ok = false; try { ok = (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch { /* Not every phone can say. */ } if (ok && !S.gps) { warm = true; startWatch(); }
}
export function coolDown() { if (!warm) return; warm = false; if (inApp) { native.track.warm(false); beat(); } else if (!S.gps) stopWatch(); if (!S.gps) { G.is = G.why = ''; G.here = null; } }
/** Starts recording. Gives back '' or what stopped it: no, rough or off. guide: it runs alongside a guided run, which does the talking and the pausing. */
export async function begin(id, kind, { guide = false, voice = true, goal = 0 } = {}) {
  dropPoints(); G.trip = newTrip(kind); G.pts = []; G.lost = 0; G.why = ''; saved = 0; brk = false; calm = null; const now = Date.now(), g = { id, kind, start: now, date: today(), base: 0, at: now, ...(guide && { guide: true }), ...(goal > 0 && { goal }) };
  if (inApp) {
    let r = 'off'; try { r = await native.track.start({ ...g, voice, keep: false }); } catch { /* Said below. */ } if (r !== 'ok') { G.is = G.why = r; tell(); return r; }
    // Android may have asked its question first, so the clock starts from the answer.
    const t = JSON.parse(native.track.read(0)); G.is = 'wait'; setGps({ ...g, start: t.at || now, at: t.at || now }); asked = Date.now(); warm = false; beat(); return '';
  }
  setGps(g); startWatch(); arm(); return new Promise(ok => { const off = listenGps(() => { if (G.is === 'wait') return; off(); clearTimeout(quit); if (G.is === 'no') { quitGps(); G.is = G.why = 'no'; tell(); ok('no'); } else ok(''); }), quit = setTimeout(() => { off(); ok(''); }, 30000); });
}
export function pause() { const g = S.gps; if (!g?.at) return; if (inApp) native.track.pause(true); setGps({ ...g, base: elapsed(g), at: null }); if (!inApp) { keepPoints(G.pts, saved); saved = G.pts.length; } }
export function resume() { const g = S.gps; if (!g || g.at) return; brk = true; if (inApp) native.track.pause(false); else startWatch(); setGps({ ...g, at: Date.now() }); if (inApp) read(); }
export function quitGps() { if (inApp) native.track.stop(); else { stopWatch(); disarm(); } setGps(null); dropPoints(); G.pts = []; G.trip = null; G.is = ''; G.here = null; warm = false; beat(); }
// A browser goes deaf when the screen locks or another app is opened. Say how much was missed.
let hid = 0; const seenChange = () => { if (document.visibilityState === 'hidden') { hid = Date.now(); keepPoints(G.pts, saved); saved = G.pts.length; } else if (hid) { const away = (Date.now() - hid) / 1000; hid = 0; if (S.gps?.at && away > 20) { G.lost += away; stopWatch(); startWatch(); up?.(away); } } };
export const whenBack = f => { up = f; }; function arm() { document.addEventListener('visibilitychange', seenChange); } function disarm() { document.removeEventListener('visibilitychange', seenChange); hid = 0; }
/** Picks up a recording that was under way when Ledger was closed. */
export async function wake() {
  if (inApp) { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (S.gps || warm)) { if (!S.gps) native.track.warm(true); read(); } }); if (!S.gps) { native.track.stop(); return; } load([]); beat(); return; }
  if (!S.gps || !canRecord) return; load(await readPoints()); if (S.gps.at) { const away = (Date.now() - (G.pts.at(-1)?.t || S.gps.at)) / 1000; if (away > 7200) { setGps({ ...S.gps, base: Math.max(0, elapsed() - away), at: null }); return arm(), tell(); } if (away > 20) { G.lost += away; up?.(away); } startWatch(); } arm(); tell();
}
export const signal = () => ({ on: G.ac != null && G.ac <= 12 ? 'Strong GPS signal' : 'GPS signal is fair', weak: 'Weak GPS signal. It gets better in the open', wait: 'Finding where you are', none: 'No GPS signal. Move into the open', off: 'Location is switched off on this phone', no: 'Ledger is not allowed to use your location', rough: 'Ledger needs your precise location' })[G.is] || '';
