// Version 3.3: a full Hyrox week, with a race simulation every week, short extras, and sessions that can be moved or swapped.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../js/lib/events.js'; import { inWeek, estimate, itemAt } from '../js/lib/plan.js'; import { invite, joinEvent, rejoin, shareSteps } from '../js/lib/pair.js';
import { library } from '../js/lib/muscles.js'; import { buildIndex } from '../js/lib/stats.js'; import { addDays } from '../js/lib/dates.js';
const exercises = library(), start = '2026-12-28', ctx = { exercises, index: buildIndex([]), now: start }, KIT = ['barbell', 'dumbbell', 'cable', 'machine', 'bar', 'bench', 'cardio'];
const plan = (n = 5, o = {}, id = 'hyrox') => ({ id: 'p', ...E.makeEvent({ id, start, date: '2027-03-21', on7: E.daysFor(n), level: 'some', kit: KIT, easyOn: [], gear: ['ski', 'sled', 'row', 'bag', 'ball'], div: 'women', goal: 6300, ...o }, ctx) });
const week = (p, w) => E.agenda(p).filter(a => a.w === w && a.d < p.keys.length).map(a => ({ ...a, s: E.sess(p, a.w, a.d) }));
test('five days hold lower, running, upper, full body and a simulation, every week until the last', () => {
  const p = plan(); for (let w = 0; w < p.weeks - 1; w++) { const l = week(p, w), n = l.map(x => x.s.name).join('|'); assert.equal(l.length, 5, 'week ' + (w + 1)); for (const k of [/Lower body/, /Upper body/, /Full body/]) assert.match(n, k); assert.equal(l.filter(x => x.s.kind === 'run').length, 1); assert.equal(l.filter(x => x.s.kind === 'mix').length, 1); }
});
test('the simulation falls at the weekend and heavy legs are never the day before it', () => {
  for (const n of [3, 4, 5, 6]) { const p = plan(n), d = p.keys.indexOf('mix'), a = p.keys.indexOf('liftA'); assert.ok(p.on7[d] >= 5, n + ' ' + p.on7[d]); if (a >= 0) assert.notEqual(p.on7[a], p.on7[d] - 1); }
});
test('running takes turns between quick and long when no day is set aside for a long run', () => {
  const p = plan(), n = Array.from({ length: 11 }, (_, w) => week(p, w).find(x => x.s.kind === 'run').s.name); assert.ok(n.some(x => /Long run/.test(x))); assert.ok(n.some(x => /repeats|kilometres/i.test(x))); for (let i = 1; i < n.length - 1; i++) assert.notEqual(n[i], n[i - 1]);
});
test('extras sit on top, stay short, and leave the training days alone', () => {
  for (const n of [3, 4, 5, 6]) { const p = plan(n), q = plan(n, { also: ['xrun', 'engine', 'core'] }); assert.deepEqual(q.keys.slice(0, n), p.keys); assert.equal(q.keys.length, n + 3); assert.equal(q.also.length, 3); const c = week(q, 1).find(x => q.keys[x.d] === 'core'); assert.match(c.s.name, /Core and mobility/); assert.ok(estimate({ items: q.days[c.d].items.filter(i => inWeek(i, 1)).map(i => itemAt(i, 1)) }) <= 20); assert.ok(E.isExtra(q, c.d)); }
  assert.deepEqual(plan(4, { also: ['xrun', 'core'] }, 'e10k').keys.filter(k => k === 'xrun'), [], 'a running plan has no extra run to add');
});
test('laying the plan out again keeps finished sessions on the right ones', () => {
  const p = plan(4), log = [0, 1, 2, 3].map(d => ({ id: 'w' + d, plan: { id: 'p', w: 0, d } })), n = E.renew(structuredClone(p), { ...ctx, now: '2027-01-06' }, { on7: E.daysFor(6), also: ['core'] }), f = E.follow(p, n, log); assert.equal(n.keys.length, 7); assert.equal(n.v, 3);
  for (const w of log) { const m = f.find(x => x.id === w.id) || w; assert.equal(n.keys[m.plan.d], p.keys[w.plan.d]); }
  for (const a of E.agenda(n)) if (!p.keys.includes(n.keys[a.d]) && a.d < n.keys.length) assert.ok(a.date >= '2027-01-06', 'a session that is new does not show as missed'); assert.equal(E.agenda(n).at(-1).date, n.date);
});
test('a move or a swap touches only that session', () => {
  const p = plan(), d = p.keys.indexOf('quality'), k = `1-${d}`, was = E.dateOf(p, 1, d), q = { ...p, moved: { [k]: addDays(was, 1) }, alt: { [k]: 'engine' } }; assert.equal(E.dateOf(q, 1, d), addDays(was, 1)); assert.equal(E.sess(q, 1, d).kind, 'erg'); assert.equal(E.dateOf(q, 2, d), E.dateOf(p, 2, d)); assert.equal(E.sess(q, 2, d).name, E.sess(p, 2, d).name); assert.equal(E.agenda(q).find(a => a.w === 1 && a.d === d).date, addDays(was, 1));
});
test('sharing the plan carries the extras, and moving it to new days keeps both phones the same', () => {
  const p = { ...plan(5, { also: ['core'], div: 'dmixed' }), pair: { id: 'pp', name: 'Sam', seat: 'a', split: {}, splitAt: 0 } }, v = invite(p, 'Alex'), mine = { level: 'new', kit: KIT, gear: p.opts.gear }, j = joinEvent(v, mine, ctx); assert.deepEqual(j.keys, p.keys); assert.deepEqual(j.also, p.also);
  const more = { ...p, ...E.renew(structuredClone(p), ctx, { on7: E.daysFor(6), also: ['xrun', 'core'] }) }, r = rejoin({ id: 'q', ...j }, invite(more, 'Alex'), ctx); assert.deepEqual(r.keys, more.keys); assert.deepEqual(r.also, more.also); assert.equal(r.days.length, r.keys.length);
});
test('a simulation can be split with someone who does not have the plan', () => {
  const s = week(plan(), 4).find(x => x.s.kind === 'mix').s, l = shareSteps(s.steps, { split: {}, seat: 'a' }); assert.equal(l.length, s.steps.length); assert.ok(l.some(x => x.part)); assert.ok(l.filter(x => x.run).every(x => !x.part)); assert.ok(!/NaN|undefined/.test(JSON.stringify(l)));
});
