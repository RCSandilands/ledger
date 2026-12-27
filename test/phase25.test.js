import test from 'node:test'; import assert from 'node:assert/strict';
import * as Y from '../js/lib/years.js'; import { thin } from '../js/lib/stats.js'; import { readings } from '../js/lib/comp.js'; import { addDays } from '../js/lib/dates.js';
const now = '2026-12-27', S = { days: {}, bodyweight: [], profile: {} }; for (let i = 0; i < 2000; i++) { const d = addDays(now, -i); S.days[d] = { date: d, sleep: d < '2025' ? 6 : 8, steps: 5000, ...(i % 7 === 0 && { fat: 20 }) }; if (i % 5 === 0) S.bodyweight.unshift({ date: d, v: 80 }); }
test('every day ever recorded is reachable and put in readable groups', () => {
  const l = Y.all(S, 'sleep', now); assert.equal(l.length, 2000); assert.ok(l[0].date < l.at(-1).date);
  const g = Y.grouped(l, l[0].date, now); assert.equal(g.by, 'month'); assert.equal(g.rows.reduce((a, r) => a + r.n, 0), 2000); assert.equal(g.rows.length, 66); assert.equal(g.rows.at(-1).to, now);
  assert.equal(Y.grouped(l, '2025-01-01', '2025-12-31').by, 'week'); const d = Y.grouped(l, '2024-02-01', '2024-02-29'); assert.equal(d.by, 'day'); assert.equal(d.rows.length, 29); assert.equal(d.rows[0].v, 6);
});
test('groups with nothing in them stay empty and are not zero', () => { const g = Y.grouped([{ date: '2026-01-01', v: 5 }, { date: '2026-01-03', v: 7 }], '2026-01-01', '2026-01-03'); assert.deepEqual(g.rows.map(r => r.v), [5, null, 7]); });
test('years are averaged, newest first', () => { const y = Y.years(Y.all(S, 'sleep', now)); assert.equal(y[0].y, '2026'); assert.equal(y.at(-1).v, 6); assert.equal(y.find(x => x.y === '2025').n, 365); });
test('only measures with readings are offered, body ones included', () => { const k = Y.have(S, now).map(x => x[0]); assert.deepEqual(k, ['sleep', 'steps', 'kg', 'fat', 'fatkg', 'lean']); assert.equal(readings(S, 'fatkg').length, 286); });
test('long lines average weight and keep the best of a lift', () => { const p = Array.from({ length: 200 }, (_, i) => ({ date: addDays('2026-01-01', i), v: i % 2 ? 80 : 82 })); assert.equal(thin(p)[0].v, 82); assert.ok(Math.abs(thin(p, 120, true)[0].v - 81) < .2); });
