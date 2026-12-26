import test from 'node:test'; import assert from 'node:assert/strict';
import { speeds, quickest, bestOf } from '../js/lib/route.js';
const even = (km, pace, n = 201) => ({ km, m: Array.from({ length: n }, (_, i) => i * km / (n - 1) * pace) });
test('the fastest stretch is found wherever it is, and never made up for a route that is too short', () => {
  assert.equal(quickest(even(5, 300), 1), 300); assert.equal(quickest(even(5, 300), 5), 1500); assert.equal(quickest(even(4.9, 300), 5), null);
  const t = even(4, 300, 241); for (let i = 1, s = 0; i < 241; i++) { const d = i * 4 / 240; s += 4 / 240 * (d > 2 && d <= 3.0001 ? 240 : 330); t.m[i] = s; }
  assert.equal(quickest(t, 1), 240); assert.equal(bestOf([{ track: even(5, 300) }, { track: t }], 1), 240); assert.equal(bestOf([], 1), null);
});
test('speed along a route is steady when the pace is, and a flat patch in time does not divide by nothing', () => {
  for (const v of speeds(even(5, 300))) assert.ok(Math.abs(v - 12) < .01); const t = { km: 1, m: Array(50).fill(0) }; assert.ok(speeds(t).every(Number.isFinite));
});
import { hearts, bandsOf } from '../js/lib/route.js'; import { trackOf } from '../js/lib/tracks.js'; import { places } from '../js/ui/map.js';
test('a route goes back on the map where it was, to within a few metres', () => {
  const T = 1.7e12, pts = Array.from({ length: 3000 }, (_, i) => ({ t: T + i * 1000, la: 55.95 + Math.sin(i / 480) * .02, lo: -3.19 + (1 - Math.cos(i / 480)) * .03, al: 50 })), l = places(trackOf(pts, 0));
  for (const [lo, la] of l) assert.ok(Math.min(...pts.map(p => Math.hypot((p.la - la) * 111195, (p.lo - lo) * 111195 * Math.cos(la * Math.PI / 180)))) < 9);
  assert.ok(Math.abs(l[0][1] - 55.95) < 1e-4 && Math.abs(l[0][0] + 3.19) < 1e-4);
});
test('heart rate along a route allows for time spent standing still', () => {
  const T = 1.7e12, pts = []; let t = T; for (let i = 0; i < 400; i++) { if (i === 200) t += 300e3; pts.push({ t, la: 51.5 + i * 1e-4, lo: 0, al: 9 }); t += 3000; } const k = trackOf(pts, 0); assert.ok(k.e.at(-1) - k.m.at(-1) >= 290);
  const c = Array.from({ length: 150 }, (_, i) => i < 60 ? 120 : i < 90 ? 90 : 160), h = hearts(k, { c, step: 10 }); assert.equal(h[10], 120); assert.equal(h.at(-1), 160); assert.ok(!h.includes(90)); assert.equal(hearts(k, { c: c.map((b, i) => i % 2 ? b : 0).map((b, i) => i > 40 ? 0 : b), step: 10 }), null); assert.equal(hearts(k, null), null);
});
test('a line is coloured by fifths, and an even one is a single colour', () => { assert.deepEqual([...new Set(bandsOf([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))], [0, 1, 2, 3, 4]); assert.deepEqual(bandsOf([5, 5, 5]), [2, 2, 2]); });
