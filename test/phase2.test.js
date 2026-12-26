import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { gunzipSync } from 'node:zlib';
import * as F from '../js/lib/food.js'; import * as E from '../js/lib/eat.js'; import * as P from '../js/lib/plan.js'; import * as W from '../js/lib/well.js';
import { MOVES, moveFor } from '../js/lib/moves.js'; import { library } from '../js/lib/muscles.js'; import { makeBackup, readBackup, readFitNotes, mergeImport } from '../js/lib/model.js'; import { buildIndex } from '../js/lib/stats.js';
import { fill, lookup, find } from '../js/lib/shopsearch.js';
const D = JSON.parse(fs.readFileSync(new URL('../data/food/recipes.json', import.meta.url))), R = new Map(D.recipes.map(r => [r.id, r])), now = '2026-01-05';
test('every built-in exercise has a movement', () => { for (const x of library()) { const m = moveFor(x); assert.ok(MOVES[m], `${x.name} → ${m}`); } });
test('plans fit the time, the kit and the days asked for', () => {
  const ex = library(), m = new Map(ex.map(e => [e.id, e]));
  for (const aim of P.AIMS.map(a => a[0])) for (const days of [2, 3, 4, 5, 6]) for (const mins of [30, 60]) for (const kit of [[], ['dumbbell'], P.KIT.map(k => k[0])]) {
    const p = P.build({ aim, days, mins, kit, level: 'some', weeks: 8 }, { exercises: ex, index: new Map(), now }), at = JSON.stringify({ aim, days, mins, kit });
    assert.equal(p.days.length, days, at);
    for (const d of p.days) { assert.ok(d.items.length >= 3, at + d.name + d.items.length); assert.ok(P.estimate(d) <= mins + 5, at + P.estimate(d)); assert.equal(new Set(d.items.map(i => i.ex)).size, d.items.length, at); for (const i of d.items) assert.ok(P.canDo(m.get(i.ex), kit), at + i.ex); }
  }
});
test('meal weeks respect the diet and come close to the target', () => {
  const target = F.targets({ sex: 'female', age: 33, kg: 65, cm: 166, act: 1.5, goal: 'keep' });
  for (const [diet] of E.DIETS) for (const avoid of [[], ['g'], ['d', 'n']]) {
    const w = E.makeWeek(D.recipes, { target, diet, avoid, snacks: 1, seed: 3 }); assert.ok(w, diet + avoid); assert.equal(w.length, 7);
    for (const d of w) { for (const i of d) assert.ok(E.allowed(R.get(i.r), { diet, avoid }), R.get(i.r).name); const k = E.dayTotal(d, R)[0]; assert.ok(Math.abs(k / target.kcal - 1) < .15, `${diet} ${avoid} ${Math.round(k)} of ${target.kcal}`); }
  }
});
test('targets never go below a safe floor', () => {
  for (const sex of ['male', 'female']) for (const kg of [45, 60, 90, 140]) for (const age of [18, 40, 80]) for (const goal of ['lose', 'keep', 'gain']) { const t = F.targets({ sex, kg, age, cm: 168, act: 1.35, goal, pace: 'faster' }); if (!t || t.stop) continue; assert.ok(t.kcal >= 1200, `${sex} ${kg} ${age} ${goal} ${t.kcal}`); assert.ok(F.bmi(kg, 168) >= 20 || t.goal !== 'lose', 'no weight loss target when already light'); }
});
test('barcodes and shop search', () => {
  assert.ok(F.barcode('5000165024014')); assert.ok(!F.barcode('5000165024015'));
  fill(new TextDecoder('windows-1252').decode(gunzipSync(fs.readFileSync(new URL('../data/food/uk.bin', import.meta.url)))));
  assert.equal(F.shopFood(lookup('5000165024014')).name, 'Pure Irish Butter'); assert.equal(lookup('2000000000008'), null); assert.ok(find('tesco houmous').length > 3);
});
test('nutrition sums and units', () => {
  assert.deepEqual(F.nutri([200, 10, null], 50), [100, 5, null]); assert.equal(F.energy(100, 'kJ'), '418');
  const s = W.toStone(W.fromStone(13, 4)); assert.deepEqual(s, { st: 13, lb: 4 }); assert.deepEqual(W.toFeet(180.3), { ft: 5, in: 11 });
});
test('backups from the first version still open, and new ones keep everything', () => {
  const s = { profile: { name: 'A' }, workouts: [], exercises: [], routines: [], bodyweight: [], foods: [{ id: 'o1' }], meals: [], plans: [{ id: 'p' }], diary: { [now]: [] }, days: { [now]: { water: 500 } }, measures: [], eat: null };
  const j = JSON.parse(makeBackup(s)), b = readBackup(JSON.stringify(j)); assert.equal(b.foods.length, 1); assert.equal(b.plans.length, 1);
  for (const k of ['foods', 'meals', 'plans', 'diary', 'days', 'measures', 'eat']) delete j[k]; j.version = 1; assert.doesNotThrow(() => readBackup(JSON.stringify(j)));
});
test('every exercise in a real export has a movement, and plans build from it', { skip: !process.env.FITNOTES }, () => {
  const L = library(), r = mergeImport(readFitNotes(fs.readFileSync(process.env.FITNOTES, 'utf8')), L, []), ex = [...L, ...r.exercises]; for (const x of r.exercises) assert.ok(MOVES[moveFor(x)], x.name);
  const p = P.build({ aim: 'muscle', days: 4, mins: 60, kit: P.KIT.map(k => k[0]), level: 'lots', weeks: 8 }, { exercises: ex, index: buildIndex(r.workouts), now: '2026-12-11' }); assert.equal(p.days.length, 4);
});
