import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as N from '../js/lib/now.js'; import * as K from '../js/lib/checkin.js'; import { review } from '../js/lib/well.js'; import { addDays } from '../js/lib/dates.js';
const S = (o = {}) => ({ workouts: [], diary: {}, days: {}, bodyweight: [], plans: [], profile: { sleep: 8, water: 2000, steps: 8000, showEnergy: true, target: { kcal: 2300, prot: 150 }, ...o.profile }, ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'profile')) });
const week = (from, f) => Object.fromEntries(Array.from({ length: 7 }, (_, i) => [addDays(from, i), f(i)]));
test('one thing leads Today, by the hour', () => {
  const f = o => N.lead({ h: 9, due: false, did: false, meals: [], usual: null, ...o });
  assert.equal(f({ due: true }), 'train'); assert.equal(f({ due: true, usual: 18 }), 'meal'); assert.equal(f({ due: true, usual: 18, meals: ['b'] }), 'train'); assert.equal(f({ h: 17, due: true, usual: 18 }), 'train');
  assert.equal(f({}), 'meal'); assert.equal(f({ h: 16 }), 'rest'); assert.equal(f({ h: 16, did: true }), 'done'); assert.equal(f({ h: 23, due: true }), 'sleep'); assert.equal(f({ h: 2 }), 'sleep');
});
test('the checklist runs in the order of a day and training sits where it usually happens', () => {
  const o = { due: true, did: false, meals: ['b'], sleep: 7, water: 500, goal: 2000 };
  assert.deepEqual(N.dayList({ ...o, usual: 6 }).map(x => x.k), ['train', 'sleep', 'b', 'l', 'd', 'water']); assert.deepEqual(N.dayList({ ...o, usual: 17 }).map(x => x.k), ['sleep', 'b', 'l', 'train', 'd', 'water']); assert.equal(N.dayList({ ...o, due: false }).some(x => x.k === 'train'), false);
  assert.equal(N.layoutOf({}), 'all'); assert.equal(N.layoutOf({ layout: 'gone' }), 'all');
});
test('the check-in is about this week on Sunday and last week otherwise, and is asked once', () => {
  assert.equal(K.weekFor('2027-01-03'), '2026-12-28'); assert.equal(K.weekFor('2027-01-05'), '2026-12-28'); const s = S({ days: { '2026-12-30': { sleep: 7 } } });
  assert.ok(K.due(s, '2027-01-03') && K.due(s, '2027-01-05')); assert.ok(!K.due(s, '2027-01-06')); assert.ok(!K.due(S(), '2027-01-03')); s.profile.checkin = { seen: '2026-12-28' }; assert.ok(!K.due(s, '2027-01-04')); assert.ok(!K.due(S({ days: { '2027-01-04': { sleep: 7 } } }), '2027-01-04'));
});
test('short sleep is the first thing suggested, and the count follows it', () => {
  const s = S({ days: week('2026-12-28', () => ({ sleep: 5.8, steps: 9000, water: 2200 })) }), l = K.suggest(s, review(s, '2027-01-03')); assert.equal(l[0].k, 'sleep'); assert.ok(l[0].aim > 5.8 && l[0].aim <= 7);
  const f = K.start(l[0], '2027-01-03'); assert.equal(f.from, '2027-01-04'); assert.equal(f.to, '2027-01-10'); assert.equal(K.start({ k: 'water', want: 5 }, '2027-01-05').to, '2027-01-10'); assert.equal(K.start({ k: 'water', want: 5 }, '2027-01-09').want, 2);
  s.days['2027-01-04'] = { sleep: 7.5 }; s.days['2027-01-05'] = { sleep: 5 }; const g = K.focusOf(s, f, '2027-01-05'); assert.equal(g.n, 1); assert.equal(g.left, 5); assert.ok(g.live && !g.over); assert.equal(K.focusOf(s, { k: 'gone', from: '2027-01-04' }, '2027-01-05'), null);
});
test('losing weight fast suggests eating more, never less, and nothing about weight when care is needed', () => {
  const bw = [['2026-12-24', 80], ['2027-01-02', 78]].map(([date, v]) => ({ date, v })), s = S({ bodyweight: bw }), l = K.suggest(s, review(s, '2027-01-03')); assert.equal(l[0].k, 'eat'); assert.match(l[0].title, /more/);
  const c = S({ bodyweight: bw, profile: { body: { care: true, goal: 'lose' } } }); assert.ok(!K.suggest(c, review(c, '2027-01-03')).some(x => ['eat', 'weigh'].includes(x.k)));
  assert.doesNotMatch(fs.readFileSync(new URL('../js/lib/checkin.js', import.meta.url), 'utf8').replace(/^\/\*\*.*$/gm, ''), /eat less|cut calories|fail/i);
});
test('the headline says what went well and copes with an empty week', () => { const s = S(); assert.match(K.headline(review(s, '2027-01-03'), {}), /quiet/); assert.match(K.headline({ sessions: 3, planned: 3, sleepDays: 5, sleep: 7.6 }, { sleep: 7 }), /every session you planned and you slept longer/); });
test('the quick tour is short, every page with tips exists, and every tip has words', async () => {
  const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), t = src('js/screens/tour.js'), short = t.slice(t.indexOf('SHORT = ['), t.indexOf('const STOPS')); assert.equal((short.match(/^ {2}\[/gm) || []).length, 5);
  const app = src('js/app.js'), tips = src('js/screens/first.js'); for (const [, k] of tips.slice(tips.indexOf('TIPS = {'), tips.indexOf('export const wants')).matchAll(/^ {2}(\w+): \[\[/gm)) assert.match(app, new RegExp(`[ {]${k}: `), k);
});
