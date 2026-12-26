import test from 'node:test'; import assert from 'node:assert/strict'; import * as C from '../js/lib/coach.js'; import { library } from '../js/lib/muscles.js'; import { buildIndex } from '../js/lib/stats.js'; import { addDays } from '../js/lib/dates.js'; import { KIT } from '../js/lib/plan.js';
const ex = library(), X = new Map(ex.map(e => [e.id, e])), now = '2026-06-15', sq = X.get('barbell squat'), W = (date, id, sets) => ({ id: date + id, date, entries: [{ id: 'e', ex: id, sets }] }), S = (w, ...r) => r.map(q => ({ w, r: q }));
const ctx = workouts => ({ workouts: [...workouts].reverse(), exMap: X, exercises: ex, index: buildIndex(workouts), now });
test('muscles tire with sets and recover with days', () => { const at = d => C.readiness([W(addDays(now, -d), 'barbell squat', S(100, 5, 5, 5, 5, 5))], X, now).quads; assert.equal(at(0), 0); assert.ok(at(1) > 0 && at(1) < .7); assert.equal(at(3), 1); assert.equal(C.readiness([], X, now).chest, 1); });
test('the day after legs it does not offer legs, and every session is doable with the kit', () => {
  const c = ctx([-20, -16, -12, -8, -4, -1].map(d => W(addDays(now, d), 'barbell squat', S(100, 5, 5, 5, 5, 5)))); assert.ok(!['legs', 'la', 'a'].includes(C.rank(c.workouts, X, now)[0].k));
  for (const [kind] of C.KINDS) for (const mins of [30, 45, 60]) for (const kit of [KIT.map(k => k[0]), ['dumbbell'], []]) { const s = C.session({ kind, mins, kit, aim: 'muscle', level: 'some' }, c); assert.equal(s.kind, kind); if (kit.length) assert.ok(s.items.length >= 2, kind + mins + kit); assert.ok(s.items.every(i => X.has(i.ex))); }
});
test('next step: a rep, then weight, and lighter after a break', () => {
  const n = (sets, d = 5) => C.nextUp(sq, buildIndex([W(addDays(now, -d), 'barbell squat', sets)]).get('barbell squat'), now);
  assert.deepEqual([n(S(100, 8, 8, 6)).w, n(S(100, 8, 8, 6)).r], [100, 7]); assert.equal(n(S(100, 8, 8, 8)).w, 102.5); const b = n(S(100, 8, 8, 8), 60); assert.equal(b.w, 90); assert.equal(C.nextUp(sq, [], now), null);
});
test('warm-ups climb, start at the bar and never reach the working weight', () => { for (const t of [20, 25, 40, 60, 82.5, 100, 180]) { const w = C.warmups(sq, t); assert.ok(w.every((s, i) => s.warm && s.w >= 20 && s.w < t && s.w % 2.5 === 0 && (!i || s.w > w[i - 1].w)), t + JSON.stringify(w)); } assert.equal(C.warmups(sq, 100)[0].w, 20); assert.deepEqual(C.warmups(sq, 0), []); });
test('supersets alternate and rest after the round', () => {
  const e = (d, pair) => ({ pair, sets: [0, 1, 2].map(i => ({ done: i < d })) }), a = e(1, true), b = e(0), c = e(0), all = [a, b, c]; assert.deepEqual(C.chain(all, 1), [a, b]); assert.deepEqual(C.chain(all, 2), [c]);
  assert.deepEqual(C.turn([a, b], a), { to: b, rest: false }); b.sets[0].done = true; assert.deepEqual(C.turn([a, b], b), { to: a, rest: true }); const z = e(3); assert.deepEqual(C.turn([z], z), { to: null, rest: true });
});
test('breathing fills and empties', () => { const box = C.CALM[1][3]; assert.deepEqual([0, 4, 8, 12].map(t => Math.round(C.breath(box, t).full)), [0, 1, 1, 0]); assert.equal(C.breath(box, 17).rounds, 1); assert.equal(C.breath(box, 5).left, 3); });
