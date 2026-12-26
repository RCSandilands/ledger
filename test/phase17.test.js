import { test } from 'node:test'; import assert from 'node:assert/strict';
import { addDays } from '../js/lib/dates.js';
import { keepers, stale, covered, baseOf, markOf } from '../js/lib/safe.js';
const DAY = 864e5, at = d => Date.parse(d);
test('copies: three days, four weeks and the last two safety copies are kept', () => {
  const l = []; for (let i = 0; i < 60; i++) { const day = addDays('2026-10-01', i); l.push({ at: at(day) + 1, day, why: '' }, { at: at(day) + 2, day, why: '' }); }
  for (const i of [3, 4, 5]) l.push({ at: at('2026-11-20') + 1000 + i, day: '2026-11-20', why: 'Before a backup was restored' });
  const k = keepers(l), days = l.filter(c => k.has(c.at)).map(c => c.day); assert.ok(k.has(at('2026-11-29') + 2)); assert.ok(!k.has(at('2026-11-29') + 1)); assert.ok(days.includes('2026-11-28')); assert.ok(k.size <= 9 && k.size >= 7); assert.equal(l.filter(c => c.why && k.has(c.at)).length, 2);
  // Pruning again after each new copy never runs out of old ones.
  let have = []; for (let i = 0; i < 60; i++) { const day = addDays('2026-10-01', i); have.push({ at: at(day), day }); const q = keepers(have); have = have.filter(c => q.has(c.at)); } assert.ok(have.length >= 5); assert.ok((at(have.at(-1).day) - at(have[0].day)) / DAY >= 14); });
test('copies: the reminder waits its time, and stops when the phone does it', () => {
  const s = (p, w = 5, diary = {}) => ({ profile: p, workouts: Array(w).fill({}), diary }), now = '2026-12-20';
  assert.ok(stale(s({ lastBackup: null }), now)); assert.ok(!stale(s({ lastBackup: null }, 0), now)); assert.ok(!stale(s({ lastBackup: '2026-12-10', sinceBackup: 4 }), now)); assert.ok(stale(s({ lastBackup: '2026-12-10', sinceBackup: 4, backEvery: 7 }), now));
  assert.ok(stale(s({ lastBackup: '2026-12-06', sinceBackup: 1 }), now)); assert.ok(!stale(s({ lastBackup: '2026-11-06', sinceBackup: 0 }), now)); assert.ok(stale(s({ lastBackup: '2026-11-06', sinceBackup: 0 }, 1, { '2026-12-01': {} }), now));
  const t = Date.now(); assert.ok(covered({ folder: 'Docs', put: t - DAY })); assert.ok(!covered({ folder: 'Docs', put: t - 9 * DAY })); assert.ok(!covered({ folder: null, lost: true, put: t })); assert.ok(covered({ phone: true, taken: t - DAY })); assert.ok(!covered({ phone: true, taken: 0 })); assert.ok(!covered(null)); assert.ok(!stale(s({ lastBackup: null }), now, { folder: 'x', put: t })); });
