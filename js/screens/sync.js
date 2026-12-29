// Keeps Ledger and Health Connect in step while the Android app is open: reads the last days, adds heart rate to workouts, and sends what is switched on.
import { S, saveProfile, applyWatch, saveWorkout, subscribe } from '../lib/store.js';
import { today, addDays } from '../lib/dates.js';
import { readBridge, readSam, plan } from '../lib/watch.js';
import { outgoing, changes, sentAfter, recheck, joined, pulseSums } from '../lib/health.js';
import { native } from '../lib/native.js';
import { workoutTitle } from './common.js';
export const WANT = { nights: true, steps: true, heart: true, signs: true, weights: true, workouts: true, walks: false }, want = () => ({ ...WANT, ...S.profile.watch?.want });
export const RECENT = 30, KEY = 'ledger-sent';
// What was sent is remembered on this phone and never in a backup, because another phone has sent nothing yet.
const recall = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, keep = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* It is sent again next time, which changes nothing. */ } };
export const forget = () => keep({});
/** Days back to look: two weeks, or as far as the last time Ledger looked. */
const since = () => { const l = S.profile.watch?.last, a = addDays(today(), -14); return l && l < a ? addDays(l, -2) : a; };
/** Why Samsung Health last said no, or nothing. */
export const sam = { why: '' };
const samRead = async from => { if (!native.sam || !S.profile.watch?.sam) return null; try { const j = await native.sam.read(from); sam.why = j.ok ? '' : j.why; return j.ok ? j : null; } catch (e) { console.error('Samsung Health', e); return null; } };
export async function pull() {
  const from = Date.parse(since()), p = plan(S, readBridge(await native.read(from), await samRead(from)), want()); if (p.total) await applyWatch(p);
  if (p.total || S.profile.watch?.last !== today()) saveProfile({ watch: { ...S.profile.watch, src: 'Health Connect', last: today() } }); return p.total;
}
/** Samsung Health by itself, for someone who has not connected Health Connect. */
async function pullSam() { const j = await samRead(Date.parse(addDays(today(), -14))); if (!j) return 0; const p = plan(S, readSam(j), want()); if (p.total) await applyWatch(p); return p.total; }
/** Heart rate for workouts with a start and an end. A recent one with no reading is asked about again, as the watch may not have synced yet. */
export async function pulses(from = addDays(today(), -14), most = 60) {
  if (!native?.pulse) return 0; const l = S.workouts.filter(w => w.date >= from && w.start && w.end - w.start >= 3e5 && w.end - w.start < 6 * 36e5 && !w.pulse?.live && (!w.pulse || (w.date >= addDays(today(), -1) && pulseSums(w.pulse).seen < .9))).slice(0, most); if (!l.length) return 0;
  const got = await native.pulse(l.map(w => ({ id: w.id, s: w.start, e: w.end }))); let n = 0; for (const { id, ...pulse } of got) { const w = S.workouts.find(x => x.id === id), p = joined(pulse); if (w && !(w.pulse && pulseSums(w.pulse).seen >= pulseSums(p).seen)) { saveWorkout({ ...w, pulse: p }); n++; } } return n;
}
let going = null, again = false;
/** Sends what changed. Calls made while one is running are joined into one more. */
export function push() {
  if (!native?.askGive || native.health() !== 'ready' || !Object.values(S.profile?.give || {}).some(Boolean)) return Promise.resolve(null); if (going) { again = true; return going; }
  return going = (async () => { const on = S.profile.give, from = addDays(today(), -RECENT), sent = recall(), l = outgoing(S, on, from, Date.now(), workoutTitle), c = changes(l, sent, from, on), again = recheck(l, c.put); if (!c.put.length && !c.gone.length && !again.length) return { done: [], twin: [] };
    const r = await native.give({ ...c, again, v: Date.now() }), ok = new Set([...r.done, ...r.twin]); keep(sentAfter(sent, c.put.filter(o => ok.has(o.id)), c.gone, from)); return r; })().finally(() => { going = null; if (again) { again = false; push().catch(e => console.error('Health Connect', e)); } });
}
let at = 0, late;
/** Quietly does whatever is switched on. What went wrong is tried again next time. */
export async function autoSync() {
  if (!native || !S.profile) return; const hc = native.health() === 'ready'; if (S.profile.watch?.sam && !(hc && S.profile.watch.auto)) { at = Date.now(); try { await pullSam(); } catch (e) { console.error('Samsung Health', e); } }
  if (!hc) return; at = Date.now();
  if (S.profile.watch?.auto) { try { await pull(); await pulses(); } catch (e) { console.error('Health Connect', e); } } try { await push(); } catch (e) { console.error('Health Connect', e); }
}
/** Looks again when someone comes back to Ledger, and sends soon after something is logged. */
export function follow() {
  if (!native) return; const send = () => push().catch(e => console.error('Health Connect', e));
  subscribe(() => { clearTimeout(late); late = setTimeout(send, 8000); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(late); send(); } else if (Date.now() - at > 3e5) autoSync(); });
}
