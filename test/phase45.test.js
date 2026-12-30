import test from 'node:test'; import assert from 'node:assert/strict'; import * as R from '../js/lib/runs.js';
const run = (id, date, km, secs, o = {}) => ({ id, date, entries: [{ ex: 'running (outdoor)', sets: [{ d: km, t: secs }] }], ...o });
test('best times come from whole runs, longer runs, laps and routes', () => {
  const l = [run('a', '2026-12-01', 5, 1500), run('b', '2026-12-08', 10, 2900), run('c', '2026-12-10', 3, 1200, { run: { parts: [{ k: 'F', m: 1000, s: 250 }] } })], b = R.bests(l), at = km => b.find(x => x.km === km).best;
  assert.equal(at(5).id, 'b'); assert.equal(at(5).secs, 1450); assert.equal(at(5).even, true); assert.equal(at(10).secs, 2900); assert.equal(at(10).even, false); assert.equal(at(1).id, 'c'); assert.equal(at(1).secs, 250); assert.equal(at(42.195), null);
  // The second half of this route is quicker than the first.
  const m = Array.from({ length: 21 }, (_, i) => i <= 10 ? i * 180 : 1800 + (i - 10) * 150), t = run('t', '2026-12-11', 10, 3300, { track: { km: 10, m } }); assert.equal(R.over(t, 5).secs, 1500); assert.equal(R.over(t, 5).even, false);
});
test('nonsense figures, other exercises and mixed sessions are handled', () => {
  assert.equal(R.mine([run('a', '2026-12-01', 5, 300), run('b', '2026-12-01', 0, 1500), { id: 'c', date: '2026-12-01', entries: [{ ex: 'deadlift', sets: [{ w: 100, r: 5 }] }] }]).length, 0);
  const mix = { id: 'm', date: '2026-12-01', entries: [{ ex: 'running (treadmill)', sets: [{ d: 1, t: 300 }, { d: 1, t: 310 }] }, { ex: 'deadlift', sets: [{ w: 100, r: 5 }] }] }; assert.equal(R.mine([mix]).length, 1); assert.equal(R.over(mix, 1).secs, 300); assert.equal(R.against(mix, []), null);
});
test('times to expect follow from recent running, and say when a distance is a stretch', () => {
  const x = R.expected([run('a', '2026-12-01', 5, 1500), run('b', '2026-12-03', 6, 2400)], '2026-12-20'); assert.equal(x.rows.find(r => r.km === 5).secs, 1500); const ten = x.rows.find(r => r.km === 10).secs; assert.ok(ten > 3100 && ten < 3150); assert.ok(x.rows.at(-1).far); assert.ok(!x.rows.find(r => r.km === 10).far);
  assert.equal(R.expected([], '2026-12-20'), null); assert.equal(R.expected([run('a', '2025-01-01', 5, 1500)], '2026-12-20'), null); assert.equal(R.expected([run('a', '2026-05-01', 5, 1500)], '2026-12-20').from.days, 365);
});
test('one run is compared with what came before it, not with itself', () => {
  const old = run('a', '2026-12-01', 5, 1500), easy = run('b', '2026-12-08', 5, 1950), quick = run('c', '2026-12-10', 5, 1450), l = [old, easy, quick]; assert.equal(R.against(old, l), null); assert.equal(R.against(easy, l).sort, 'easy'); assert.equal(R.against(easy, l).best, 1500); assert.equal(R.against(quick, l).sort, 'best');
  const w = R.weeksOf(l, '2026-12-10', 4); assert.equal(w.length, 4); assert.equal(w.at(-1).km, 10); assert.equal(R.sumOf(l).long, 5); assert.equal(R.sumOf(l).n, 3);
});
