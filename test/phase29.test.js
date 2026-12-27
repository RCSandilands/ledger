// Version 2.9: latest weigh-in, plainer comparisons, follow-up questions, repeating drinks, what a week did for a goal, and what the new widgets are sent.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { read, answer, beside, next } from '../js/lib/ask.js'; import { period } from '../js/lib/when.js'; import { library } from '../js/lib/muscles.js'; import { sample } from '../js/lib/sample.js';
import { today, addDays } from '../js/lib/dates.js'; import { usual, again } from '../js/lib/caffeine.js'; import { KINDS, stand, weekOn, fresh } from '../js/lib/goals.js'; import { widgets } from '../js/lib/widget.js';
const now = '2026-12-27', list = library(), exs = new Map(list.map(e => [e.id, e])), o = { now, list, times: () => 1 }, S0 = x => ({ profile: { water: 2000, glass: 250, steps: 8000, sleep: 8 }, workouts: [], plans: [], days: {}, diary: {}, bodyweight: [], eat: null, ...x });
const run = (date, km) => ({ id: date, date, name: 'Run', entries: [{ ex: 'running (outdoor)', sets: [{ w: 0, r: 0, d: km, t: km * 330 }] }] });
test('what someone weighs is their last weigh-in, with the average beside it', () => {
  const S = S0({ bodyweight: [['2026-12-01', 82], ['2026-12-10', 81], ['2026-12-18', 80.5], ['2026-12-24', 80]].map(([date, v]) => ({ date, v })) }), a = answer(read('How much do I weigh?', o), S, exs, now);
  assert.equal(a.op, 'latest'); assert.equal(a.v, 80); assert.equal(a.ago, 3); assert.equal(a.mean, 80.875); assert.equal(answer(read('What is my weight?', o), S, exs, now).v, 80);
  for (const t of ['How much did I weigh last month?', 'What was my average weight this year?', 'What is my lowest weight?', 'How has my weight changed?']) assert.notEqual(answer(read(t, o), S, exs, now).op, 'latest', t);
  assert.equal(answer(read('How much do I weigh?', o), S0(), exs, now).none, true);
});
test('comparisons are said the way people say them', () => {
  const s = (a, b, many) => beside(a, b, many)?.join(' '); assert.equal(s(381, 100), 'Nearly 4 times as much as'); assert.equal(s(200, 100), 'Twice as much as'); assert.equal(s(250, 100), 'About 2 and a half times as much as'); assert.equal(s(4, 2, true), 'Twice as many as');
  assert.equal(s(112, 100), '12% more than'); assert.equal(s(88, 100, true), '12% fewer than'); assert.equal(s(100.2, 100), 'About the same as'); assert.equal(s(50, 100), 'About half as much as'); assert.equal(beside(5, 0), null); assert.equal(beside(0, 5), null);
});
test('a week can be named by any day in it', () => {
  const p = period('how far did i run in the week of 16 december', now); assert.equal(p.from, '2026-12-14'); assert.equal(p.to, '2026-12-20'); assert.equal(period('the week of 30 december', now).from, '2025-12-29'); assert.ok(!period('the week of 31 february', now)?.name.startsWith('in the week'));
});
test('every follow-up is a question the box can answer', () => {
  const S = sample({}), n = today(), ex = new Map(S.exercises.map(e => [e.id, e])), q = { now: n, list: S.exercises, times: id => S.workouts.filter(w => w.entries.some(e => e.ex === id)).length }; let seen = 0;
  for (const t of ['How much do I weigh?', 'How did I sleep last month?', 'How far did I run last week?', 'How far did I run this month?', 'How much did I lift this year?', 'When did I last squat?', 'Best bench press', 'How many steps yesterday?', 'Average protein', 'How is my mood?', 'How much water did I drink last month', 'Calories this month', 'Average resting heart rate', 'How often did I train legs this month?', 'How long did I train last month?', 'How far did I run in March 2015?', 'What is my best squat this year?']) {
    const r = read(t, q); assert.ok(r, t); const a = answer(r, S, ex, n);
    for (const [label, ask] of next(t, a, n)) { const r2 = read(ask, q); assert.ok(r2, ask); const b = answer(r2, S, ex, n); assert.ok(!b.none, `${t} > ${label} > ${ask}`); assert.equal(r2.is, r.is, ask); if (r.is !== 'cat') assert.deepEqual([r2.k, r2.ex], label === 'By day of the week' ? [r2.k, r2.ex] : [r.k, r.ex], ask); if (label === 'By day of the week') assert.equal(b.op, 'weekday', ask); seen++; }
  }
  assert.ok(seen > 35);
});
test('follow-ups change only the time in the question', () => {
  const S = S0({ workouts: [run('2026-12-20', 5), run('2026-11-10', 8), run('2026-10-10', 8), run('2025-06-01', 3)] }), t = 'How far did I run last month?', l = next(t, answer(read(t, o), S, exs, now), now);
  assert.deepEqual(l[0], ['The month before', 'How far did I run in October 2026?']); assert.deepEqual(l[1], ['This year', 'How far did I run this year?']);
});
test('drinks can be had again, up to the time it is now', () => {
  const S = S0({ days: { '2026-12-26': { caf: [{ id: 'b', at: 900, k: 'tea', n: 'Tea', mg: 75 }, { id: 'a', at: 480, k: 'filter', n: 'Filter coffee', mg: 140 }] }, '2026-12-25': { caf: [{ id: 'c', at: 500, k: 'filter', n: 'Filter coffee', mg: 140 }] } } });
  assert.deepEqual(again(S, now, 600).list.map(d => d.id), ['a']); assert.equal(again(S, now, 1000).list.length, 2); assert.equal(again(S, now, 300), null); assert.equal(usual(S, now)[0][0], 'filter'); assert.equal(usual(S, now)[1][0], 'tea'); assert.equal(usual(S0(), now).length, 9);
  S.days[now] = { caf: [{ id: 'd', at: 490, k: 'filter', n: 'Filter coffee', mg: 140 }] }; assert.deepEqual(again(S, now, 1000).list.map(d => d.id), ['b']); assert.equal(again(S, now, 600), null);
  assert.equal(again(S0({ days: { '2026-12-10': { caf: [{ id: 'x', at: 1 }] } } }), now), null);
});
test('a week says what it did for a goal', () => {
  const S = S0({ workouts: [run('2026-12-22', 6), run('2026-12-10', 10)] }), g = { id: 'g', k: 'run', from: '2026-12-01', to: 40, by: '2027-02-01' }, s = stand(g, S, exs, now); assert.deepEqual(weekOn(g, s, '2026-12-21', now), { add: 6, is: 16, n: 1 }); assert.equal(weekOn(g, s, '2026-11-01', '2026-11-07'), null);
  const k = { id: 'k', k: 'steps', from: '2026-12-01', to: 8000 }, S2 = S0({ days: { '2026-12-22': { date: '2026-12-22', steps: 9000 }, '2026-12-23': { date: '2026-12-23', steps: 5000 } } }); assert.deepEqual(weekOn(k, stand(k, S2, exs, now), '2026-12-21', now), { hit: 1, n: 2 });
});
test('a goal reached is told once', () => {
  const S = S0({ workouts: [run('2026-12-22', 45)] }), g = { id: 'g', k: 'run', from: '2026-12-01', to: 40, by: '2027-02-01' }; assert.equal(fresh([g], S, exs, now).length, 1); assert.equal(fresh([{ ...g, told: now }], S, exs, now).length, 0); assert.equal(fresh([{ ...g, put: now }], S, exs, now).length, 0); assert.equal(fresh([{ ...g, to: 50 }], S, exs, now).length, 0);
});
test('running, cycling and steps each have a picture of their own', () => { const i = k => KINDS.find(x => x[0] === k)[3], kit = fs.readFileSync(new URL('../js/ui/kit.js', import.meta.url), 'utf8'); assert.equal(new Set([i('run'), i('ride'), i('steps')]).size, 3); for (const k of KINDS) assert.ok(kit.includes(` ${k[3]}: '`), k[3]); });
test('widgets are sent the drinks and the goals, and nothing when there are none', () => {
  const O = { title: w => w.name, target: null, accent: '#F4C02E', muscles: [], goals: [{ name: 'Run 40 km', f: .4 }] }, S = S0({ days: { '2026-12-26': { caf: [{ id: 'a', at: 1200, k: 'tea', n: 'Tea', mg: 75 }] }, [now]: { caf: [{ id: 'b', at: 480, k: 'tea', n: 'Tea', mg: 75 }] } } }), w = widgets(S, now, O).now;
  assert.deepEqual(w.caf, { d: [[75, -240], [75, 480]], half: 5, bed: 1380 }); assert.equal(w.goals.length, 1); const e = widgets(S0(), now, { ...O, goals: [] }).now; assert.ok(!('caf' in e) && !('goals' in e));
});
test('someone new starts on the simpler Today, and nobody else is moved', () => { const w = fs.readFileSync(new URL('../js/screens/welcome.js', import.meta.url), 'utf8'); assert.match(w, /!S\.profile\.layout && !S\.profile\.layoutAsk && \{ layout: 'now', layoutAsk: 1 \}/); });
test('the tour shows asking, caffeine and goals, with something in each', () => { const t = fs.readFileSync(new URL('../js/screens/tour.js', import.meta.url), 'utf8'); for (const p of ['search', 'caffeine', 'goals']) assert.ok(new RegExp(`\\['[A-Z][a-z]+', '${p}'`).test(t), p); const S = sample({}); assert.equal(S.profile.aims.length, 3); assert.ok(Object.values(S.days).filter(d => d.caf).length > 50); });
