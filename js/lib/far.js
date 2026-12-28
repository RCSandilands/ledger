// Runs set by distance instead of time. The plans are written in minutes, so each part is turned into the distance that time would cover at someone's own paces,
// then rounded to one people actually run. Walks between repeats stay in minutes, as they are for getting your breath back.
import { PACES, span, spoken, where, total } from './programmes.js';
const REPS = [100, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000], near = (l, v) => l.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
/** P: seconds a kilometre for each kind of running, as [quick end, slow end]. */
const mid = (P, k) => (P[k][0] + P[k][1]) / 2;
function part(tok, P, rep) {
  const k = tok[0], s = Math.round(+tok.slice(1) * 60); if (!P[k]) return { k, s }; const pace = mid(P, k), raw = s / pace * 1000, m = rep ? near(REPS, raw) : Math.max(500, Math.round(raw / 500) * 500); return { k, m, s: Math.round(m / 1000 * pace) };
}
const groups = (str, P) => [...str.matchAll(/\(([^)]+)\)x(\d+)|([A-Z][\d.]+)/g)].map(([, g, n, one]) => ({ n: +n || 1, l: g ? g.split(' ').map(t => part(t, P, true)) : [part(one, P)] }));
/** "E10 (S5 W1)x4 E5" as a list of parts: m is metres to run, s the seconds it should take. */
export function farParts(str, P) {
  const out = []; for (const { n, l } of groups(str, P)) for (let i = 0; i < n; i++) for (const x of l) { const q = out.at(-1); if (q?.k === x.k && !q.m === !x.m) { q.s += x.s; if (x.m) q.m += x.m; } else out.push({ ...x }); } return out;
}
export const metresOf = l => l.reduce((a, x) => a + (x.m || 0), 0);
export const farText = m => m >= 1000 ? `${+(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
export const farSpoken = m => m >= 1000 ? `${+(m / 1000).toFixed(2)} ${m === 1000 ? 'kilometre' : 'kilometres'}` : `${Math.round(m)} metres`;
export const sizeOf = x => x.m ? farText(x.m) : span(x.s);
export const sizeSpoken = x => x.m ? farSpoken(x.m) : spoken(x.s);
/** The same run in words: ["1.5 km easy run", "4 times: 1 km steady, then 1 min walk"]. */
export const farWords = (str, P, name = k => PACES[k][0]) => { const word = x => `${sizeOf(x).replace(/ minutes?$/, ' min')} ${name(x.k).toLowerCase()}`; return groups(str, P).map(({ n, l }) => n > 1 ? `${n} times: ${l.map(word).join(', then ')}` : word(l[0])); };

/* ---------- where someone is in a guided run ---------- */
// A run by time is worked out from the clock alone. One by distance remembers its place: i the part, from the metres and at0 the seconds when it began.
export const timeOf = (r, now = Date.now()) => { const t = r.base + (r.at ? (now - r.at) / 1000 : 0); return r.far ? t : Math.min(total(r.segs), t); };
/** d: metres so far from GPS, or null without it. left is in metres when by is m, and null if there is no telling. */
export function placeIn(r, t, d = null) {
  if (!r.far) { const q = where(r.segs, t), x = r.segs[q.i]; return { ...q, by: 's', part: x ? 1 - q.left / x.s : 1 }; }
  const x = r.segs[r.i], in_ = t - r.at0; if (!x) return { i: r.i, by: 's', left: 0, part: 1, in: 0 };
  if (!x.m) return { i: r.i, by: 's', left: Math.max(0, x.s - in_), part: Math.min(1, in_ / x.s), in: in_ };
  if (d == null) return { i: r.i, by: 'm', left: null, part: 0, in: in_ }; const went = Math.max(0, d - r.from); return { i: r.i, by: 'm', left: Math.max(0, x.m - went), part: Math.min(1, went / x.m), in: in_ };
}
/** Moves on to the next part. Without GPS, a part passed over in a moment was skipped, not run. */
export function onward(r, t, d = null, by = 'hand') {
  const x = r.segs[r.i]; if (!x) return r; const timed = by === 'self' && !x.m, end = timed ? r.at0 + x.s : t, secs = end - r.at0, m = d != null ? Math.max(0, by === 'self' && x.m ? x.m : d - r.from) : x.m && secs >= x.s * .4 ? x.m : 0, i = r.i + 1, over = i >= r.segs.length;
  return { ...r, i, at0: end, from: d == null ? r.from : by === 'self' && x.m ? r.from + x.m : d, laps: [...r.laps, { k: x.k, s: Math.round(secs), m: Math.round(m), of: x.m || 0 }], ...(over && { base: t, at: null }) };
}
/** Whether this part is over by itself: its time is up, or GPS says its distance is done. Gives the run moved on, or null. */
export function moved(r, t, d = null) { if (!r.far || !r.at || !r.segs[r.i]) return null; let q = r; while (q.segs[q.i]) { const p = placeIn(q, t, d); if (p.left == null || p.left > 0) break; q = onward(q, t, d, 'self'); } return q === r ? null : q; }
export const freshFar = segs => segs.some(x => x.m) ? { far: true, i: 0, at0: 0, from: 0, laps: [] } : {};
/** The time still to come, going by the plan. */
export const toCome = (r, q) => r.segs.slice(q.i).reduce((a, x, i) => a + (i ? x.s : x.s * (1 - (q.by === 'm' && q.left == null ? Math.min(1, q.in / x.s) : q.part))), 0);
/** A 5 km time to start from: the best that recent runs of 3 km or more point to, or null. */
export function guess5(workouts, since) {
  let best = null; for (const w of workouts) if (w.date >= since) for (const e of w.entries) if (/^running/.test(e.ex)) for (const s of e.sets) if (s.d >= 3 && s.d <= 25 && s.t > 0) { const pace = s.t / s.d; if (pace < 160 || pace > 660) continue; const t = s.t * (5 / s.d) ** 1.06; if (best == null || t < best) best = t; }
  return best && Math.max(840, Math.min(3000, Math.round(best / 10) * 10));
}