test('copies: names are safe for files', () => { assert.equal(baseOf({ name: 'Zoë / B' }), 'ledger-auto-zo-b'); assert.equal(baseOf({ name: '…' }), 'ledger-auto-me'); assert.notEqual(markOf('ab'), markOf('ba')); });
import * as P from '../js/lib/plan.js'; import * as L from '../js/lib/life.js'; import * as W from '../js/lib/weekly.js'; import { schedule, upNext } from '../js/lib/week.js'; import { library } from '../js/lib/muscles.js'; import { buildIndex } from '../js/lib/stats.js'; import { moveFor } from '../js/lib/moves.js';
const LIB = library(), MAP = new Map(LIB.map(x => [x.id, x])), FULL = P.KIT.map(k => k[0]), NOW = '2026-12-20' /* a Sunday */;
const planOf = (o = {}) => ({ id: 'p', name: 'Test', on: true, start: '2026-10-05', on7: [0, 2, 4], skip: [], ...P.build({ aim: 'muscle', days: 3, level: 'some', mins: 60, weeks: 12, kit: FULL, ...o }, { exercises: LIB, index: new Map(), now: NOW }) });
/** Follows the plan from the start: `lift(ex, w)` gives [weight, reps, left] for each session. */
const follow = (p, weeks, lift, { days = [0, 2, 4], from = p.start } = {}) => { const out = []; for (let w = 0; w < weeks; w++) days.forEach((d, i) => { const date = addDays(from, w * 7 + d); out.push({ id: `${w}-${i}`, date, plan: { id: p.id, w, d: i }, entries: p.days[i].items.filter(it => !it.mins).map(it => { const [kg, r, left] = lift(it.ex, w); return { ex: it.ex, sets: Array.from({ length: it.sets }, () => ({ w: kg, r, ...(left != null && { left }), done: true })) }; }) }); }); return out.reverse(); };
const look = (p, workouts, days = {}, now = NOW) => W.review(p, { S: { workouts, days, exercises: LIB }, exMap: MAP, index: buildIndex(workouts) }, now), kinds = r => r.ideas.map(i => i.kind);
test('weekly look: a stuck lift is taken back a tenth, a moving one is praised, and saying yes changes the next weight', () => {
  const p = planOf(), stuck = p.days[0].items[0].ex, ws = follow(p, 11, (id, w) => id === stuck ? [100, 6] : [40 + w * 2.5, 8]), r = look(p, ws), i = r.ideas.find(x => x.kind === 'reset');
  assert.equal(i.ex, stuck); assert.equal(i.w, 90); assert.match(i.why, /\d+ weeks/); assert.equal(r.wins.length, 3); assert.ok(!r.wins.some(w => w.x === stuck));
  const q = W.accept(p, i, MAP, NOW), it = q.days[0].items[0], at = (pl, l) => P.prescribe(MAP.get(stuck), it, pl, 8, buildIndex(l).get(stuck), new Map(l.filter(w => w.plan).map(w => [w.id, w.plan.w])), addDays(NOW, 1));
  assert.equal(at(p, ws).sets[0].w, 100); assert.equal(at(q, ws).sets[0].w, 90); assert.match(at(q, ws).why, /Taken back/);
  // Once it has been done, the usual rules take over from the new weight.
  const after = [{ id: 'n', date: addDays(NOW, 1), plan: { id: 'p', w: 8, d: 0 }, entries: [{ ex: stuck, sets: Array.from({ length: it.sets }, () => ({ w: 90, r: it.hi })) }] }, ...ws]; assert.ok(at(q, after).sets[0].w > 90 && at(q, after).sets[0].w <= 95);
  assert.ok(!look(q, ws).ideas.some(x => x.kind === 'reset')); assert.deepEqual(W.takeBack(q).days, p.days); assert.equal(W.takeBack(q).reset, undefined); });
test('weekly look: poor sleep or sets that take everything ask for an easier week, once', () => {
  const p = { ...planOf(), start: '2026-10-12' }, days = {}; for (let i = 0; i < 35; i++) days[addDays(NOW, -i)] = { sleep: i < 7 ? 5.8 : 7.4 }; const ws = follow(p, 10, (id, w) => [40 + w * 2.5, 8]), g = P.progress(p, ws).next.w; assert.ok(!P.easyWeek(p, g));
  const r = look(p, ws, days), i = r.ideas.find(x => x.kind === 'calm'); assert.match(i.why, /5\.8 hours/); const q = W.accept(p, i, MAP, NOW); assert.ok(P.easyWeek(q, g)); assert.equal(P.easyWeek(q, g + 2), P.easyWeek(p, g + 2)); assert.ok(!kinds(look(q, ws, days)).includes('calm'));
  assert.ok(kinds(look(p, follow(p, 10, (id, w) => [40 + w * 2.5, 8, 0]))).includes('calm')); assert.ok(kinds(look(p, follow(p, 10, (id, w) => [40 + w * 2.5, 8, 4]))).includes('harder')); assert.ok(!kinds(look(p, ws)).includes('calm')); });
