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
const along = (t, n = 24) => { const last = t.xy.length / 2 - 1; return Array.from({ length: n + 1 }, (_, k) => { const x = k / n * last, i = Math.min(last - 1, Math.floor(x)), f = x - i, at = j => t.xy[i * 2 + j] + (t.xy[i * 2 + 2 + j] - t.xy[i * 2 + j]) * f; return [at(0), at(1)]; }); };
/** Whether two routes are the same way round the same streets. Both are measured in metres from their own first point, so one is moved onto the other. */
export function sameRoute(a, b) {
  if (!a?.xy || !b?.xy || !a.o || !b.o || a.xy.length < 8 || b.xy.length < 8 || Math.abs(a.km - b.km) > Math.max(.15, a.km * .07)) return false;
  const R = 6371000 * Math.PI / 180, dy = (b.o[0] - a.o[0]) * R, dx = (b.o[1] - a.o[1]) * R * Math.cos(a.o[0] * Math.PI / 180); if (Math.hypot(dx, dy) > 250) return false;
  const p = along(a), q = along(b), off = p.map(([x, y], i) => Math.hypot(q[i][0] + dx - x, q[i][1] + dy - y)); return off.reduce((x, y) => x + y, 0) / off.length < Math.max(60, a.km * 12) && Math.max(...off) < Math.max(200, a.km * 45);
}
/** Every time this route has been done the same way, oldest first, this time included. Nothing if it is the only one. */
export function repeats(w, workouts) {
  const kind = w.entries[0]?.ex, l = workouts.filter(x => x.id === w.id || (x.track && x.entries[0]?.ex === kind && sameRoute(w.track, x.track))); return l.length < 2 ? [] : l.map(x => ({ id: x.id, date: x.date, secs: x.track.m.at(-1), pace: x.track.m.at(-1) / x.track.km, start: x.start || 0 })).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start);
}
const xml = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
/** A route as a GPX file, which Strava, Garmin Connect and most map apps open. */
export function toGpx(w) {
  const t = w.track, R = 6371000 * Math.PI / 180, cos = Math.cos(t.o[0] * Math.PI / 180), hr = hearts(t, w.pulse), secs = t.e || t.m, start = w.start || Date.parse(w.date + 'T12:00:00Z'), kind = { 'cycling (outdoor)': 'cycling', walking: 'walking', hiking: 'hiking' }[w.entries[0]?.ex] || 'running';
  const pts = t.m.map((_, i) => `<trkpt lat="${(t.o[0] + t.xy[i * 2 + 1] / R).toFixed(6)}" lon="${(t.o[1] + t.xy[i * 2] / (R * cos)).toFixed(6)}">${t.al ? `<ele>${t.al[i]}</ele>` : ''}<time>${new Date(start + secs[i] * 1000).toISOString()}</time>${hr ? `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${hr[i]}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>` : ''}</trkpt>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Ledger" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><metadata><time>${new Date(start).toISOString()}</time></metadata><trk><name>${xml(w.name || 'Route')}</name><type>${kind}</type><trkseg>\n${pts.join('\n')}\n</trkseg></trk></gpx>\n`;
}
