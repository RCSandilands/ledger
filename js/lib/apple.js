// Reads the file the iPhone's Health app exports. It holds every reading ever taken and can pass a gigabyte, so it is read as it streams past and never held whole.
import { blank, put, sign, finish, session, kindFrom, dateOf, okDate } from './watch.js';
const MIN = 6e4, HOUR = 36e5, Q = 'HKQuantityTypeIdentifier';
/** Health app files are known by what is inside: the name changes with the phone's language, and a second, unrelated XML sits beside it. */
export const isApple = async f => /\.xml$/i.test(f.name) && f.name.split('/').length <= 2 && f.size !== 0 && /<!DOCTYPE HealthData|<HealthData[ >]/.test(await f.head());
/** "2026-05-01 22:31:00 +0100" as [clock time written as UTC, minutes ahead of UTC]. */
export function stamp(s) {
  const n = (a, b) => +s.slice(a, b), t = Date.UTC(n(0, 4), n(5, 7) - 1, n(8, 10), n(11, 13), n(14, 16), n(17, 19)); if (!(t > 0)) return null;
  const z = s.slice(20); return [t, /^[+-]\d{4}$/.test(z) ? (z[0] === '-' ? -1 : 1) * (+z.slice(1, 3) * 60 + +z.slice(3)) : 0];
}
const attr = (t, name) => { const k = ` ${name}="`, i = t.indexOf(k); if (i < 0) return ''; const a = i + k.length; return t.slice(a, t.indexOf('"', a)); };
const KM = { km: 1, m: .001, mi: 1.609344, yd: .0009144, ft: .0003048, cm: 1e-5 }, KG = { kg: 1, g: .001, lb: .45359237, oz: .028349523, st: 6.35029318 }, KCAL = { kcal: 1, Cal: 1, kJ: 1 / 4.184, J: 1 / 4184, cal: .001 }, SECS = { min: 60, s: 1, sec: 1, hr: 3600, h: 3600 };
const share = v => v <= 1 ? v * 100 : v; // Percentages are written as 0.97.
const STAGE = { AsleepCore: 2, AsleepDeep: 3, AsleepREM: 1, Awake: 0, Asleep: 2, AsleepUnspecified: 2 };
export async function readApple(f, say) {
  const r = blank('Apple Health'), sums = { steps: new Map(), act: new Map(), rest: new Map(), floors: new Map() }, means = { hrv: new Map(), spo2: new Map(), br: new Map() }, last = { rhr: new Map(), vo2: new Map(), fat: new Map(), lean: new Map(), kg: new Map() }, beats = new Map(), sleep = new Map(), rings = new Map();
  // A phone and a watch both count the same steps, so each hour uses whichever counted most, never the two added up.
  const add = (m, t, src, v) => { const h = Math.floor(t / HOUR); let o = m.get(h); if (!o) m.set(h, o = {}); o[src] = (o[src] || 0) + v; };
  const mean = (m, t, v) => { const d = dateOf(t), o = m.get(d); if (o) { o[0] += v; o[1]++; } else m.set(d, [v, 1]); }, late = (m, t, v) => { const d = dateOf(t), o = m.get(d); if (!o || t >= o[1]) m.set(d, [v, t]); };
  const KINDS = {
    StepCount: (t, v, x) => add(sums.steps, t, attr(x, 'sourceName'), v), FlightsClimbed: (t, v, x) => add(sums.floors, t, attr(x, 'sourceName'), v),
    ActiveEnergyBurned: (t, v, x) => add(sums.act, t, attr(x, 'sourceName'), v * (KCAL[attr(x, 'unit')] || 1)), BasalEnergyBurned: (t, v, x) => add(sums.rest, t, attr(x, 'sourceName'), v * (KCAL[attr(x, 'unit')] || 1)),
    HeartRate: (t, v) => { if (v > 25 && v < 220) { const k = Math.floor(t / (10 * MIN)), o = beats.get(k); if (o) { o[0] += v; o[1]++; } else beats.set(k, [v, 1]); } },
    RestingHeartRate: (t, v) => late(last.rhr, t, v), VO2Max: (t, v) => late(last.vo2, t, v), BodyFatPercentage: (t, v) => late(last.fat, t, share(v)), LeanBodyMass: (t, v, x) => late(last.lean, t, v * (KG[attr(x, 'unit')] || 1)), BodyMass: (t, v, x) => late(last.kg, t, v * (KG[attr(x, 'unit')] || 1)),
    HeartRateVariabilitySDNN: (t, v) => mean(means.hrv, t, v), OxygenSaturation: (t, v) => mean(means.spo2, t, share(v)), RespiratoryRate: (t, v) => mean(means.br, t, v),
  };
  let w = null;
  const shut = () => { if (!w) return; let kind = w.kind; if (w.inside) kind = { run: 'tread', bike: 'spin' }[kind] || kind; const o = session({ ...w, id: `a${w.s}`, kind, src: 'Apple Health' }); if (o) r.workouts.push(o); w = null; };
  const tag = x => {
    if (x.startsWith('<Record ')) {
      const type = attr(x, 'type');
      if (type.startsWith(Q)) { const fn = KINDS[type.slice(Q.length)]; if (!fn) return; const v = parseFloat(attr(x, 'value')), t = stamp(attr(x, 'startDate')); if (v > 0 && t) fn(t[0], v, x); }
      else if (type === 'HKCategoryTypeIdentifierSleepAnalysis') { const k = attr(x, 'value').replace('HKCategoryValueSleepAnalysis', ''), a = stamp(attr(x, 'startDate')), b = stamp(attr(x, 'endDate')); if (k in STAGE && a && b && b[0] > a[0]) { const s = attr(x, 'sourceName'); (sleep.get(s) || sleep.set(s, []).get(s)).push([STAGE[k], a[0], b[0], /Core|Deep|REM/.test(k)]); } }
    } else if (x.startsWith('<Workout ')) {
      shut(); const a = stamp(attr(x, 'startDate')), b = stamp(attr(x, 'endDate')), name = attr(x, 'workoutActivityType').replace('HKWorkoutActivityType', ''); if (!a || !b) return;
      const km = parseFloat(attr(x, 'totalDistance')) * (KM[attr(x, 'totalDistanceUnit')] || 1), kcal = parseFloat(attr(x, 'totalEnergyBurned')) * (KCAL[attr(x, 'totalEnergyBurnedUnit')] || 1), secs = parseFloat(attr(x, 'duration')) * (SECS[attr(x, 'durationUnit')] || 60);
      w = { kind: /Wheelchair/.test(name) ? null : kindFrom(name.replace(/([a-z])([A-Z])/g, '$1 $2')), s: a[0] - a[1] * MIN, e: b[0] - b[1] * MIN, off: a[1], secs: secs || 0, km: km || 0, kcal: kcal || 0, hr: 0 }; if (x.endsWith('/>')) shut();
    } else if (w && x.startsWith('<WorkoutStatistics ')) {
      const k = attr(x, 'type').slice(Q.length), sum = parseFloat(attr(x, 'sum')) || 0, u = attr(x, 'unit'); if (k.startsWith('Distance')) w.km = Math.max(w.km, sum * (KM[u] || 1)); else if (k === 'ActiveEnergyBurned') w.kcal = Math.max(w.kcal, sum * (KCAL[u] || 1)); else if (k === 'HeartRate') w.hr = parseFloat(attr(x, 'average')) || w.hr;
    } else if (w && x.startsWith('<MetadataEntry ')) { if (attr(x, 'key') === 'HKIndoorWorkout' && attr(x, 'value') === '1') w.inside = true; }
    else if (x === '</Workout>') shut();
    else if (x.startsWith('<ActivitySummary ')) { const v = parseFloat(attr(x, 'activeEnergyBurned')) * (KCAL[attr(x, 'activeEnergyBurnedUnit')] || 1); if (v > 0) rings.set(attr(x, 'dateComponents'), v); }
  };
  say?.('Reading Apple Health'); const from = (await f.stream()).getReader(), dec = new TextDecoder(); let buf = '', done = 0, told = 0;
  for (;;) {
    const { value, done: end } = await from.read(); if (value) { done += value.length; buf += dec.decode(value, { stream: true }); }
    let i = 0; for (;;) {
      const a = buf.indexOf('<', i); if (a < 0) { i = buf.length; break; }
      // A tag ends at a > that closes a quote, or at the first one for tags without any.
      let b = buf.indexOf('>', a); if (buf[a + 1] !== '/' && buf[a + 1] !== '!') while (b > 0 && buf[b - 1] !== '"' && !(buf[b - 1] === '/' && buf[b - 2] === '"') && buf.slice(a, b).includes('"')) b = buf.indexOf('>', b + 1);
      if (b < 0) { i = a; break; } tag(buf.slice(a, b + 1)); i = b + 1;
    }
    buf = buf.slice(i); if (end) break; if (buf.length > 5e6) throw new Error('That Apple Health file looks damaged. Export it again from the Health app.');
    if (f.size) { const p = Math.floor(done / f.size * 10) * 10; if (p > told && p < 100) { told = p; say?.(`Reading Apple Health, ${p}%`); await new Promise(ok => setTimeout(ok)); } }
  }
  shut();
  const daily = m => { const by = new Map(); for (const [h, o] of m) { const d = dateOf(h * HOUR), was = by.get(d) || [0, 0]; by.set(d, [was[0] + Math.max(...Object.values(o)), was[1] + 1]); } return by; };
  const act = daily(sums.act), rest = daily(sums.rest);
  for (const [d, [n]] of daily(sums.steps)) if (okDate(d) && n < 2e5) put(r, d, { steps: Math.round(n) });
  for (const [d, [n]] of daily(sums.floors)) if (okDate(d)) sign(r, d, 'floors', n);
  for (const d of new Set([...act.keys(), ...rings.keys()])) if (okDate(d)) { const v = rings.get(d) || act.get(d)?.[0]; sign(r, d, 'act', v); if (rest.get(d)?.[1] >= 20) sign(r, d, 'burn', v + rest.get(d)[0]); }
  for (const [d, [v]] of last.rhr) if (okDate(d) && v < 150) put(r, d, { rhr: Math.round(v) });
  for (const [d, [a, n]] of means.hrv) if (okDate(d) && a / n > 3 && a / n < 300) put(r, d, { hrv: Math.round(a / n) });
  for (const k of ['spo2', 'br']) for (const [d, [a, n]] of means[k]) if (okDate(d)) sign(r, d, k, a / n);
  for (const k of ['vo2', 'fat', 'lean']) for (const [d, [v]] of last[k]) if (okDate(d)) sign(r, d, k, v);
  for (const [d, [v]] of last.kg) if (okDate(d) && v > 25 && v < 400) r.weights.set(d, Math.round(v * 100) / 100);
  // Each stage is its own entry. Entries from one device with less than an hour and a half between them are one sleep.
  for (const l of sleep.values()) { let o = null; for (const [k, a, b, real] of l.sort((x, y) => x[1] - y[1])) { if (!o || a - o.e > 90 * MIN) r.sleep.push(o = { s: a, e: b, st: [], real: false }); o.e = Math.max(o.e, b); o.st.push([k, a, b]); o.real ||= real; } }
  for (const o of r.sleep) {
    while (o.st.length && !o.st[0][0]) o.st.shift(); while (o.st.length && !o.st.at(-1)[0]) o.st.pop(); if (!o.st.length) { o.e = o.s; continue; } o.s = o.st[0][1]; o.e = Math.max(...o.st.map(p => p[2]));
    if (!o.real) { let at = 0, m = 0; for (const [k, a, b] of o.st) { if (!k) continue; m += Math.max(0, b - Math.max(a, at)); at = Math.max(at, b); } o.tot = [Math.max(0, (o.e - o.s - m) / MIN), 0, m / MIN, 0]; o.st = []; }
    let s = 0, n = 0; for (let k = Math.ceil(o.s / (10 * MIN)); k < o.e / (10 * MIN); k++) { const b = beats.get(k); if (b) { s += b[0]; n += b[1]; } } if (n >= 3) o.hr = s / n;
  }
  return finish(r);
}