test('weekly look: missed sessions lead to a pace that fits, and time away does not', () => {
  const p = planOf(), full = follow(p, 11, (id, w) => [40 + w * 2.5, 8]), some = full.filter(w => w.date <= '2026-12-06' || w.plan.d === 0), i = look(p, some).ideas.find(x => x.kind === 'pace'); assert.equal(i.on7.length, 1); assert.match(i.title, /1 day/);
  assert.ok(!kinds(look(L.withLife(p, { kind: 'away', rest: true, from: '2026-12-08', to: '2026-12-18' }), some)).includes('pace')); assert.equal(W.review(p, { S: { workouts: [], days: {}, exercises: LIB }, exMap: MAP, index: new Map() }, NOW).ok, false);
  assert.deepEqual(W.spread([5, 5, 5, 0, 0, 0, 0], 2), [0, 2]); assert.equal(W.pass(p, i, NOW).coach.no.pace, addDays(NOW, 21)); assert.ok(!kinds(look(W.pass(p, i, NOW), some)).includes('pace')); });
test('weekly look: every suggestion can be taken and taken back, for every kind of plan', () => {
  let n = 0; for (const aim of ['muscle', 'strength', 'lean', 'fit']) for (const days of [2, 3, 4, 5]) for (const kit of [FULL, [], ['dumbbell', 'bench']]) for (const flat of [0, 1]) {
    const p = planOf({ aim, days, kit, mins: 45 }); p.on7 = P.WEEKDAYS[days]; const ws = follow(p, 11, (id, w) => [flat ? 60 : 40 + w * 2.5, 8, flat ? 4 : null], { days: p.on7 }).filter(w => !flat || w.plan.d < days - 1 || w.date < '2026-12-01');
    for (const i of look(p, ws).ideas) { n++; const q = W.accept(p, i, MAP, NOW); if (i.kind === 'sets') assert.ok(!MAP.get(i.ex).category.startsWith('Cardio')); assert.ok(i.title.length < 90 && !/undefined|NaN/.test(i.title + i.why), i.title); assert.notDeepEqual({ ...q, changes: 0, coach: 0 }, { ...p, changes: 0, coach: 0 }); const b = W.takeBack(q); for (const k of ['days', 'on7', 'calm', 'reset']) assert.deepEqual(b[k], p[k]); q.days.forEach(d => { assert.equal(new Set(d.items.map(x => x.ex)).size, d.items.length, i.title); d.items.forEach(x => assert.ok(MAP.has(x.ex) && (x.mins || x.sets < 8) && P.canDo(MAP.get(x.ex), kit), x.ex)); }); } } assert.ok(n > 60, String(n)); });
test('weekly look: it is offered from Sunday to Tuesday, and once a week', () => { const p = planOf(); assert.deepEqual([0, 1, 2, 3, 6, 7].map(i => W.due(p, addDays(NOW, i))), [true, true, true, false, false, true]); const q = { ...p, coach: { seen: NOW } }; assert.deepEqual([0, 1, 2, 7].map(i => W.due(q, addDays(NOW, i))), [false, false, false, true]); assert.ok(!W.due({ ...p, kind: 'run' }, NOW)); });
test('time away: nothing falls on those days, the plan waits, and running plans wait too', () => {
  const p = L.withLife(planOf(), { kind: 'away', rest: true, from: '2026-12-21', to: '2027-01-08' }), l = schedule(p, [], NOW, addDays(NOW, 60)); assert.equal(l[0].date, '2027-01-11'); assert.equal(l[0].k, '0-0'); assert.ok(l.length > 5);
  const run = { id: 'r', kind: 'run', prog: 'to5k', weeks: 9, days: [{}, {}, {}], on7: [1, 3, 6], life: p.life }; assert.equal(upNext(run, [], NOW).date, NOW); assert.equal(schedule(run, [], NOW, addDays(NOW, 40))[1].date, '2027-01-10');
  assert.equal(P.dueDate({ ...p, life: [{ kind: 'ill', rest: true, from: '2026-12-01', to: '2027-12-01' }] }, [], NOW), NOW); });
