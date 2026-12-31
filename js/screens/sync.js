// Keeps Ledger and Health Connect in step while the Android app is open: reads the last days, adds heart rate to workouts, and sends what is switched on.
import { S, saveProfile, applyWatch, saveWorkout, subscribe } from '../lib/store.js';
import { today, addDays } from '../lib/dates.js';
import { readBridge, readSam, joinedUp, plan, readFiles } from '../lib/watch.js';
import { outgoing, changes, sentAfter, recheck, joined, pulseSums } from '../lib/health.js';
import { native } from '../lib/native.js';
import * as G from '../lib/garmin.js';
import { workoutTitle } from './common.js';
export const WANT = { nights: true, steps: true, heart: true, signs: true, weights: true, workouts: true, walks: false, food: true }, want = () => ({ ...WANT, ...S.profile.watch?.want });
/** What is taken in quietly. Meals are not, or one deleted in Ledger would come straight back. They come when someone asks for all their years. */
const quiet = () => ({ ...want(), food: false });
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
  const from = Date.parse(since()), p = plan(S, G.yielding(readBridge(await native.read(from), await samRead(from)), native.garmin?.on() ? S : { days: {}, bodyweight: [] }), quiet()); if (p.total) await applyWatch(p);
  if (p.total || S.profile.watch?.last !== today()) saveProfile({ watch: { ...S.profile.watch, src: 'Health Connect', last: today() } }); return p.total;
}
/** The first year worth asking about. Samsung Health and the first watches came just before it. */
const START = 2013;
/** Every year there is, newest first, a year at a time so that no single question is too big. A year that fails is tried once more, then left, and `missed` says which. ask(from, until) */
export async function byYear(ask, say, name) {
  const got = [], missed = [], now = new Date().getFullYear();
  for (let y = now; y >= START; y--) { say?.(`Reading ${name}, ${y}`); const a = new Date(y, 0, 1).getTime(), b = new Date(y + 1, 0, 1).getTime(); let j = null; for (let i = 0; i < 2 && !j; i++) try { j = await ask(a, b); } catch (e) { console.error(name, y, e); } if (j) got.push(j); else { missed.push(y); if (missed.length > 2 && !got.length) break; } }
  return { j: joinedUp(got), missed, any: got.length > 0 };
}
/** Everything Health Connect and Samsung Health will give, whichever of the two are connected. */
export async function everything(say) {
  const w = S.profile.watch, hc = native.health() === 'ready' && (w?.auto != null || w?.src === 'Health Connect'), direct = native.sam && w?.sam; let a = null, b = null;
  if (hc) { if (native.span) a = await byYear(native.span, say, 'Health Connect'); else { say?.('Reading Health Connect'); a = { j: await native.read(Date.parse(addDays(today(), -365))), missed: [], any: true }; } if (!a.any) throw new Error('Health Connect did not answer. Try again in a minute.'); }
  if (direct) { let why = ''; const ask = async (f, u) => { const j = await (native.sam.span ? native.sam.span(f, u) : native.sam.read(Date.parse(addDays(today(), -3650)))); if (!j.ok) { why = j.why; throw new Error(j.why); } return j; }; b = native.sam.span ? await byYear(ask, say, 'Samsung Health') : await ask().then(j => ({ j, missed: [], any: true }), () => ({ j: {}, missed: [], any: false })); sam.why = b.any ? '' : why || 'busy'; }
  const r = hc ? readBridge(a.j, b?.any ? b.j : null) : readSam(b?.j || {}, null); if (!hc) r.direct = true; r.missed = [...new Set([...(a?.missed || []), ...(b?.any ? b.missed : [])])].sort(); return r;
}
/** Samsung Health by itself, for someone who has not connected Health Connect. */
async function pullSam() { const j = await samRead(Date.parse(addDays(today(), -14))); if (!j) return 0; const p = plan(S, readSam(j), quiet()); if (p.total) await applyWatch(p); return p.total; }
/* ---------- Garmin Connect, with the person's own key ---------- */
const garAsk = async path => { const a = await native.garmin.get(path); if (!a.ok) throw new G.Trouble(a.why); if (!a.body) return null; try { return JSON.parse(a.body); } catch { throw new G.Trouble('busy'); } };
/** The watch's own files for some activities, for their routes and heart rate. One that fails is left without. */
async function garFiles(l, say) { let n = 0; for (const w of l) { say?.(`Reading routes and heart rate, ${++n} of ${l.length}`); try { const a = await native.garmin.file(w.gid); if (!a.ok) { if (a.why === 'wait' || a.why === 'net' || a.why === 'key') return; continue; } const b = Uint8Array.from(atob(a.body), c => c.charCodeAt(0)); askedFor.add(w.gid); if (b.length) G.dress(w, await readFiles([new File([b], 'activity.zip', { type: 'application/zip' })])); } catch (e) { console.error('Garmin file', e); } } }
/** Everything between two days, ready to look over or save. */
async function garRead(from, say, { nights, files, blankFor }) { const r = G.readLink(await G.gather(garAsk, from, today(), { say, nights, blankFor }).then(x => (missedKinds = x.missed, x))); await garFiles(G.wanting(r, S.workouts, files + askedFor.size).filter(w => !askedFor.has(w.gid)).slice(0, files), say); for (const w of r.workouts) delete w.gid; return r; }
let missedKinds = []; const askedFor = new Set(); const NAMED = { day: 'steps and stress', sleep: 'sleep', hrv: 'heart rate variability', kg: 'weight', vo2: 'VO2 max', acts: 'activities' };
export const garMissed = () => missedKinds.map(k => NAMED[k]).filter(Boolean);
const looked = o => saveProfile({ watch: { ...S.profile.watch, ...o } });
/** All the years Garmin has. It stops after two years with nothing in them. */
export async function garAll(say) { const r = await garRead(`${START}-01-01`, say, { nights: 45, files: 60, blankFor: 8 }); r.src = 'Garmin'; looked({ garAt: Date.now() }); return r; }
/** The last few days, saved without asking. */
export async function garPull(say) { const now = today(), at = Date.now(), r = await garRead(G.sinceOf(S.profile.watch?.garAt, now), say, { nights: d => d >= addDays(now, -14) && !(S.days[d]?.night?.sg && S.days[d].from?.sleep === 'Garmin'), files: 10 }), p = plan(S, r, quiet()); if (p.total) await applyWatch(p); looked({ garAt: at, garWhy: '', src: 'Garmin', last: now }); return p.total; }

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
  if (native.garmin?.on() && S.profile.watch?.garAuto !== false && Date.now() - (S.profile.watch?.garAt || 0) > 18e5) { at = Date.now(); const go = garPull().catch(e => { console.error('Garmin', e.why || e); if (e.why === 'key') looked({ garWhy: 'key' }); }); if (!hc) await go; }
  if (!hc) return; at = Date.now();
  if (S.profile.watch?.auto) { try { await pull(); await pulses(); } catch (e) { console.error('Health Connect', e); } } try { await push(); } catch (e) { console.error('Health Connect', e); }
}
/** Looks again when someone comes back to Ledger, and sends soon after something is logged. */
export function follow() {
  if (!native) return; const send = () => push().catch(e => console.error('Health Connect', e));
  subscribe(() => { clearTimeout(late); late = setTimeout(send, 8000); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(late); send(); } else if (Date.now() - at > 3e5) autoSync(); });
}
