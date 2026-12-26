import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { readFitNotes, mergeImport, toFitNotesCsv, makeBackup, readBackup, mergeExercises, makeRoutineFile, readRoutineFile } from '../js/lib/model.js';
import { thin, e1rm, buildIndex, records, achievements, platesFor, muscleSets, muscleStatus, weekly, kindOf, streakWeeks, volume } from '../js/lib/stats.js';
import { library, inferMuscles, inferEquipment, makeExercise } from '../js/lib/muscles.js';
import { weekStart, addDays, daysBetween } from '../js/lib/dates.js';
const HEAD = 'Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time\n';
const CSV = HEAD + `2024-01-01,Barbell Squat,Legs,100.0,kgs,5,,,
2024-01-01,Barbell Squat,Legs,110.0,kgs,3,,,
2024-01-01,"Row, odd ""one""",Back,220.462,lbs,10,,,
2024-01-03,Running (Treadmill),Cardio,,,,1.0,mi,0:05:30
`;
const load = (csv = CSV, ex = library(), w = []) => mergeImport(readFitNotes(csv), ex, w);
const S = (w, r, x) => ({ w, r, ...x });
test('reads FitNotes files including quotes, pounds, miles and times', () => {
  const p = readFitNotes('\ufeff' + CSV.replace(/\n/g, '\r\n')); assert.equal(p.sets, 4); assert.equal(p.days.size, 2);
  const d = p.days.get('2024-01-01'); assert.equal(d[1].ex, 'row, odd "one"'); assert.equal(d[1].sets[0].w, 100);
  assert.deepEqual(p.days.get('2024-01-03')[0].sets[0], { w: 0, r: 0, d: 1.609, t: 330 });
  assert.throws(() => readFitNotes('a,b\n1,2'), /not a FitNotes export/);
});
test('importing twice adds nothing, and Ledger days are left alone', () => {
  const a = load(); assert.equal(a.added, 2); assert.equal(a.exercises.length, 1);
  const ex = [...library(), ...a.exercises], b = load(CSV, ex, a.workouts);
  assert.deepEqual([b.added, b.refreshed, b.exercises.length], [0, 0, 0]);
  const grown = load(CSV + '2024-01-03,Barbell Squat,Legs,60,kgs,5,,,\n', ex, a.workouts); assert.equal(grown.refreshed, 1);
  const own = a.workouts.map(w => ({ ...w, src: 'ledger' })), c = load(CSV, ex, own); assert.deepEqual([c.added, c.kept], [0, 2]);
});
test('import follows an exercise that was renamed or merged', () => {
  const ex = library(); const sq = ex.find(e => e.id === 'barbell squat'); sq.id = 'bs'; sq.name = 'Back Squat'; sq.aliases = ['barbell squat'];
  assert.equal(load(CSV, ex).workouts[0].entries[0].ex, 'bs');
});
test('CSV export reads back as the same workouts', () => {
  const a = load(), m = new Map([...library(), ...a.exercises].map(e => [e.id, e]));
  const b = readFitNotes(toFitNotesCsv(a.workouts, m)); assert.equal(b.sets, 4); assert.equal(b.days.get('2024-01-01')[0].sets[1].w, 110);
  assert.equal(b.days.get('2024-01-03')[0].sets[0].t, 330);
});
test('estimated max and records', () => {
  assert.equal(e1rm(S(100, 1)), 100); assert.equal(Math.round(e1rm(S(160, 5)) * 10) / 10, 186.7); assert.equal(e1rm(S(50, 15)), 0);
  const r = records(buildIndex(load().workouts).get('barbell squat')); assert.equal(r.weight.v, 110); assert.equal(r.repMax[5].v, 100); assert.equal(r.repMax[3].v, 110);
});
const sess = (date, ...sets) => ({ date, sets, top: Math.max(...sets.map(s => s.w)), e1rm: Math.max(...sets.map(e1rm)) });
test('achievements: records, most reps, best since a break, warm-ups ignored', () => {
  const h = [sess('2025-04-01', S(150, 3)), sess('2026-09-01', S(80, 8)), sess('2026-11-01', S(80, 10))];
  const k = (s, e = []) => achievements(h, e, s, '2026-12-24').map(a => a.kind);
  assert.deepEqual(k(S(155, 3)), ['weight', 'e1rm']); assert.deepEqual(k(S(80, 11)), ['reps']); assert.deepEqual(k(S(80, 8)), []);
  assert.deepEqual(k(S(90, 3)), []); assert.deepEqual(k(S(100, 5, { warm: true })), []); 
  assert.deepEqual(achievements([sess('2025-04-01', S(150, 5)), sess('2026-11-01', S(80, 10))], [], S(100, 4), '2026-12-24').map(a => a.since), ['2025-04-01']);
  assert.deepEqual(achievements([], [], S(100, 5), '2026-12-24'), []);
  assert.deepEqual(achievements([sess('2026-01-01', S(0, 8))], [], S(0, 9), '2026-12-24').map(a => a.kind), ['reps']);
});
test('long charts keep the best of each month', () => {
  const p = Array.from({ length: 100 }, (_, i) => ({ date: addDays('2025-01-01', i), v: i % 31 })), t = thin(p);
  assert.equal(t.length, 4); assert.equal(Math.max(...t.map(x => x.v)), 30); assert.equal(thin(p.slice(0, 9)).length, 9);
});
test('plates', () => {
  assert.deepEqual(platesFor(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25]).plates, [25, 15]);
  assert.equal(platesFor(101, 20, [25, 15]).left, 0.5); assert.ok(platesFor(10, 20, [5]).under);
});
test('muscle sets, status and weeks', () => {
  const m = new Map(library().map(e => [e.id, e])), w = [{ id: 1, date: '2026-12-01', entries: [{ ex: 'barbell squat', sets: [S(60, 5, { warm: true }), S(100, 5), S(100, 5)] }] }];
  const s = muscleSets(w, m, '2026-12-01', '2026-12-31'); assert.equal(s.quads, 2); assert.equal(s.hamstrings, 1);
  assert.equal(muscleStatus(w, m, '2026-12-10').find(x => x.muscle === 'quads').since, 9);
  assert.equal(weekly(w, m, '2026-12-24', 8).reduce((a, b) => a + b.sets, 0), 2);
  assert.equal(weekStart('2026-12-24'), '2026-12-21'); assert.equal(addDays('2024-02-28', 2), '2024-03-01'); assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(streakWeeks([{ date: '2026-12-15' }, { date: '2026-12-08' }], '2026-12-24'), 2);
  assert.equal(volume([S(20, 10)], { load: 'each' }), 400);
});
test('backup and routine files round-trip and reject strangers', () => {
  const s = { profile: { name: 'A' }, exercises: library(), routines: [], workouts: load().workouts, bodyweight: [] };
  assert.deepEqual(readBackup(makeBackup(s)).workouts, s.workouts); assert.throws(() => readBackup('{}'), /not a Ledger backup/); assert.throws(() => readBackup('x'), /could not be read/);
  const m = new Map(library().map(e => [e.id, e])), f = makeRoutineFile({ name: 'Push', items: [{ ex: 'dip', sets: 3, reps: 8 }] }, m);
  assert.deepEqual(readRoutineFile(f, library()).items, [{ ex: 'dip', sets: 3, reps: 8 }]); assert.equal(readRoutineFile(f, []).added.length, 1);
});
test('merging exercises joins sets on the same day', () => {
  const r = mergeExercises('a', 'b', [{ id: 1, entries: [{ ex: 'a', sets: [1] }, { ex: 'b', sets: [2] }] }, { id: 2, entries: [{ ex: 'c', sets: [] }] }], [{ items: [{ ex: 'a' }] }]);
  assert.deepEqual(r.workouts, [{ id: 1, entries: [{ ex: 'b', sets: [1, 2] }] }]); assert.equal(r.routines[0].items[0].ex, 'b');
});
test('misspelt names still get muscles and equipment', () => {
  assert.deepEqual(inferMuscles('Dumbell Shrug', 'Back').p, ['traps']); assert.equal(inferEquipment('Dumbell Lunge', 'Legs'), 'dumbbell');
  for (const e of library()) assert.ok(e.muscles.p.length, e.name); assert.equal(new Set(library().map(e => e.id)).size, library().length);
  assert.equal(kindOf(makeExercise('Pull Up', 'Back')), 'reps');
});
const real = process.env.FITNOTES;
test('real export', { skip: !real }, () => {
  const p = readFitNotes(fs.readFileSync(real, 'utf8')), r = load(fs.readFileSync(real, 'utf8')); assert.equal(p.sets, 34252); assert.equal(r.added, 1102); assert.equal(p.skipped, 0);
  assert.equal(r.workouts.reduce((a, w) => a + w.entries.reduce((b, e) => b + e.sets.length, 0), 0), 34252);
  const dl = records(buildIndex(r.workouts).get('deadlift')); assert.equal(Math.round(dl.e1rm.v * 10) / 10, 186.7);
  const seen = new Map([...library(), ...r.exercises].map(e => [e.id, e]));
  if (process.env.SHOW) for (const x of p.exercises) { const e = seen.get(x.id); console.log(x.category.padEnd(10), x.name.padEnd(46), e.equip.padEnd(10), e.muscles.p.join(), '|', e.muscles.s.join()); }
});
