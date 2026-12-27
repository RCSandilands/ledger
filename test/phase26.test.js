import test from 'node:test'; import assert from 'node:assert/strict';
import { loggedAt, mealsOf, dayParts, atMinute } from '../js/lib/dayclock.js';
import { weeks, nightYears, N } from '../js/lib/ridges.js';
import { goodDays, stands } from '../js/lib/goodday.js';
import { timeline, strength, against, piles, count } from '../js/lib/story.js';
import { skyAt } from '../js/lib/sky.js';
import { zoomed, all, have } from '../js/lib/years.js';
import { stale } from '../js/lib/safe.js';
import { reminders } from '../js/lib/week.js';
import { buildIndex } from '../js/lib/stats.js';
import { addDays, daysBetween, iso } from '../js/lib/dates.js';
const food = { name: 'Oats', per: [370, 8, 1, 60, 1, 9, 11, 0] }, at = (d, h, m = 0) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), h, m).getTime(), idAt = t => t.toString(36) + 'abcd';
const X = { id: 'squat', name: 'Squat', type: 'weight', category: 'Legs', muscles: { p: ['quads'], s: [] } }, exs = new Map([['squat', X]]);
const lift = (date, w, r = 5) => ({ id: 'w' + date, date, entries: [{ ex: 'squat', sets: [{ w, r }] }] });
test('meals sit at the time they were logged, or at a marked guess', () => {
  const d = '2026-05-04', items = [{ id: idAt(at(d, 8, 10)), meal: 'b', f: food, g: 50 }, { id: idAt(at(d, 8, 20)), meal: 'b', f: food, g: 50 }, { id: idAt(at(d, 21)), meal: 'l', f: food, g: 50 }, { id: 'x1', meal: 'd', f: food, g: 50 }];
  assert.equal(loggedAt(items[0].id, d), 490); assert.equal(loggedAt(items[0].id, '2026-05-05'), null); assert.equal(loggedAt('zz', d), null);
  const m = mealsOf(items, d); assert.deepEqual(m.map(x => [x.m, x.at, x.guess]), [['b', 490, false], ['l', 780, true], ['d', 1110, true]]); assert.equal(m[0].foods.length, 2); assert.equal(Math.round(m[0].kcal), 370);
});
test('a night is split between the two days it touches', () => {
  const d = '2026-05-04', S = { days: { [d]: { date: d, sleep: 7, night: { on: -60, off: 400, sg: [[2, 0, 100], [3, 100, 360]] } }, '2026-05-05': { date: '2026-05-05', night: { on: -30, off: 420 } } }, diary: {}, workouts: [{ ...lift(d, 80), start: at(d, 18), end: at(d, 19) }, { ...lift(d, 60), id: 'q' }] }, p = dayParts(S, d);
  assert.deepEqual(p.sleep.map(s => [s.k, s.a, s.b, !!s.eve]), [[2, 0, 40, false], [3, 40, 400, false], [null, 1410, 1440, true]]); assert.deepEqual(p.work.map(w => [w.a, w.b]), [[1080, 1140]]); assert.equal(p.loose.length, 1);
  assert.equal(atMinute(p, 200).k, 3); assert.equal(atMinute(p, 1100).is, 'work'); assert.equal(atMinute(p, 500).up, 100);
});
test('ridges cover the year, and an empty week stays flat', () => {
  const days = {}; for (let i = 0; i < 20; i++) { const d = addDays('2025-03-03', i); days[d] = { date: d, sleep: 7, night: { on: 0, off: 420 } }; }
  const w = weeks(days, '2025', '2025-12-31'); assert.equal(w.length, 53); assert.equal(w[0].v.length, N); assert.ok(w[0].v.every(v => v === 0)); const f = w.find(x => x.from === '2025-03-03'); assert.equal(f.list.length, 7); assert.ok(Math.max(...f.v) > .55 && f.v[0] === 0); assert.deepEqual(nightYears(days), ['2025']);
});
test('good days find a real difference and leave noise alone', () => {
  const days = {}; for (let i = 0; i < 80; i++) { const d = addDays('2026-01-01', i), g = i % 2; days[d] = { date: d, mood: g ? 5 : 2, sleep: (g ? 8 : 6.5) + (i % 5) * .1, steps: 8000 + (i * 7919 % 13) * 100 }; }
  const S = { days, diary: {}, workouts: [] }, r = goodDays(S, exs, new Map(), 'mood', '2026-04-01'); assert.ok(r.ok); assert.equal(r.rows[0].k, 'sleep'); assert.ok(stands(r.rows[0])); assert.ok(Math.abs(r.rows[0].a - r.rows[0].b - 1.5) < .1); assert.ok(!stands(r.rows.find(x => x.k === 'steps')));
  assert.equal(goodDays({ days: {}, diary: {}, workouts: [] }, exs, new Map(), 'lift', '2026-04-01').ok, false);
});
test('the story lines months up and stops for the big ones', () => {
  const W = []; for (let i = 0; i < 60; i++) W.push(lift(addDays('2025-01-06', i * 7), 60 + i)); const S = { days: {}, bodyweight: [], workouts: W, diary: {} }, ix = buildIndex(W); for (let i = 0; i < 400; i++) { const d = addDays('2025-01-01', i); S.days[d] = { date: d, steps: d.startsWith('2025-06') ? 15000 : 8000 }; }
  const t = timeline(S, exs, ix, '2026-02-28'); assert.equal(t.ms[0], '2025-01'); assert.equal(t.ms.at(-1), '2026-02'); assert.equal(t.at.get('2025-01').title, 'Your first workout'); assert.equal(t.at.get('2025-06').title, 'Your most active month'); assert.ok(t.lanes.every(l => l.v.length === t.ms.length)); assert.equal(strength(ix, exs, ['2026-02'])[0], 100); assert.equal(timeline({ days: {}, bodyweight: [], workouts: [], diary: {} }, exs, new Map(), '2026-02-28'), null);
});
test('a lift is set beside the nearest weigh-in, and dropped without one', () => {
  const W = [lift('2025-01-10', 80), lift('2025-01-20', 90), lift('2025-08-10', 100)], a = against(buildIndex(W).get('squat'), [{ date: '2025-01-25', v: 75 }], daysBetween); assert.equal(a.length, 1); assert.equal(a[0].kg, 75); assert.equal(a[0].date, '2025-01-20');
  const p = piles(W, exs, '2025-08-31'); assert.ok(Math.abs(p.total - 1.35) < 1e-9); assert.equal(count(p.total, 'car'), 1);
});
test('zooming keeps the point under the fingers and stops at the ends', () => {
  const F = '2020-01-01', L = '2025-12-31'; const z = zoomed('2024-01-01', '2024-12-30', .5, .5, F, L); assert.ok(Math.abs(daysBetween('2024-01-01', z[0]) - 91) <= 1); assert.ok(Math.abs(daysBetween(z[0], z[1]) - 182) <= 1);
  assert.equal(zoomed('2024-01-01', '2024-12-30', 50, .5, F, L), null); assert.equal(daysBetween(...zoomed('2024-01-01', '2024-01-08', .1, .5, F, L)), 6); assert.ok(zoomed('2025-10-01', L, 2, 1, F, L)[1] <= L);
});
test('protein can be read over the years', () => { const S = { days: {}, bodyweight: [], measures: [], workouts: [], diary: { '2026-01-02': { items: [{ id: 'a', meal: 'b', f: food, g: 200 }] }, '2026-01-03': { items: [] } } }; assert.deepEqual(all(S, 'prot', '2026-02-01'), [{ date: '2026-01-02', v: 22 }]); assert.ok(have(S, '2026-02-01').some(k => k[0] === 'prot')); });
test('the sky is a colour at every hour', () => { for (let h = 0; h <= 24; h += .25) { const s = skyAt(h); assert.match(s.col, /^#[0-9a-f]{6}$/i); assert.ok(s.x >= 14 && s.x <= 84); } });
test('a backup is due when sleep or weight is new, can wait, and can notify', () => {
  const days = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [addDays('2026-01-01', i), {}])), s = { workouts: [], diary: {}, days, bodyweight: [], profile: { lastBackup: '2026-01-05', sinceBackup: 0 } };
  assert.ok(stale(s, '2026-01-20', null)); assert.ok(!stale(s, '2026-01-12', null)); s.profile.backLater = '2026-01-23'; assert.ok(!stale(s, '2026-01-20', null)); assert.ok(stale(s, '2026-01-23', null)); assert.ok(!stale({ ...s, days: {} }, '2026-01-23', null));
  const S = { workouts: [], plans: [], diary: {}, days: {}, bodyweight: [], exercises: [], profile: { remind: { backup: '19:00' }, lastBackup: '2026-01-05', backEvery: 14 } }, c = at('2026-01-17', 9), l = reminders(S, '2026-01-17', c, () => ''); assert.equal(iso(new Date(l[0].at)), '2026-01-19'); assert.ok(l.every(x => x.id === 'backup')); assert.equal(reminders(S, '2026-01-17', c, () => '', true).length, 0);
});
