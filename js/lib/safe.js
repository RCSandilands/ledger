// Copies Ledger makes by itself. Some stay on this phone, for undoing a mistake. On Android they can also go in the phone's own backup and in a folder.
import { S, subscribe } from './store.js';
import { makeBackup } from './model.js';
import { native } from './native.js';
import { today, daysBetween } from './dates.js';
import { demo } from './demo.js';

/* Which copies are worth keeping */
/** The newest from each of the last three days with one, the newest from each of four weeks, and the last two made just before something was replaced. */
export function keepers(list) {
  const l = [...list].sort((a, b) => b.at - a.at), keep = new Set(l.filter(c => c.why).slice(0, 2).map(c => c.at)), days = new Set(), weeks = new Set();
  for (const c of l) { if (c.why) continue; if (!days.has(c.day) && days.size < 3) { days.add(c.day); keep.add(c.at); } const w = Math.floor(Date.parse(c.day) / 6048e5); if (!weeks.has(w) && weeks.size < 4) { weeks.add(w); keep.add(c.at); } }
  return keep;
}
export const EVERY = [[7, 'Every week'], [14, 'Every 2 weeks'], [30, 'Every month']];
/** Whether the phone is already sending copies somewhere safe by itself. */
export const covered = (a, now = Date.now()) => !!a && ((!!a.folder && !a.lost && now - a.put < 4 * 864e5) || (a.phone && now - a.taken < 14 * 864e5));
/** Time to ask for a backup: nothing was ever saved, or it is a while and something is new since. */
export function stale(s, now, auto) {
  const p = s.profile, days = Object.keys(s.days || {}), had = s.workouts.length > 0 || Object.keys(s.diary).length > 7 || days.length > 7; if (!had || covered(auto) || p.backLater > now) return false;
  return !p.lastBackup || (daysBetween(p.lastBackup, now) >= (p.backEvery || 14) && (p.sinceBackup > 0 || [...Object.keys(s.diary), ...days, ...(s.bodyweight || []).map(b => b.date)].some(d => d > p.lastBackup)));
}
export const baseOf = p => `ledger-auto-${(p?.name || 'me').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'me'}`;
/** A short mark for a text, to tell whether anything changed. */
export function markOf(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return `${t.length}.${h >>> 0}`; }

/* Kept in a store of their own, so that replacing the log never touches them */
let db; const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('ledger-copies', 1); r.onupgradeneeded = () => r.result.createObjectStore('copies', { keyPath: 'at' }); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
const run = async (mode, f) => { if (demo) return mode === 'readonly' ? [] : undefined; const d = await open(); return new Promise((ok, no) => { const t = d.transaction('copies', mode), r = f(t.objectStore('copies')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const squeeze = async (b, S) => new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer();
const pack = async t => globalThis.CompressionStream ? { gz: true, data: await squeeze(t, new CompressionStream('gzip')) } : { gz: false, data: t };
export const textOf = async c => c.gz ? new TextDecoder().decode(await squeeze(c.data, new DecompressionStream('gzip'))) : c.data;
export const copies = async () => (await run('readonly', s => s.getAll())).reverse();
export const dropCopies = () => run('readwrite', s => s.clear());

/** Where the phone's own copies stand, or null in a browser. */
export let auto = null; const hear = new Set(); export const onAuto = f => (hear.add(f), () => hear.delete(f));
export const setAuto = a => { auto = a; hear.forEach(f => f()); };
let last = null, busy = null;
/** Makes a copy now, unless nothing changed since the last one. `why` marks one made just before something is replaced. */
export function copyNow({ why = '', force = false } = {}) { return busy = (busy || Promise.resolve()).catch(() => {}).then(() => make(why, force)); }
async function make(why, force) {
  if (demo) return false;
  if (!S.ready || !S.profile || !(S.workouts.length || Object.keys(S.diary).length || Object.keys(S.days).length || S.plans.length)) return false;
  const text = makeBackup(S), mark = markOf(text.replace(/"saved":"[^"]*"/, '')), day = today();
  if (!last) { const l = await copies().catch(() => []); last = l[0] ? { mark: l[0].mark, day: l[0].day, at: l[0].at } : { mark: '', day: '', at: 0 }; }
  const same = mark === last.mark;
  if (!same || why) {
    const c = { at: Date.now(), day, n: S.workouts.length, food: Object.keys(S.diary).length, why, mark, ...await pack(text) }; await run('readwrite', s => s.put(c)); last = { mark, day, at: c.at };
    const all = await copies(), keep = keepers(all), off = all.filter(x => !keep.has(x.at)); if (off.length) await run('readwrite', s => { off.forEach(x => s.delete(x.at)); });
  }
  if (native?.keep && !why && (auto?.phone || auto?.folder) && (!same || force || auto.folder && Date.now() - auto.put > 864e5)) setAuto(await native.keep.put(baseOf(S.profile), day, text));
  return true;
}
const quiet = o => copyNow(o).catch(e => { console.error('Automatic copy', e); if (native?.keep) native.keep.state().then(setAuto, () => {}); });
/** Makes copies as the log changes: after each workout, when Ledger is put away, and once a day at least. */
export function follow() {
  let n = S.workouts.length, t; native?.keep?.state().then(setAuto, () => {});
  setTimeout(() => quiet(), 7000);
  subscribe(() => { if (S.workouts.length !== n) { n = S.workouts.length; clearTimeout(t); t = setTimeout(() => quiet(), 5000); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && last && (last.day !== today() || Date.now() - last.at > 72e5)) quiet(); });
}
