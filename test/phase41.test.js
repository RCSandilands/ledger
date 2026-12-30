import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/lib/summary.js'; import { addDays } from '../js/lib/dates.js';
const now = '2026-12-10', days = {}; for (let i = 0; i < 800; i++) { const d = addDays(now, -i); days[d] = { date: d, steps: d >= '2026-12-01' ? 9000 : 6000, sleep: 7, rhr: 60 }; } days['2026-12-11'] = { date: '2026-12-11', steps: 99999 };
const lift = (id, date) => ({ id, date, start: Date.parse(date + 'T10:00Z'), end: Date.parse(date + 'T11:00Z'), entries: [{ ex: 'bench', sets: [{ w: 100, r: 5 }, { w: 100, r: 5 }] }] });
const S = { days, workouts: [lift('c', '2026-12-08'), lift('b', '2026-12-02'), lift('a', '2026-11-05'), lift('z', '2026-11-28')].sort((a, b) => a.date < b.date ? 1 : -1), diary: {}, bodyweight: [{ date: '2026-11-28', v: 82 }, { date: '2026-12-09', v: 80.5 }], profile: {} }, ex = new Map([['bench', { id: 'bench', cat: 'Chest' }]]), o = M.lists(S, ex, now), first = M.firstOf(o);
test('a month under way is set against the same days of the last one', () => {
  const p = M.period('month', 0, now, first); assert.deepEqual([p.from, p.to, p.end, p.was], ['2026-12-01', now, '2026-12-31', ['2026-11-01', '2026-11-10']]); assert.deepEqual(M.period('month', -1, now, first).was, ['2026-10-01', '2026-10-31']);
  const n = M.reading('n', o.n, p); assert.equal(n.v, 2); assert.equal(n.d, 1, 'one by 10 November, not two for all of it'); assert.equal(M.reading('secs', o.secs, p).v, 7200); assert.equal(M.reading('lifted', o.lifted, p).v, 2000);
  const s = M.reading('steps', o.steps, p); assert.equal(s.v, 9000, 'nothing after today counts'); assert.equal(s.d, 3000); assert.equal(M.reading('kg', o.kg, p).d, -1.5, 'from the last weight before the month'); assert.equal(M.reading('hrv', o.hrv, p), null);
});
test('years, weeks and all of it', () => {
  assert.deepEqual(M.period('year', 0, now, first).was, ['2025-01-01', '2025-12-10']); assert.deepEqual(M.period('year', 0, '2028-02-29', first).was, ['2027-01-01', '2027-02-28']); assert.deepEqual(M.period('month', 0, '2026-03-31', first).was, ['2026-02-01', '2026-02-28']); assert.deepEqual(M.period('month', 0, '2026-03-30', first).was, ['2026-02-01', '2026-02-28']);
  const w = M.period('week', -1, now, first); assert.deepEqual([w.from, w.to, w.was[0]], ['2026-11-27', '2026-12-03', '2026-11-20']); const a = M.period('all', 0, now, first), c = M.columns(a); assert.equal(c.unit, 'year'); assert.deepEqual(c.cols.map(x => x[0].slice(0, 4)), ['2024', '2025', '2026']); assert.equal(M.reading('steps', o.steps, a).d, null);
  assert.equal(M.columns(M.period('month', 0, now, first)).cols.length, 31); assert.equal(M.columns(M.period('year', 0, now, first)).cols.length, 12); assert.equal(M.columns(M.period('all', 0, now, '2026-05-01')).unit, 'month');
  const m = M.across('n', o.n, M.columns(M.period('year', 0, now, first)).cols); assert.equal(m[11], 2); assert.equal(m[10], 2); assert.equal(m[0], null);
});
test('changes and best days are only shown with something to go on', () => {
  const p = M.period('month', 0, now, first), l = M.moved(o, p).map(x => x.k); assert.ok(l.includes('steps') && l.includes('secs')); assert.ok(!l.includes('n') && !l.includes('sleep') && !l.includes('kg')); const b = M.bests(o, p); assert.equal(b.find(x => x.k === 'steps').v, 9000); assert.ok(!b.some(x => x.k === 'lifted'), 'two days is not enough to call one the best');
  assert.equal(M.reading('steps', o.steps, M.period('year', -1, now, first)).d, 0); assert.equal(M.reading('sleep', [{ date: '2026-12-01', v: 7 }], p).d, null); assert.equal(M.firstOf(M.lists({ days: {}, workouts: [], diary: {}, bodyweight: [], profile: {} }, ex, now)), '9');
});
test('time is only compared when nearly every session has one', () => {
  const none = (id, date) => { const { start, end, ...w } = lift(id, date); return w; }, T = { ...S, workouts: [lift('c', '2026-12-08'), none('b', '2026-12-02'), none('a', '2026-11-05'), none('d', '2026-11-04'), none('e', '2026-11-03')] }, q = M.lists(T, ex, now), p = M.period('month', 0, now, first);
  assert.equal(M.timed(q, p.from, p.to), false); assert.equal(M.fair(q, p), false); assert.equal(M.fair(o, p), true); const l = M.moved(q, p); assert.ok(!l.some(x => x.k === 'secs')); assert.equal(l.find(x => x.k === 'n').d, -1);
});
