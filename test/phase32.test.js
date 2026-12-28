// Version 3.2: race plans that change every week, count back from the date and can hold a shorter race.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as E from '../js/lib/events.js'; import { inWeek, itemAt, nameAt, estimate, prescribe } from '../js/lib/plan.js'; import { HOW } from '../js/lib/races.js';
import { library } from '../js/lib/muscles.js'; import { buildIndex } from '../js/lib/stats.js'; import { addDays, daysBetween } from '../js/lib/dates.js';
const exercises = library(), ctx = { exercises, index: buildIndex([]), now: '2026-12-28' }, KIT = ['barbell', 'dumbbell', 'cable', 'machine', 'bar', 'bench', 'cardio'];
const plan = (id, n = 6, weeks = 12, o = {}) => ({ id: 'p', ...E.makeEvent({ id, start: '2026-12-28', date: addDays('2026-12-28', weeks * 7 - 1), on7: E.daysFor(n), level: 'some', kit: KIT, easyOn: [], gear: ['ski', 'sled', 'row', 'bag', 'ball'], div: 'women', goal: 6300, ...o }, ctx) });
const all = p => E.agenda(p).filter(a => a.d < p.keys.length).map(a => ({ ...a, s: E.sess(p, a.w, a.d) })), at = (p, w, d) => p.days[d].items.filter(i => inWeek(i, w)).map(i => itemAt(i, w));
test('a Hyrox plan holds lower, upper and full body days, cardio and practice races, whatever the length', () => {
  for (const weeks of [6, 8, 12, 16, 24]) { const l = all(plan('hyrox', 6, weeks)), n = l.map(x => x.s.name).join('|'); for (const k of [/Lower body/, /Upper body/, /Full body/, /Practice race|Dress rehearsal/]) assert.match(n, k, weeks + ''); assert.ok(l.some(x => x.s.kind === 'erg'), 'cardio ' + weeks); }
  for (const n of [3, 4, 5]) assert.match(all(plan('hyrox', n)).map(x => x.s.name).join('|'), n === 5 ? /Upper body/ : /Full body/);
});
test('no two weeks in a row have the same strength day, and none runs past 75 minutes', () => {
  for (const id of ['hyrox', 'e10k', 'half']) for (const n of [4, 6]) { const p = plan(id, n); p.days.forEach((D, d) => { if (!D.names) return; for (let w = 0; w < p.weeks; w++) { const x = at(p, w, d); if (!x.length) continue; assert.ok(estimate({ items: x }) <= 75, `${id} ${w} ${estimate({ items: x })}`); assert.ok(nameAt(p, w, d)); assert.ok(!x.at(-1).pair, 'nothing left tied to the next'); for (const i of x) assert.ok(prescribe(itemAt(i, w), p, w, ctx).sets.length); if (w && at(p, w - 1, d).length) assert.notEqual(JSON.stringify(x), JSON.stringify(at(p, w - 1, d))); } }); }
});
test('the road covers every week once, in order, with the big days on their dates', () => {
  for (const [id, w] of [['hyrox', 12], ['hyrox', 5], ['e5k', 6], ['e10k', 9], ['marathon', 18]]) { const p = plan(id, 5, w), l = E.roadOf(p); let next = 0; for (const q of l) { assert.equal(q.from, next); next = q.to + 1; assert.ok(q.end <= p.date); for (const b of q.big) assert.equal(b.date, E.dateOf(p, b.w, b.d)); } assert.equal(next, p.weeks); assert.ok(l.some(q => q.big.length), id); }
});
test('every session has a page: what it is for, how hard, and how to warm up', () => {
  for (const id of ['hyrox', 'e5k', 'e10k', 'half', 'marathon']) for (const { s } of all(plan(id))) { if (s.kind === 'lift') continue; const g = E.guideOf(s); assert.ok(g.aim && g.feel && g.warm.length && g.cool.length && g.tips.length, id + s.name); assert.ok(!/undefined|NaN/.test(JSON.stringify(g) + s.name)); }
  for (const s of E.STATIONS) assert.equal(HOW[s.k].length, 2);
});
test('there is a 5K plan', () => { const p = plan('e5k', 4, 8), l = all(p); assert.ok(l.filter(x => x.s.kind === 'run').length > 14); assert.equal(E.agenda(p).at(-1).date, p.date); });
test('a shorter race on the way takes one place and the days around it are light', () => {
  const date = '2027-02-21', p = plan('hyrox', 6, 12), q = { ...p, opts: { ...p.opts, side: { name: '10K', km: 10, date } } }, l = all(q), r = l.filter(x => x.date === date); const gone = all(p).length - l.length; assert.ok(gone >= 0 && gone <= 3, 'only hard days beside it go'); assert.equal(r.length, 1); assert.ok(r.some(x => x.s.name.includes('10K')), JSON.stringify(r.map(x => x.s.name)));
  for (const x of l) if (x.date !== date && Math.abs(daysBetween(x.date, date)) <= 1) assert.ok(!/^(sim|test|race)$/.test(x.s.type), x.s.name);
  assert.equal(E.sideOf({ ...q, opts: { ...q.opts, side: { name: '5K', km: 5, date: '2026-01-01' } } }), null);
});
test('an old plan gains the new sessions and keeps its dates, and your own swaps last', () => {
  const p = plan('hyrox'), old = { ...structuredClone(p), v: undefined, keys: p.keys.map(k => k === 'combo' ? 'engine' : k) }; assert.ok(E.isOld(old)); assert.ok(!E.isOld(p)); const n = E.renew(old, ctx); assert.equal(n.id, 'p'); assert.equal(n.date, p.date); assert.equal(n.start, p.start); assert.deepEqual(n.on7, p.on7); assert.ok(!E.isOld(n));
  const m = structuredClone(p), d = m.keys.indexOf('liftA'), i = m.days[d].items[0]; i.was = i.ex; i.ex = 'goblet squat'; const k = E.renew(m, ctx); assert.ok(k.days[d].items.some(x => x.ex === 'goblet squat' && x.was === i.was)); assert.ok(!k.days[d].items.some(x => x.ex === i.was));
});
test('a message never fills the screen on an iPhone', () => { assert.match(readFileSync(new URL('../css/app.css', import.meta.url), 'utf8'), /\.toasts \{ position: fixed;[^}]*height: auto/); });
