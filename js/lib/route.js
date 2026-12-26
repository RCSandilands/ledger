// Sums on a stored route. Its points are evenly spaced in distance, with moving seconds at each.
/** Speed at each point in km/h, smoothed over a couple of hundred metres so one bad fix does not show as a sprint. */
export function speeds(t) {
  const n = t.m.length, each = t.km / (n - 1), r = Math.max(2, Math.round(.1 / each)), out = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n - 1, i + r), s = t.m[b] - t.m[a]; out.push(s > 0 ? Math.min(90, (b - a) * each * 3600 / s) : out.at(-1) || 0); } return out;
}
/** The quickest moving time over `km`, or null if the route is shorter than that. */
export function quickest(t, km) {
  if (t.km < km - .001) return null; const n = t.m.length, each = t.km / (n - 1), at = d => { const x = Math.min(n - 1, d / each), i = Math.min(n - 2, Math.floor(x)); return t.m[i] + (t.m[i + 1] - t.m[i]) * (x - i); }; let best = Infinity; for (let i = 0; i < n; i++) for (const d of [i * each, i * each - km]) if (d >= 0 && d + km <= t.km + 1e-6) best = Math.min(best, at(d + km) - at(d)); return best < Infinity && best > 0 ? Math.round(best) : null;
}
export const LONG = [[1, '1 km'], [1.609344, '1 mile'], [5, '5 km'], [10, '10 km'], [21.0975, 'Half marathon'], [42.195, 'Marathon']];
export const stretches = t => LONG.map(([k, name]) => [k, name, quickest(t, k)]).filter(x => x[2]);
export const bestOf = (list, km) => list.reduce((a, w) => { const s = quickest(w.track, km); return s && (!a || s < a) ? s : a; }, null);
/** Heart rate at each point, or null without a trace that covers most of the route. Short gaps take the reading before. */
export function hearts(t, p) { if (!p?.c?.length || !p.step) return null; const l = (t.e || t.m).map(s => p.c[Math.min(p.c.length - 1, Math.floor(s / p.step))]); if (l.filter(Boolean).length < l.length * .8) return null; let was = l.find(Boolean); return l.map(b => was = b || was); }
/** Which fifth of the readings each one falls in, 0 to 4. Even readings all sit in the middle. */
export function bandsOf(l) { const s = [...l].sort((a, b) => a - b); if (s.at(-1) - s[0] < 1e-6) return l.map(() => 2); const cut = [.2, .4, .6, .8].map(q => s[Math.floor(q * (s.length - 1))]); return l.map(v => cut.filter(c => v > c).length); }