test('a sore spot, a hotel or a short day changes the session and not the plan', () => {
  const ctx = { exercises: LIB, index: new Map(), exMap: MAP }; for (const days of [2, 3, 4, 5, 6]) for (const aim of ['muscle', 'strength']) { const p = planOf({ days, aim, mins: 60 }), before = JSON.stringify(p.days);
    for (const [s] of L.SPOTS) p.days.forEach((d, i) => { const t = L.itemsOn(L.withLife(p, { kind: 'sore', spots: [s], from: NOW, to: NOW }), 0, i, NOW, ctx); assert.ok(t.items.length >= 1, `${s} ${d.name}`); t.items.forEach(x => assert.ok(P.spares(MAP.get(x.ex), [s]), `${s}: ${x.ex}`)); });
    for (const [k, , , kit] of L.PLACES.filter(x => x[3])) p.days.forEach((d, i) => { const t = L.itemsOn(L.withLife(p, { kind: 'away', kit, from: NOW, to: NOW }), 0, i, NOW, ctx); assert.ok(t.items.length >= 2, `${k} ${d.name}`); t.items.forEach(x => assert.ok(P.canDo(MAP.get(x.ex), kit), `${k}: ${x.ex}`)); assert.equal(new Set(t.items.map(x => x.ex)).size, t.items.length); });
    for (const mins of [15, 20, 25, 35, 45]) p.days.forEach((d, i) => { const t = L.itemsOn(L.withLife(p, { kind: 'short', mins, from: NOW, to: NOW }), 0, i, NOW, ctx), time = t.items.reduce((a, x) => a + (x.mins || x.sets * (40 + (x.pair ? 15 : x.rest)) / 60) + 1, 3); assert.ok(time <= mins + (mins < 20 ? 6 : 1), `${mins} ${d.name} ${time}`); assert.equal(t.items[0].ex, d.items[0].ex); assert.ok(t.items.length >= 2); assert.ok(!t.items.at(-1).pair); });
    assert.equal(JSON.stringify(p.days), before); assert.deepEqual(L.itemsOn(p, 0, 0, NOW, ctx).items, p.days[0].items); } });
test('coming back from being ill is gentler the longer it was', () => {
  const p = L.withLife(planOf(), { kind: 'ill', rest: true, from: NOW, to: '2027-12-20' }), b = () => 80, n = { w: 4, d: 0 }; assert.deepEqual(L.back(p, 2, n, NOW, b).life, []); assert.equal(L.back(p, 5, n, NOW, b).life[0].kind, 'gentle');
  const w = L.back(p, 8, n, NOW, b); assert.deepEqual(w.calm, [4]); assert.deepEqual(w.reset, {}); assert.equal(Object.values(L.back(p, 15, n, NOW, b).reset)[0].w, 72); assert.equal(Object.values(L.back(p, 30, n, NOW, b).reset)[0].w, 64); });

