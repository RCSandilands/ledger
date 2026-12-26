import test from 'node:test'; import assert from 'node:assert/strict';
import { periods, cycles, standing, byQuarter } from '../js/lib/cycle.js';
import { schedule, weekOf, reminders, glance } from '../js/lib/week.js';
import { passPlan, passClass, passRecipe, readPass, canPass, cleanClass } from '../js/lib/pass.js';
import { library } from '../js/lib/muscles.js'; import { addDays } from '../js/lib/dates.js';
import { CLASSES, CLASSPLANS, makeClassPlan, DO, GROUPS } from '../js/lib/classes.js'; import { PHASED, makePhased } from '../js/lib/phased.js'; import { makeReady, READY, makeRun, RUNS } from '../js/lib/programmes.js';
import { zip, fromName, nameOf } from '../js/lib/photos.js'; import { unzip } from '../js/lib/watch.js'; import { dishFood } from '../js/lib/fuel.js';
const X = library(), map = new Map(X.map(e => [e.id, e])), ctx = { exercises: X, index: new Map(), now: '2026-12-25' }, flow = l => Object.fromEntries(l.flatMap(([d, n]) => Array.from({ length: n }, (_, i) => [addDays(d, i), { date: addDays(d, i), flow: 2 }])));
test('periods join over a short gap, and cycles leave out missed entries', () => {
  const d = flow([['2026-08-01', 5], ['2026-08-29', 4], ['2026-09-26', 5], ['2026-12-01', 5]]); delete d['2026-08-03']; const ps = periods(d); assert.deepEqual(ps.map(p => p.len), [5, 4, 5, 5]); assert.deepEqual(cycles(ps).map(c => c.len), [28, 28, 66]);
  const far = flow([['2026-01-01', 5], ['2026-08-01', 5]]); assert.ok(cycles(periods(far))[0].odd);
});
test('a window is only given after two full cycles, and says when it is late', () => {
  assert.equal(standing(flow([['2026-10-01', 5], ['2026-10-29', 5]]), '2026-11-10').next, null);
  const s = standing(flow([['2026-09-01', 5], ['2026-09-29', 5], ['2026-10-29', 5]]), '2026-11-10'); assert.equal(s.day, 13); assert.equal(s.typical, 29); assert.equal(s.next.at, '2026-11-27'); assert.equal(s.next.from, '2026-11-25'); assert.equal(s.next.late, 0);
  assert.equal(standing(flow([['2026-09-01', 5], ['2026-09-29', 5], ['2026-10-29', 5]]), '2026-12-09').next.late, 10); assert.equal(standing({}, '2026-12-09').last, null); assert.equal(byQuarter({}, [], []), null);
});
const plan = () => ({ id: 'p', on: true, start: '2026-12-21', ...makePhased(PHASED[0], { days: 3, home: false, weeks: 12, date: null, on7: [0, 2, 4] }, ctx) });
test('the schedule follows training days, moves, and catches up', () => {
  const p = plan(), S = l => schedule(p, l, '2026-12-28', '2027-01-08').map(s => `${s.k} ${s.date}`);
  assert.deepEqual(S([]).slice(0, 4), ['0-0 2026-12-28', '0-1 2026-12-30', '0-2 2027-01-01', '1-0 2027-01-04']);
  p.moved = { '0-0': { was: '2026-12-28', to: '2026-12-31' } }; assert.deepEqual(S([]).slice(0, 3), ['0-1 2026-12-30', '0-0 2026-12-31', '0-2 2027-01-01']);
  assert.deepEqual(schedule(p, [], '2026-12-29', '2027-01-04').map(s => `${s.k} ${s.date}`), ['0-1 2026-12-30', '0-0 2026-12-31', '0-2 2027-01-01', '1-0 2027-01-04']);
  assert.deepEqual(schedule(p, [], '2027-01-01', '2027-01-04').map(s => `${s.k} ${s.date}`), ['0-0 2027-01-01', '0-1 2027-01-04']);
});
const state = o => ({ profile: { water: 2000, sleep: 8, remind: {} }, workouts: [], plans: [], days: {}, diary: {}, bodyweight: [], eat: null, ...o });
test('a week gathers sessions, runs, meals and notes', () => {
  const run = { id: 'r', on: true, ...makeRun(RUNS[0], [1, 3, 5]), kind: 'run', start: '2026-12-21' }, S = state({ plans: [plan(), run], days: { '2026-12-31': { date: '2026-12-31', todo: [{ t: 'Out' }] } }, eat: { start: '2026-12-29', days: Array.from({ length: 7 }, () => [{ slot: 'd', r: 'x', x: 1 }]) } }), w = weekOf(S, '2026-12-28', '2026-12-28');
  assert.deepEqual(w.map(d => d.due.length), [1, 1, 1, 1, 1, 1, 0]); assert.deepEqual(w.map(d => d.meals.length), [0, 1, 1, 1, 1, 1, 1]); assert.equal(w[3].todo[0].t, 'Out'); assert.ok(w.every(d => d.due.every(x => x.mins > 0 && x.name)));
  assert.equal(weekOf(S, '2026-12-14', '2026-12-28').flatMap(d => d.due).length, 0);
});
test('reminders cover a fortnight, skip what is done, and stop', () => {
  const S = state({ plans: [plan()] }), c = new Date(2026, 11, 28, 9).getTime(); assert.equal(reminders(S, '2026-12-28', c).length, 0); S.profile.remind = { train: '17:30', water: true, bed: '22:15', weigh: '08:00', weighDay: 0 };
  const r = reminders(S, '2026-12-28', c); assert.ok(r.every((x, i) => x.at > c && (!i || r[i - 1].at <= x.at))); assert.equal(r.filter(x => x.id === 'train').length, 6); assert.equal(r.filter(x => x.id === 'weigh').length, 1); assert.equal(r.filter(x => x.id === 'bed').length, 14); assert.equal(glance(S, '2026-12-28').length, 7);
  S.workouts = [{ id: 'w', date: '2026-12-28', name: 'x', entries: [] }]; assert.ok(!reminders(S, '2026-12-28', c).some(x => x.id === 'train' && new Date(x.at).getDate() === 28));
});
test('programmes, classes and recipes survive the trip to another phone', () => {
  for (const p of [...PHASED.map(r => makePhased(r, { days: 4, home: true, weeks: 12, date: null, on7: [0, 1, 3, 4] }, ctx)), ...CLASSPLANS.map(c => makeClassPlan(c, [0, 2])), ...READY.slice(0, 6).map(r => ({ name: r.name, on7: [0, 2, 4], ...makeReady(r, ctx) }))]) {
    if (!canPass(p)) continue; const o = readPass('Here you go\n' + passPlan(p, map) + '\nEnjoy', X), v = o.value; assert.equal(o.added.length, 0); assert.equal(v.weeks, p.weeks); assert.deepEqual(v.days.map(d => [d.name, d.items.length, d.cls, d.then]), p.days.map(d => [d.name, d.items.length, d.cls, d.then?.some(Boolean) ? d.then : undefined]));
    p.days.forEach((d, i) => d.items.forEach((it, j) => { const q = v.days[i].items[j]; assert.equal(q.ex, it.ex); for (const k of ['sets', 'lo', 'hi', 'rest', 'mins', 'slot', 'end']) if (it[k] != null) assert.equal(q[k], it[k], k); assert.equal(q.ph?.length, it.ph?.length); }));
  }
  const c = readPass(passClass(CLASSES[0]), X); assert.deepEqual(c.value.blocks, CLASSES[0].blocks);
  const f = dishFood({ id: 'm1', name: 'Soup', portions: 4, steps: 'Boil it', items: [{ g: 200, f: { name: 'Carrot', per: [40, 0, 0, 9, 5, 3, 1, .1], unit: 'g', veg: 1 } }] }), r = readPass(passRecipe(f), X); assert.deepEqual(r.value.per, f.per); assert.equal(r.value.rec.items[0].g, 200); assert.equal(r.value.rec.portions, 4);
});
test('nothing odd gets in from outside', () => {
  for (const t of ['', 'hello', '{}', '[]', '{"app":"x"}', '{"app":"ledger","kind":"nope"}', '{"app":"ledger","kind":"plan"}', '{"app":"ledger","kind":"plan","plan":{"days":[{"items":[{"x":9}]}]},"exercises":[]}', '{"app":"ledger","kind":"recipe","recipe":{"per":["a"]}}', '{"app":"ledger","kind":"class","class":{"blocks":[["a",1,1,1,"__proto__ constructor"]]}}', '{"app":"ledger","kind":"backup"}']) assert.throws(() => readPass(t, X), e => /[.]$/.test(e.message));
  const c = cleanClass({ blocks: [['<b>x</b>', 1e9, -5, 'x', 'cat toString cat']], kind: 'zzz' }, 'N'); assert.deepEqual(c.blocks, [['<b>x</b>', 10, 10, 10, 'cat cat']]); assert.equal(c.kind, 'low');
  assert.deepEqual(new Set(GROUPS.flatMap(g => g[1].split(' '))), new Set(Object.keys(DO)));
});
test('photos go into a zip and come back', async () => {
  const p = { date: '2026-12-25', view: 'front', at: 5 }, b = new Blob([new Uint8Array([1, 2, 3, 200])]), z = await zip([{ name: nameOf(p), blob: b }, { name: 'b.jpg', blob: new Blob(['hello']) }]), l = await unzip(z);
  assert.deepEqual(fromName(l[0].name), p); assert.deepEqual([...new Uint8Array(await (await l[0].blob()).arrayBuffer())], [1, 2, 3, 200]); assert.equal(await l[1].text(), 'hello'); assert.equal(fromName('x.jpg'), null);
  const { writeFileSync } = await import('node:fs'); if (process.env.ZIP_OUT) writeFileSync(process.env.ZIP_OUT, new Uint8Array(await z.arrayBuffer()));
});
