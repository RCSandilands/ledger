import test from 'node:test'; import assert from 'node:assert/strict';
import { newTrip, take, steady, speedNow, smooth, tripTrack, tripWorkout } from '../js/lib/trip.js';
import { without } from '../js/lib/watch.js';
const T0 = Date.UTC(2026, 5, 1, 7, 0), LA = 55.95, M = 1 / 111194.9, rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7), noise = m => (rnd() + rnd() + rnd() - 1.5) * m;
/** Straight north at `v` metres a second, one reading a second, each out by up to about `n` metres. */
const go = (secs, v, { t = T0, m = 0, n = 0, ac = 5, al = 50 } = {}) => Array.from({ length: secs + 1 }, (_, i) => ({ t: t + i * 1000, la: LA + (m + i * v + noise(n)) * M, lo: -3.2 + noise(n) * M / Math.cos(LA * Math.PI / 180), ac, al: al + noise(8) }));
const run = (l, kind = 'run') => { const p = newTrip(kind), calm = steady(kind), kept = l.map(calm).filter(f => f && take(p, f)); return { p, kept }; };
test('a steady run measures right, with a jumpy signal too', () => {
  let { p } = run(go(1200, 3)); assert.ok(Math.abs(p.d - 3600) < 10, `${p.d}`); assert.equal(p.laps.length, 3); p.laps.forEach(s => assert.ok(Math.abs(s - 333.3) < 3, `${s}`));
  p = run(go(1200, 3, { n: 3, ac: 6 })).p; assert.ok(p.d > 3560 && p.d < 3850, `${p.d}`);
});
test('standing still adds next to nothing', () => { const { p } = run(go(600, 0, { n: 3, ac: 8 })); assert.ok(p.d < 60, `${p.d}`); });
test('the phone saying it is still is believed, and an old reading of a trip is counted the same again', () => { const { p } = run(go(600, 0, { n: 12, ac: 15 }).map(f => ({ ...f, v: .1 }))); assert.equal(p.d, 0); const { p: a, kept } = run(go(1200, 3, { n: 3 })), b = newTrip('run'); kept.forEach(f => assert.ok(take(b, f))); assert.equal(a.d, b.d); });
test('leaps, vague readings and old readings are ignored', () => {
  const l = go(120, 3); l[60] = { ...l[60], la: LA + .01 }; l[70].ac = 80; l[80].t -= 60000; const { p } = run(l); assert.ok(Math.abs(p.d - 360) < 12, `${p.d}`);
  assert.equal(take(newTrip('run'), { t: 1, la: NaN, lo: 0, ac: 5 }), false);
});
test('the way covered during a pause is not counted, live or saved', () => {
  const a = go(300, 3), b = go(300, 3, { t: T0 + 900000, m: 2900 }); b[0].b = 1; const { p, kept } = run([...a, ...b]), t = tripTrack(kept); assert.ok(Math.abs(p.d - 1800) < 18, `${p.d}`); assert.ok(Math.abs(t.km * 1000 - p.d) < 2); assert.ok(Math.abs(t.m.at(-1) - p.m) < 2); assert.ok(Math.abs(p.m - 600) < 10);
});
test('a gap in the signal is joined up and owned up to', () => { const l = go(600, 3).filter((_, i) => i < 200 || i > 300), { p } = run(l); assert.ok(Math.abs(p.d - 1800) < 12); assert.ok(p.gap > 280 && p.gap < 320, `${p.gap}`); });
test('speed now', () => { const { p } = run(go(60, 3)); assert.ok(Math.abs(speedNow(p, T0 + 60000) - 10.8) < .3); assert.equal(speedNow(p, T0 + 90000), 0); assert.equal(speedNow(newTrip('run'), 0), 0); });
test('heights are smoothed, so flat ground stays flat', () => { const { kept } = run(go(1200, 3)); assert.ok(!(tripTrack(kept).up > 6)); assert.equal(smooth([{ t: 1, al: null }])[0].al, null); });
test('a recording becomes a workout, and outlives taking watch data out', () => {
  const { p, kept } = run(go(1200, 3)), g = { kind: 'run', start: T0, date: '2026-06-01' }, w = tripWorkout(g, p, kept, { id: 'x', secs: 1230, end: T0 + 1230000 }); assert.equal(w.entries[0].ex, 'running (outdoor)'); assert.equal(w.entries[0].sets[0].d, 3.59); assert.ok(w.entries[0].sets[0].t <= 1200 && w.entries[0].sets[0].t > 1190); assert.equal(w.track.split.length, 3); assert.ok(w.track.m.length <= 600);
  const o = without({ days: {}, bodyweight: [], workouts: [w] }); assert.ok(o.workouts[0]?.track, 'kept');
  const s = tripWorkout(g, newTrip('walk'), [], { id: 'y', kind: 'walk', secs: 300, end: T0 }); assert.equal(s.track, undefined); assert.equal(s.entries[0].sets[0].d, undefined); assert.equal(s.entries[0].sets[0].t, 300);
});
