// Heart rate from a strap while training. Kept in five-second steps, so a workout can be given its trace when it is saved.
import { demo } from './demo.js';
const STEP = 5000, KEY = 'ledger-beat'; let l = new Map(), dirty = 0, from = 'Your heart rate strap';
const store = () => { try { return demo ? null : globalThis.localStorage; } catch { return null; } };
try { const o = JSON.parse(store()?.getItem(KEY) || 'null'); if (o) { l = new Map(o.l); from = o.from || from; } } catch { /* A trace that cannot be read is simply not there. */ }
/** One reading. Older ones are dropped after six hours. */
export function add(bpm, t = Date.now(), name) {
  if (!(bpm >= 30 && bpm <= 240)) return false; if (name) from = name; const k = Math.floor(t / STEP), o = l.get(k); l.set(k, o ? [o[0] + bpm, o[1] + 1, Math.max(o[2], bpm)] : [bpm, 1, bpm]);
  for (const q of l.keys()) { if (q >= k - 4320) break; l.delete(q); }
  // Saved every half minute, in case the phone closes Ledger part way through.
  if (t - dirty > 30000) { dirty = t; try { store()?.setItem(KEY, JSON.stringify({ l: [...l], from })); } catch { /* It is still held in memory. */ } } return true;
}
export const clear = () => { l = new Map(); try { store()?.removeItem(KEY); } catch { /* Nothing was kept. */ } };
/** The trace between two moments, or null if the strap was not on for at least a minute of it. */
export function trace(s, e) {
  if (!s || !(e > s) || e - s > 216e5) return null; const every = Math.max(5, Math.ceil((e - s) / 1000 / 240 / 5) * 5), n = Math.ceil((e - s) / 1000 / every), sum = new Array(n).fill(0), c = new Array(n).fill(0); let top = 0, got = 0;
  for (const [k, [a, m, t]] of l) { const i = Math.floor((k * STEP + STEP / 2 - s) / 1000 / every); if (i < 0 || i >= n) continue; sum[i] += a; c[i] += m; got++; if (t > top) top = t; }
  return got < 12 ? null : { c: c.map((m, i) => m ? Math.round(sum[i] / m) : 0), step: every, top, src: from, live: true };
}
