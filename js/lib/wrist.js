// What Ledger on the watch recorded, as a workout, and the sums for the page about a run. Pure, so it can be tested.
import { iso } from './dates.js';
import { owns } from './plan.js';
import { trackOf, climb } from './tracks.js';
import { partOfDay } from './trip.js';
import { hearts, speeds } from './route.js';
/** Kind: [what a name ends with, the exercise it is logged as, whether it has a distance]. */
export const SORTS = { run: ['run', 'running (outdoor)', 1], bike: ['ride', 'cycling (outdoor)', 1], walk: ['walk', 'walking', 1], hike: ['hike', 'hiking', 1], tread: ['treadmill run', 'running (treadmill)', 1], spin: ['indoor ride', 'stationary bike'], row: ['row', 'rowing machine'], ell: ['cross trainer', 'elliptical trainer'], gym: ['gym session', 'gym session'] };
const pairs = (l, n = 2) => { const out = []; for (let i = 0; i + n <= (l?.length || 0); i += n) out.push(l.slice(i, i + n)); return out.filter(x => Number.isFinite(x[0])).sort((a, b) => a[0] - b[0]); };
/** The value at a time, on a straight line between the readings either side. */
function reader(l) { let i = 0; return t => { if (!l.length) return null; if (t < l[i][0]) i = 0; while (i < l.length - 2 && l[i + 1][0] < t) i++; const a = l[i], b = l[i + 1]; if (!b || t <= a[0]) return a[1]; if (t >= b[0]) return b[1]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }; }
/** Averages in even steps of time. A step with no reading in it is nought. */
function grid(l, n, step, digits = 0) { const sum = new Array(n).fill(0), c = new Array(n).fill(0); for (const [t, v] of l) { if (!(v > 0)) continue; const i = Math.min(n - 1, Math.floor(t / step)); sum[i] += v; c[i]++; } return sum.map((s, i) => c[i] ? +(s / c[i]).toFixed(digits) : 0); }
/** The highest speed in km/h held for a quarter of a minute, so that one bad reading is not a sprint. */
export function topSpeed(d) { let best = 0, a = 0; for (let b = 1; b < d.length; b++) { while (d[b][0] - d[a + 1]?.[0] >= 15) a++; const s = d[b][0] - d[a][0]; if (s >= 15 && s < 60) best = Math.max(best, (d[b][1] - d[a][1]) / s * 3.6); } return best; }
/** The recording as a workout. Returns null for anything that is not one. */
export function fromWatch(j) {
  const S = SORTS[j?.kind]; if (!S || !/^w\d{10,16}$/.test(j.id || '') || !(j.start > 0) || !(j.end > j.start) || !(j.secs >= 20) || j.end - j.start > 864e5) return null;
  const total = Math.round((j.end - j.start) / 1000), step = Math.max(5, Math.ceil(total / 240)), n = Math.ceil(total / step), hr = pairs(j.hr).filter(x => x[1] > 30 && x[1] < 240), d = pairs(j.d), e = pairs(j.e), cad = pairs(j.c).filter(x => x[1] <= 260), g = pairs(j.gps, 6), at = new Date(j.start), km = Math.round(j.m) / 1000;
  const feet = ['run', 'walk', 'hike', 'tread'].includes(j.kind), dAt = reader(d), eAt = reader(e), high = e.length > 5, P = g.length > 9 ? g.map(([t, la, lo, al, , b]) => ({ t: j.start + t * 1000, la, lo, al: high ? eAt(t) : al, b: !!b, d: dAt(t) })) : d.map(([t, m]) => ({ t: j.start + t * 1000, al: high ? eAt(t) : null, d: m })), track = S[2] && d.length > 9 ? trackOf(P, j.up > 0 ? j.up : 0, 400) : null, beats = hr.map(x => x[1]);
  const run = { secs: Math.round(j.secs), total, step }, pos = (k, v) => { if (v > 0) run[k] = v; }; if (feet) { pos('steps', Math.round(j.steps)); const l = cad.filter(x => x[1] > 0).map(x => x[1]); if (l.length > 5) { run.c = grid(cad, n, step); run.cad = Math.round(l.reduce((a, b) => a + b, 0) / l.length); run.cadTop = Math.max(...l); } }
  if (S[2]) { pos('v', +topSpeed(d).toFixed(1)); const E = high ? e.map(x => x[1]) : g.map(x => x[3]).filter(x => x != null); if (E.length > 5 && ['run', 'bike', 'walk', 'hike'].includes(j.kind)) { run.lo = Math.round(Math.min(...E)); run.hi = Math.round(Math.max(...E)); run.up = Math.round(j.up > 0 ? j.up : climb(E)); run.down = Math.round(j.down > 0 ? j.down : climb([...E].reverse())); } }
  pos('vo2', j.vo2 > 10 && j.vo2 < 95 ? j.vo2 : 0); pos('floors', j.floors); pos('sweat', j.sweat >= 50 && j.sweat <= 6000 ? Math.round(j.sweat) : 0); if (j.pace?.all >= 60 && j.pace.ok >= 0 && j.pace.ok <= j.pace.all) run.pace = { ok: Math.round(j.pace.ok), all: Math.round(j.pace.all), ...(j.pace.p?.length === 2 && j.pace.p.every(x => x > 100 && x < 1600) && { p: j.pace.p.map(Math.round) }) }; if (j.laps?.length) run.laps = j.laps.slice(0, 200); if (j.stops?.length) run.stops = j.stops.length;
  const rec = pairs(j.rec).filter(x => x[1] > 30 && x[1] < 240); if (rec.length > 5 && rec.at(-1)[0] >= 45) { run.rec = rec.filter((_, i) => !(i % Math.ceil(rec.length / 60))); }
  const f = {}; for (const k of ['ct', 'vo', 'vr', 'sl']) { const l = pairs(j.f?.[k]).filter(x => x[1] > 0); if (l.length > 5) f[k] = { avg: +(l.reduce((a, b) => a + b[1], 0) / l.length).toFixed(k === 'ct' ? 0 : 2), l: grid(l, Math.min(n, 80), total / Math.min(n, 80), k === 'ct' ? 0 : 2) }; } if (Object.keys(f).length) run.f = f;
  const segs = j.plan?.segs || []; if (j.parts?.length && segs.length) { let t = 0; const hAt = (a, b) => { const l = hr.filter(x => x[0] >= a && x[0] < b); return l.length ? Math.round(l.reduce((p, q) => p + q[1], 0) / l.length) : 0; }, shut = (j.stops || []), wall = s => { let x = s; for (const [a, b] of shut) if (x >= a) x += b - a; return x; }; run.parts = j.parts.map(([s, m], i) => { const h = hAt(wall(t), wall(t + s)); t += s; const q = segs[i] || {}; return { k: q.k || 'E', s, m, ...(h && { h }), ...(q.p?.length === 2 && { p: q.p }), ...(q.m > 0 ? { of: q.m } : q.s > 0 && { for: q.s }) }; }); }
  if (j.plan?.race?.[0] > 0 && j.plan.race[1] > 0) run.race = j.plan.race.slice(0, 2); if (j.plan?.coached) run.coached = String(j.plan.coached).slice(0, 20);
  const pulse = beats.length > 5 ? { c: grid(hr, n, step), step, top: Math.max(...beats), src: 'your watch', live: 'watch', ...(j.kcal > 0 && { kcal: j.kcal }) } : null, name = j.plan?.name || `${partOfDay(at)} ${S[0]}`;
  return { id: 'wr-' + j.id.slice(1), date: iso(at), start: j.start, end: j.end, name, note: '', src: 'ledger', entries: [{ id: 'wr-' + j.id.slice(1) + 'e', ex: S[1], note: '', sets: [{ w: 0, r: 0, t: Math.max(1, run.secs), ...(S[2] && km > .02 && { d: Math.round(km * 100) / 100 }) }] }], run, ...(j.plan?.pid && { plan: { id: j.plan.pid, w: j.plan.w, d: j.plan.d } }), ...(track && { track: { ...track, live: true } }), ...(pulse && { pulse }), wrist: j.kind };
}
/** Where a recording belongs: a new workout, or joined to one that is already there because the phone was timing the same thing. `wait` means that one is not finished yet. */
export function settle(w, S) {
  if (S.workouts.some(x => x.id === w.id)) return { is: 'had' }; const over = x => x.start && x.end && Math.min(x.end, w.end) - Math.max(x.start, w.start) > .5 * Math.min(x.end - x.start, w.end - w.start), gym = w.wrist === 'gym';
  if (gym && S.active?.start && S.active.start < w.end) return { is: 'wait' };
  const o = S.workouts.find(x => !String(x.id).startsWith('wt-') && over(x) && (gym || x.entries.length === 1 && x.entries[0].ex === w.entries[0].ex)); if (o) return { is: 'join', w: { ...o, ...(w.pulse && !o.pulse && { pulse: w.pulse }), ...(!gym && !o.track && w.track && { track: w.track }), ...(!gym && { run: w.run }) } };
  // The plan may have been changed or ticked off since the watch was given it.
  const p = w.plan && S.plans.find(x => x.id === w.plan.id); if (w.plan && (!p || S.workouts.some(x => owns(p, x) && x.plan.w === w.plan.w && x.plan.d === w.plan.d))) { const { plan, ...x } = w; w = x; }
  // A copy of the same run that Samsung Health passed on gives way to this fuller one.
  const old = S.workouts.filter(x => String(x.id).startsWith('wt-') && over(x) && x.entries[0]?.ex === w.entries[0].ex).map(x => x.id); return { is: 'new', w, old };
}
/* ---------- a gym session done on the watch ---------- */
const num = (v, hi) => Number.isFinite(+v) && +v > 0 && +v <= hi ? +v : 0, STEPS = { dumbbell: 1, kettlebell: 2, cable: 2.5, machine: 2.5 };
/** One session in the shape the watch follows. `entries` are a workout's own. o: { get, rest, timed } */
export function forWatch(id, name, sub, entries, o, plan, most = 24) {
  const items = entries.slice(0, most).filter(e => e.sets.length).map(e => { const x = o.get(e.ex); return { x: e.ex, n: x.name, r: x.rest ?? e.rest ?? o.rest ?? 90, st: STEPS[x.equip] || 2.5, ...(e.pair && { p: 1 }), ...(x.load === 'each' && { ea: 1 }), ...(o.timed(e.sets[0], x) && { t: 1 }), s: e.sets.slice(0, 12).map(s => { const a = [s.w || 0, s.r || 0, s.t || 0, s.d || 0, s.warm ? 1 : 0]; while (a.length > 2 && !a.at(-1)) a.pop(); return a; }) }; });
  return items.length ? { id, name, ...(sub && { sub }), ...(plan && { plan }), items } : null;
}
/** What the watch sends back, as a workout. Null for anything that is not one. `drop` are heart rate recordings of the same session, which are folded in. */
export function fromGym(j, S) {
  if (!/^g\d{10,16}$/.test(j?.id || '') || !(j.start > 0) || !(j.end > j.start) || j.end - j.start > 864e5 || !Array.isArray(j.items)) return null; const id = 'wg-' + j.id.slice(1); if (S.workouts.some(w => w.id === id)) return null;
  const entries = j.items.slice(0, 40).map((e, i) => ({ id: `${id}-${i}`, ex: String(e?.x || '').slice(0, 120), note: '', ...(e.p && { pair: true }), sets: (Array.isArray(e?.s) ? e.s : []).slice(0, 30).map(s => ({ w: num(s?.[0], 1500), r: Math.round(num(s?.[1], 1000)), ...(num(s?.[2], 36000) && { t: Math.round(+s[2]) }), ...(num(s?.[3], 500) && { d: +s[3] }), ...(s?.[4] && { warm: true }) })).filter(s => s.r || s.t || s.d) })).filter(e => e.ex && e.sets.length);
  if (!entries.length) return null; if (entries.at(-1).pair) delete entries.at(-1).pair;
  let w = { id, date: iso(new Date(j.start)), start: j.start, end: j.end, name: String(j.name || '').slice(0, 80), note: '', src: 'ledger', entries, wrist: 'sets' };
  const p = j.plan && S.plans.find(x => x.id === j.plan.id), a = +j.plan?.w, b = +j.plan?.d; if (p && !S.workouts.some(x => owns(p, x) && x.plan.w === a && x.plan.d === b)) w.plan = { id: p.id, w: a, d: b };
  const same = S.workouts.filter(x => x.wrist === 'gym' && x.start && Math.min(x.end, w.end) - Math.max(x.start, w.start) > .5 * Math.min(x.end - x.start, w.end - w.start)), beat = same.find(x => x.pulse); if (beat) w = { ...w, pulse: beat.pulse };
  return { w, drop: same.map(x => x.id) };
}
/* ---------- the page ---------- */
/** One value of a series kept in even steps of time, for each point of the route. */
export const along = (t, run) => run?.c && t ? hearts(t, { c: run.c, step: run.step }) : null;
/** Average heart rate and steps a minute in each stretch of `each` km, with the part at the end. */
export function bySplit(w, each = 1) {
  const t = w.track, hr = hearts(t, w.pulse), cad = along(t, w.run), n = t.m.length - 1, out = [], mean = (l, a, b) => { const x = l?.slice(a, b + 1); return x?.length ? Math.round(x.reduce((p, q) => p + q, 0) / x.length) : 0; };
  for (let k = 0; k * each < t.km - .02; k++) { const a = Math.round(k * each / t.km * n), b = Math.min(n, Math.round((k + 1) * each / t.km * n)); out.push({ hr: mean(hr, a, b), cad: mean(cad, a, b) }); } return out;
}
/** Beats lost one and two minutes after stopping. */
export function calmed(rec) { if (!rec?.length) return null; const at = s => { const l = rec.filter(x => Math.abs(x[0] - s) <= 8); return l.length ? Math.round(l.reduce((a, b) => a + b[1], 0) / l.length) : null; }, a = Math.max(...rec.filter(x => x[0] <= 8).map(x => x[1])), one = at(60), two = at(120); return Number.isFinite(a) ? { from: a, one: one && a - one, two: two && a - two } : null; }
// Where each level starts for ages 20 to 79, a column for every ten years. From the Cooper Institute's tables.
const FIT = { male: [[55.4, 54, 52.5, 48.9, 45.7, 42.1], [51.1, 48.3, 46.4, 43.4, 39.5, 36.7], [45.4, 44, 42.4, 39.2, 35.5, 32.3], [41.7, 40.5, 38.5, 35.6, 32.3, 29.4]], female: [[49.6, 47.4, 45.3, 41.1, 37.8, 36.7], [43.9, 42.4, 39.7, 36.7, 33, 30.9], [39.5, 37.8, 36.3, 33, 30, 28.1], [36.1, 34.4, 33, 30.1, 27.5, 25.9]] };
export const LEVELS = ['Superb', 'Excellent', 'Good', 'Fair', 'Room to grow'];
/** How a VO2 max sits among people of the same age and sex: {i: 0 (highest) to 4, name, cuts: where the top four start, share: percent of the way along the whole scale}. */
export function level(v, sex, age) { const c = FIT[sex]?.map(r => r[Math.max(0, Math.min(5, Math.floor(age / 10) - 2))]); if (!c || !(v > 0) || !(age >= 18)) return null; let i = c.findIndex(x => v >= x); if (i < 0) i = 4; return { i, name: LEVELS[i], cuts: c }; }
/** A rough amount of sweat in ml. About three quarters of the energy used becomes heat, most of which leaves as sweat, and a litre carries away about 580 kcal. */
export function sweat(kcal, secs) { return kcal > 0 && secs >= 900 ? Math.round(kcal * .78 * .8 / 580 * 20) * 50 : 0; }
/** Everything there is to say about a run, ride or walk in figures: [name, value, unit]. */
export function details(w) {
  const r = w.run || {}, t = w.track, s = w.entries[0]?.sets?.[0] || {}, km = s.d || t?.km || 0, secs = r.secs || t?.m.at(-1) || s.t || 0, bike = /cycl|bike/.test(w.entries[0]?.ex || ''), v = km && secs ? km * 3600 / secs : 0, top = r.v || (t ? Math.max(...speeds(t)) : 0), hr = w.pulse?.c.filter(Boolean) || [], n = (x, d = 0) => x.toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d }), T = x => { x = Math.round(x); const h = Math.floor(x / 3600), m = Math.floor(x / 60) % 60, q = String(x % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${q}` : `${m}:${q}`; }, total = r.total || (w.end > w.start ? (w.end - w.start) / 1000 : 0), out = [];
  const add = (name, val, unit = '') => out.push([name, val, unit]); if (secs) add('Moving time', T(secs)); if (total > secs + 5 && total < secs * 4) add('Start to finish', T(total)); if (km) add('Distance', n(km, 2), 'km'); if (v && !bike) add('Average pace', T(3600 / v), '/km'); if (top > 1.5 && !bike) add('Fastest pace', T(3600 / top), '/km'); if (r.pace) { if (r.pace.p) add('Pace you aimed for', r.pace.p.map(T).join(' to '), '/km'); add('Time on pace', Math.round(r.pace.ok / r.pace.all * 100) + '%'); } if (v) add('Average speed', n(v, 1), 'km/h'); if (top) add('Top speed', n(top, 1), 'km/h');
  if (hr.length) add('Average heart rate', Math.round(hr.reduce((a, b) => a + b, 0) / hr.length), 'bpm'); if (w.pulse?.top) add('Highest heart rate', w.pulse.top, 'bpm'); if (w.pulse?.kcal) add('Energy', n(w.pulse.kcal), 'kcal'); if (r.steps) add('Steps', n(r.steps)); if (r.cad) { add('Average cadence', r.cad, 'a minute'); add('Highest cadence', r.cadTop, 'a minute'); if (v > 3) add('Stride', n(v * 1000 / 60 / r.cad, 2), 'm'); }
  const lo = r.lo ?? (t?.al ? Math.round(Math.min(...t.al)) : null), hi = r.hi ?? (t?.al ? Math.round(Math.max(...t.al)) : null); if (r.up ?? t?.up) add('Climbed', n(r.up ?? t.up), 'm'); if (r.down) add('Descended', n(r.down), 'm'); if (lo != null) { add('Lowest point', n(lo), 'm'); add('Highest point', n(hi), 'm'); } if (r.floors > 1) add('Floors', r.floors); if (r.stops) add('Stops', r.stops); if (r.vo2) add('VO2 max', n(r.vo2, 1)); return out;
}
/** Running form, where the watch measures it. [key, name, value, unit, what it means, the series] */
export function form(run) {
  const f = run?.f; if (!f) return []; const out = [], add = (k, name, unit, note, d = 0) => f[k] && out.push([k, name, f[k].avg.toFixed(d), unit, note, f[k].l]);
  add('ct', 'Time on the ground', 'ms', 'How long each foot stays down. Most runners are between 200 and 300, and it falls as you speed up.'); if (f.ct && run.cad > 100) { const air = 60000 / run.cad - f.ct.avg; if (air > 0) out.push(['air', 'Time in the air', air.toFixed(0), 'ms', 'Between one foot leaving the ground and the other landing. Worked out from your cadence.', null]); }
  add('vo', 'Bounce', 'cm', 'How far your body goes up and down each step. Most runners are between 6 and 12, and less wastes less.', 1); add('vr', 'Bounce for each stride', '%', 'Your bounce as a share of your stride. Lower usually means more of your effort takes you forward.', 1); add('sl', 'Stride', 'm', 'How far each step takes you.', 2); return out;
}
