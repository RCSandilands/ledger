// The sums behind recording a run or ride. Trip.kt does the same ones, so that kilometres are spoken with the screen off. Change both together.
import { trackOf, metres } from './tracks.js';
export const KINDS = { run: ['Run', 'running (outdoor)', 12], ride: ['Ride', 'cycling (outdoor)', 32], walk: ['Walk', 'walking', 5], hike: ['Hike', 'hiking', 6] };
export const newTrip = kind => ({ kind, d: 0, m: 0, last: null, laps: [], lap: 0, gap: 0, tail: [] });
/**
 * Steadies raw readings before they are counted. Each moves the last position part of the way, further when the phone is surer of itself (a Kalman filter).
 * v is the phone's own measure of speed, which knows standing still far better than positions do. Gives back the reading to use, or null.
 */
export function steady(kind) {
  const Q = { run: 3, ride: 8, walk: 1.5, hike: 1.5 }[kind]; let la, lo, t = 0, P = -1; return f => {
    if (!(f.ac <= 30) || !Number.isFinite(f.la) || !Number.isFinite(f.lo) || f.t <= t) return null; const dt = (f.t - t) / 1000, R = Math.max(1, f.ac) ** 2;
    // Too far to have gone in the time, even allowing for how unsure the phone is.
    if (P >= 0 && !f.b && dt <= 10 && metres({ la, lo }, f) > KINDS[kind][2] * dt + 3 * f.ac) return null;
    if (P < 0 || f.b || dt > 10) { la = f.la; lo = f.lo; P = R; } else { P += dt * Q * Q; const k = P / (P + R); la += k * (f.la - la); lo += k * (f.lo - lo); P *= 1 - k; }
    t = f.t; if (f.v != null && f.v >= 0 && f.v < .4 && !f.b) return null; const { v, ...o } = f; return { ...o, la: +la.toFixed(6), lo: +lo.toFixed(6) };
  };
}
/**
 * Takes one steadied reading: {t, la, lo, al, ac: metres it may be out by, b: true if it is the first after a pause}. Returns true if it counts.
 * A phone lying still still wanders a few metres, so a step has to be longer than that before it is believed. A leap faster than anyone moves is a bad reading.
 */
export function take(p, f) {
  if (!(f.ac <= 30) || !Number.isFinite(f.la) || !Number.isFinite(f.lo)) return false; const l = p.last;
  if (!l || f.b) { if (l && f.t <= l.t) return false; p.last = f; p.tail = [[f.t, p.d]]; return true; }
  const dt = (f.t - l.t) / 1000; if (dt <= 0) return false; const s = metres(l, f), need = Math.min(10, Math.max(4, f.ac * .5)); if (s < need || s / dt > KINDS[p.kind][2]) return false;
  const moving = s / dt > .3 && !(dt > 30 && s / dt < .6) ? dt : 0; if (dt > 30 && s > 100) p.gap += s;
  // Each kilometre is timed at the moment it was passed, which is usually between two readings.
  for (let k = (p.laps.length + 1) * 1000; p.d + s >= k; k += 1000) { const at = p.m + moving * (k - p.d) / s; p.laps.push(at - p.lap); p.lap = at; }
  p.d += s; p.m += moving; p.last = f; p.tail.push([f.t, p.d]); while (p.tail.length > 2 && f.t - p.tail[1][0] > 25000) p.tail.shift(); return true;
}
const count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, spokenTime = v => { const s = Math.round(v); return [Math.floor(s / 3600) && count(Math.floor(s / 3600), 'hour'), Math.floor(s / 60) % 60 && count(Math.floor(s / 60) % 60, 'minute'), s % 60 && count(s % 60, 'second')].filter(Boolean).join(' '); };
/** What to say after a reading that took the trip on from `was` metres: each kilometre, or every fifth on a ride, and halfway and the end of a goal in km. */
export function calls(p, was, laps, goal = 0) {
  const n = p.laps.length, ride = p.kind === 'ride', out = []; if (n > laps && !(ride && n % 5)) out.push(ride ? `${n} kilometres. Average ${Math.round(p.d / p.m * 3.6)} kilometres an hour.` : `Kilometre ${n}. ${spokenTime(p.laps[n - 1])}.`);
  const past = m => goal > 0 && was < m && p.d >= m; if (past(goal * 1000)) out.push(`That is your ${count(goal, 'kilometre')} done, in ${spokenTime(p.m)}.`); else if (goal >= 2 && past(goal * 500)) out.push('Halfway.'); return out.join(' ');
}
/** Where someone is against a goal in km: how far is left, and the time it would take in all at this trip's average. */
export function toGoal(p, goal) { const left = Math.max(0, goal * 1000 - p.d); return { left, part: Math.min(1, p.d / (goal * 1000)), all: p.d > 300 && p.m > 60 ? goal * 1000 / p.d * p.m : null }; }
/** Speed over about the last 25 seconds in km/h, or 0 when standing still. */
export function speedNow(p, now) { const a = p.tail[0], b = p.tail.at(-1); if (!a || b === a || now - b[0] > 12000) return 0; const v = (b[1] - a[1]) / (b[0] - a[0]) * 3600; return v > 1 ? v : 0; }
/** Heights from a phone jump about, so each is averaged with those within 40 seconds of it. */
export function smooth(pts) {
  let a = 0, b = 0, sum = 0, n = 0; const add = (p, k) => { if (p.al != null) { sum += k * p.al; n += k; } }; return pts.map(p => { while (b < pts.length && pts[b].t <= p.t + 40000) add(pts[b++], 1); while (pts[a].t < p.t - 40000) add(pts[a++], -1); return { ...p, al: n ? sum / n : null }; });
}
/** What is kept with the workout. Rides are long, so a recording keeps more points than an imported file does. */
export function tripTrack(pts) { const t = trackOf(smooth(pts), 0, 600); return t && { ...t, live: true }; }
export const partOfDay = d => { const h = d.getHours(); return h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 14 ? 'Lunchtime' : h < 18 ? 'Afternoon' : h < 22 ? 'Evening' : 'Night'; };
/** A finished recording as a workout. secs: time on the clock with pauses left out. */
export function tripWorkout(g, p, pts, { id, kind = g.kind, secs, note = '', end }) {
  const [name, ex] = KINDS[kind], track = tripTrack(pts), km = Math.round((track?.km || p.d / 1000) * 100) / 100, t = Math.round(track ? track.m.at(-1) : secs);
  return { id, date: g.date, start: g.start, end: Math.max(end, g.start + 60000), name: `${partOfDay(new Date(g.start))} ${name.toLowerCase()}`, note: '', src: 'ledger', entries: [{ id: id + 'e', ex, note, sets: [{ w: 0, r: 0, t: Math.max(1, t), ...(km > .02 && { d: km }) }] }], ...(track && { track }) };
}