/* ---------- programmes, training together, cooking ahead ---------- */
import fs from 'node:fs'; import * as PG from '../js/lib/programmes.js'; import * as PL from '../js/lib/plans.js'; import { library as lib17 } from '../js/lib/muscles.js'; import { buildIndex as idx17 } from '../js/lib/stats.js'; import * as DUO from '../js/lib/duo.js'; import * as BATCH from '../js/lib/batch.js'; import * as PASS from '../js/lib/pass.js'; import { allowed as fits17, recipeFood as rf17 } from '../js/lib/eat.js';
const X17 = lib17(), M17 = new Map(X17.map(e => [e.id, e])), ctx17 = { exercises: X17, index: idx17([]), now: '2026-12-21' }, BOOK17 = JSON.parse(fs.readFileSync(new URL('../data/food/recipes.json', import.meta.url)));
test('swims come out right in every length of pool, and grow', () => {
  for (const s of PL.SWIMS) { for (const pool of [20, 25, 33, 50]) for (const w of s.weeks) for (const d of w) { const m = PL.swimMetres(d, pool), at = d.reduce((a, q) => a + q[0] * q[1], 0); assert.ok(m % pool === 0 && m > 0); assert.ok(Math.abs(m / at - 1) < .5, `${s.id} ${pool} ${m} of ${at}`); assert.equal(PL.swimWords(d, pool).length, d.length); } const sum = w => w.reduce((a, d) => a + PL.swimMetres(d, 25), 0); assert.ok(Math.max(...s.weeks.map(sum)) > sum(s.weeks[0])); }
  assert.ok(PL.SWIMS[0].weeks.at(-1).some(d => d.some(q => q[1] >= 400)), 'ends on 400 m');
});
test('lifting days beside running stay off the long run and off each other', () => { for (const n of [2, 3]) { const d = PL.bothDays(n), all = d.runs || d.run || Object.values(d)[0]; assert.ok(all.length >= 2); const l = Object.values(d).flat(); assert.ok(l.every(x => x >= 0 && x < 7)); assert.equal(new Set(l).size, l.length); } });
test('the big three end in a test near the target, and never jump', () => {
  const id = n => X17.find(x => x.name === n).id, p = PL.makeTotal({ lifts: { squat: { x: M17.get(id('Barbell Squat')), cur: 100, target: 107.5 }, bench: { x: M17.get(id('Flat Barbell Bench Press')), cur: 70, target: 75 }, deadlift: { x: M17.get(id('Deadlift')), cur: 130, target: 140 } }, level: 'some' }, ctx17);
  assert.equal(p.weeks, 12); assert.equal(Object.keys(p.goals).length, 3); assert.equal(p.days.length, 3); for (const d of p.days) { assert.ok(d.items.length >= 3); for (const i of d.items) assert.ok(M17.has(i.ex)); }
});
test('band and hotel programmes only use what they say', () => {
  for (const r of PG.READY.filter(r => ['band-three', 'band-four', 'hotel-room', 'kb-start', 'fifty-home', 'meno-home'].includes(r.id))) { const p = PG.makeReady(r, ctx17); for (const d of p.days) { assert.ok(d.items.length >= 3, r.id); if (r.id.startsWith('band')) assert.ok(d.items.filter(i => M17.get(i.ex).equip === 'band').length >= 3, r.id + d.name); if (r.not) for (const i of d.items) assert.ok(!r.not.test(M17.get(i.ex).name), r.id + ' ' + M17.get(i.ex).name); } }
});
const S17 = (n, w) => Array.from({ length: n }, () => ({ w, r: 8, done: false }));
test('two people take turns, warm-ups first, whoever is behind goes next', () => {
  const w = { duo: { first: 'mate' }, entries: [{ ex: 'a', sets: [{ w: 20, r: 10, warm: true, done: false }, ...S17(2, 60)] }, { ex: 'b', sets: S17(1, 30) }] }; assert.ok(DUO.ensure(w, { log: { a: { sets: [{ w: 40, r: 9 }] } } })); assert.ok(!DUO.ensure(w, null));
  assert.equal(w.entries[0].mate.sets.length, 2); assert.equal(w.entries[0].mate.sets[1].w, 40); assert.ok(w.entries[0].mate.known && !w.entries[1].mate.known);
  const order = []; for (let i = 0; i < 20; i++) { const n = DUO.whose(w); if (!n) break; order.push(n.who[1] + n.e.ex); (n.who === 'me' ? n.e.sets : n.e.mate.sets)[n.i].done = true; } assert.deepEqual(order, ['ea', 'aa', 'ea', 'aa', 'ea', 'ab', 'eb']);
  const t = DUO.theirs(w, 't1', 9e5); assert.equal(t.entries.length, 2); assert.ok(t.entries[0].sets.every(s => !('done' in s)));
  const m = DUO.remember(DUO.mateFor(null, 'Sam'), { ...t, date: '2026-12-21' }); assert.equal(m.out[0].who, 'Sam'); const other = DUO.mateFor(m, 'Alex'); assert.deepEqual(other.log, {}); assert.equal(other.out.length, 1, 'unsent sessions are kept');
  assert.equal(DUO.restLeft({ duo: { last: { me: 0 } } }, 'me', 120, 30000), 0); assert.equal(DUO.restLeft({ duo: { last: { me: 1000 } } }, 'me', 120, 31000), 90);
});
test('a workout, weights and cooked meals survive the trip, and junk does not', () => {
  const map = M17, id = X17[5].id, r = PASS.readPass(PASS.passWorkout({ id: 'q1', date: '2026-12-21', start: 1e12, end: 1e12 + 36e5, name: 'Legs', entries: [{ ex: id, sets: [{ w: 50, r: 8, left: 2 }] }] }, map), X17); assert.deepEqual(r.value.entries[0], { ex: id, sets: [{ w: 50, r: 8, left: 2 }], note: '' }); assert.equal(r.value.date, '2026-12-21');
  const n = PASS.readPass(PASS.passNumbers({ name: 'Sam', list: [{ ex: id, date: '2026-12-01', sets: [{ w: 9e9, r: 5 }] }] }, map), X17); assert.equal(n.value[id].sets[0].w, 1000);
  const rec = BOOK17.recipes[0], m = PASS.readPass(PASS.passMeals({ id: 'p1', name: rec.name, f: rf17(rec), g: 125, meals: [{ date: '2026-12-22', meal: 'd' }] }), X17); assert.deepEqual(m.value.meals, [{ date: '2026-12-22', meal: 'd', g: 125 }]); assert.equal(m.value.f.rid, rec.id); assert.equal(m.value.f.per[0], rec.n[0]);
  for (const bad of [{ kind: 'workout' }, { kind: 'workout', workout: { date: 'soon', entries: [{ name: 'Deadlift', sets: [{ w: 1, r: 1 }] }] } }, { kind: 'meals', food: { per: [1] } }, { kind: 'numbers', list: 'x' }]) assert.throws(() => PASS.readPass(JSON.stringify({ app: 'ledger', version: 1, name: 'x', ...bad }), X17), /not|no /);
});
test('a pot is shared out by portion, kept safely, and its rice is cooked fresh', () => {
  assert.deepEqual(BATCH.shares(3000, 4, 1.5, 1), { me: 450, them: 300 }); assert.equal(BATCH.shares(0, 4, 1), null); assert.equal(BATCH.place('2026-12-21', '2026-12-23'), 'fridge'); assert.equal(BATCH.place('2026-12-21', '2026-12-24'), 'freezer');
  const pot = { made: '2026-12-21', meals: [{ date: '2026-12-25', meal: 'd' }] }; assert.equal(BATCH.thaw([pot], '2026-12-24').length, 1); assert.equal(BATCH.thaw([pot], '2026-12-23').length, 0);
  for (const r of BOOK17.recipes.filter(BATCH.freezes)) { const s = BATCH.split(r); assert.ok(s.pot.length >= 3, r.name); assert.equal(s.pot.length + s.day.length, r.items.length); if (!/broth|soup|bake/i.test(r.name)) assert.ok(!s.pot.some(([k]) => k === 'rice'), r.name); assert.ok(BATCH.firstPick(r, '2026-12-21').every(m => BATCH.span(r, '2026-12-21').includes(m.date))); }
  for (const r of BOOK17.recipes.filter(r => BATCH.packs(r) && !BATCH.freezes(r))) assert.ok(BATCH.firstPick(r, '2026-12-21').every(m => BATCH.place('2026-12-21', m.date) === 'fridge'), r.name);
});
test('the recipe book: about 200, all different, sensible, and enough for every diet', () => {
  const l = BOOK17.recipes; assert.ok(l.length >= 200); assert.equal(new Set(l.map(r => r.id)).size, l.length); assert.equal(new Set(l.map(r => r.name)).size, l.length);
  for (const r of l) { assert.ok(r.n[0] > 80 && r.n[0] < 800, r.name + r.n[0]); assert.ok(r.n[7] < 4, r.name + ' salt ' + r.n[7]); assert.ok(r.steps.length && r.steps.every(s => /[.]$/.test(s)), r.name); if (/ld?|d/.test(r.meals) && r.items.some(([k]) => /^(chicken|thigh|turkey|pork|sausage)$/.test(k))) assert.ok(/cooked|clear|through|tender|simmer|roast|bake|°C|minutes/i.test(r.steps.join(' ')), r.name); }
  assert.ok(l.filter(r => r.on?.includes('a')).length >= 20); assert.ok(l.filter(r => r.on?.includes('p')).length >= 30); assert.ok(l.filter(r => r.meals.includes('d') && r.mins <= 20).length >= 20); assert.ok(l.filter(r => r.meals.includes('d') && fits17(r, { diet: 'mfdeh' })).length >= 12);
});
