import test from 'node:test'; import assert from 'node:assert/strict';
import { newTrip, take, steady, calls, toGoal, tripTrack, tripWorkout } from '../js/lib/trip.js';
import { sameRoute, repeats, toGpx } from '../js/lib/route.js';
import { nextUp } from '../js/lib/coach.js';
import { prescribe } from '../js/lib/plan.js';
import { many, setText, leftText, buildIndex } from '../js/lib/stats.js';
import { library } from '../js/lib/muscles.js';
const T0 = Date.UTC(2026, 5, 1, 7), RAD = Math.PI / 180, lib = new Map(library().map(x => [x.id, x]));
/** A loop of about `r * 6.28` metres. way: -1 goes round the other way. */
const loop = ({ r = 400, v = 3, t = T0, la = 55.95, lo = -3.2, way = 1, off = 0, laps = 1, kind = 'run' } = {}) => {
  const secs = Math.round(2 * Math.PI * r * laps / v), p = newTrip(kind), calm = steady(kind), kept = [], said = []; for (let i = 0; i <= secs; i++) { const a = way * i * v / r, x = r * Math.sin(a) + off, y = r * (1 - Math.cos(a)), f = calm({ t: t + i * 1000, la: la + y / 111194.9, lo: lo + x / (111194.9 * Math.cos(la * RAD)), ac: 5, al: 50 + 10 * Math.sin(a) }), was = p.d, n = p.laps.length; if (f && take(p, f)) { kept.push(f); const s = calls(p, was, n, 4); if (s) said.push(s); } }
  return { p, kept, said };
};
const wk = (o, id, date) => { const { p, kept } = loop(o); return tripWorkout({ kind: o.kind || 'run', start: (o.t || T0), date }, p, kept, { id, secs: 900, end: (o.t || T0) + 9e5 }); };
test('counts read properly', () => { assert.equal(many(1, 'set'), '1 set'); assert.equal(many(2.5, 'set'), '2.5 sets'); assert.equal(many(1200, 'set'), '1,200 sets'); assert.equal(many(0, 'set'), '0 sets'); assert.equal(setText({ w: 0, r: 1 }), '1 rep'); assert.equal(setText({ w: 0, r: 9 }), '9 reps'); assert.equal(leftText({ left: 4 }), '4 or more left'); assert.equal(leftText({ left: 0 }), 'nothing left'); assert.equal(leftText({}), ''); });
test('a goal is spoken halfway and at the end, once each, with the kilometre it falls on', () => {
  const { said, p } = loop({ laps: 2 }); assert.ok(p.d > 4900); assert.equal(said.length, 5); assert.match(said[0], /^Kilometre 1\. 5 minutes 3\d seconds\.$/); assert.match(said[1], /^Kilometre 2\. .*Halfway\.$/); assert.match(said[3], /^Kilometre 4\. .* That is your 4 kilometres done, in 22 minutes \d+ seconds?\.$/);
  const g = toGoal(p, 4); assert.equal(g.left, 0); assert.equal(g.part, 1); const q = loop({ r: 200 }).p, h = toGoal(q, 5); assert.ok(Math.abs(h.all - 5000 / 3) < 30, `${h.all}`); assert.equal(toGoal(newTrip('run'), 5).all, null); assert.equal(calls(newTrip('run'), 0, 0), '');
});
test('the same route is found again, but not a different one, a longer one or the other way round', () => {
  const a = wk({}, 'a', '2026-06-01'), T = o => wk(o, 'x', '2026-06-08').track; assert.ok(sameRoute(a.track, T({ v: 3.4 }))); assert.ok(sameRoute(a.track, T({ off: 25 }))); assert.ok(!sameRoute(a.track, T({ way: -1 }))); assert.ok(!sameRoute(a.track, T({ r: 480 }))); assert.ok(!sameRoute(a.track, T({ la: 55.96 }))); assert.ok(!sameRoute(a.track, { km: 2.5, m: [] })); assert.ok(!sameRoute(null, a.track));
  const l = [a, wk({ v: 3.4 }, 'b', '2026-06-08'), wk({ way: -1 }, 'c', '2026-06-09'), wk({ v: 7, kind: 'ride' }, 'd', '2026-06-10')], r = repeats(l[1], l); assert.deepEqual(r.map(x => x.id), ['a', 'b']); assert.ok(r[1].pace < r[0].pace); assert.deepEqual(repeats(l[2], l), []);
});
test('a route file holds the same route, its times, heights and heart rate, and a safe name', () => {
  const w = wk({}, 'a', '2026-06-01'); w.name = 'Hill & <back>'; w.pulse = { c: Array(100).fill(150), step: 10, top: 150 }; const x = toGpx(w), pts = [...x.matchAll(/<trkpt lat="([\d.-]+)" lon="([\d.-]+)"><ele>([\d.-]+)<\/ele><time>([^<]+)<\/time><extensions>.*?<gpxtpx:hr>(\d+)</g)].map(m => ({ la: +m[1], lo: +m[2], al: +m[3], t: Date.parse(m[4]), hr: +m[5] }));
  assert.equal(pts.length, w.track.m.length); assert.match(x, /<name>Hill &amp; &lt;back&gt;<\/name><type>running</); assert.equal(pts[0].t, T0); assert.equal(pts[0].hr, 150); const t = tripTrack(pts.map(p => ({ ...p, ac: 5 }))); assert.ok(Math.abs(t.km - w.track.km) < .02, `${t.km} ${w.track.km}`); assert.ok(sameRoute(t, w.track));
});
test('how hard it was changes the next weight', () => {
  const sq = lib.get('barbell squat'), ss = (...l) => buildIndex([{ id: 'w', date: '2026-06-01', entries: [{ ex: sq.id, sets: l.map(([r, left]) => ({ w: 100, r, ...(left != null && { left }) })) }] }]).get(sq.id), n = (...l) => nextUp(sq, ss(...l), '2026-06-04');
  assert.equal(n([8], [8], [6]).w, 100); const up = n([6, 4], [6, 4], [6, 4]); assert.equal(up.w, 102.5); assert.match(up.why, /4 or more left/); const hold = n([6, 2], [6, 1], [6, 0]); assert.deepEqual([hold.w, hold.r], [100, 6]); assert.equal(n([6, 4], [6], [6, 4]).w, 100, 'half an answer changes nothing');
  const it = { ex: sq.id, slot: 'squat', sets: 3, lo: 6, hi: 10, rest: 120 }, p = { weeks: 8, level: 'some', days: [] }, mine = new Map([['w', 1]]), go = (...l) => prescribe(sq, it, p, 2, ss(...l).map(s => ({ ...s, wid: 'w' })), mine, '2026-06-04');
  assert.equal(go([7], [7], [7]).sets[0].w, 100); assert.ok(go([7, 4], [7, 4], [7, 4]).sets[0].w > 100); const same = go([7, 1], [7, 1], [7, 0]); assert.deepEqual([same.sets[0].w, same.sets[0].r], [100, 7]); assert.equal(go([7, 2], [7, 2], [7, 2]).sets[0].w, 100, 'as much left as the plan asks for');
});
