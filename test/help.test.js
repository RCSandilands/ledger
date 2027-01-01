import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { HELP, GROUPS, AREA, namesIn, findHelp, isHow } from '../js/lib/help.js'; import { PLACES } from '../js/lib/find.js'; import { MENU } from '../js/lib/menu.js';
const dirs = ['js/screens', 'js/ui', 'js/lib'], src = dirs.flatMap(d => readdirSync(d).filter(f => f.endsWith('.js') && !/^(help|news|tour|howto)\.js$/.test(f)).map(f => readFileSync(`${d}/${f}`, 'utf8'))).concat(['AddPage', 'MainActivity', 'GymPage', 'RunPage'].map(f => readFileSync(`android/wear/src/main/kotlin/app/ledger/fitness/watch/${f}.kt`, 'utf8')), readFileSync('android/wear/src/main/res/values/values.xml', 'utf8'), ['Easy', 'Steady', 'Fast'].map(n => n + ' pace').join('\n')).join('\n').replace(/<\$\{Icon\}[^>]*>/g, '');
const app = readFileSync('js/app.js', 'utf8'), pages = new Set(app.match(/const PAGES = \{[\s\S]*?\n\};/)[0].match(/[a-z]+(?=: )/g));
test('every name in the help guide is a name the app uses', () => { const bad = HELP.flatMap(h => h[5].flatMap(namesIn).filter(n => !src.includes(n)).map(n => `${h[0]}: ${n}`)); assert.deepEqual(bad, []); });
test('answers are short, have unique ids and lead somewhere real', () => {
  assert.equal(new Set(HELP.map(h => h[0])).size, HELP.length); assert.ok(GROUPS.length <= 9);
  for (const [id, , , title, , steps, to] of HELP) { assert.ok(steps.length >= 2 && steps.length <= 6, id); for (const s of steps) { assert.ok(s.length < 210, `${id}: ${s.length}`); assert.ok(!/[·—]/.test(s), id); assert.equal((s.match(/\*/g) || []).length % 2, 0, id); } assert.ok(title.length < 48, id); for (const [r] of to) assert.ok(pages.has(r.split('/')[0]), `${id} ${r}`); }
  for (const l of Object.values(AREA)) for (const id of l) assert.ok(HELP.some(h => h[0] === id), id);
});
test('questions in people’s own words find the right answer', () => {
  const want = { 'how do i add a set': 'workout', 'log a workout': 'workout', 'start workout': 'workout', 'rest timer': 'rest', 'scan barcode': 'scan', 'log food': 'food', '5k time': 'times', 'resume workout': 'resume', 'delete workout': 'fix', 'superset': 'change', '1rm': 'strength', 'clear plan': 'eat', 'connect strava': 'connect', 'apple health': 'apple', 'new phone': 'move', 'half marathon': 'times', 'hide calories': 'targets', 'widgets': 'widgets', 'how do I update the app?': 'update', 'where is my data saved': 'backup', 'dark mode': 'look', 'sauna': 'heat', 'samsung health': 'samsung', 'install on watch': 'watchapp', 'change home screen': 'today', 'tesco prices': 'shop' };
  for (const [q, id] of Object.entries(want)) assert.ok(findHelp(q).slice(0, 3).some(h => h[0] === id), `${q}: ${findHelp(q).slice(0, 3).map(h => h[0])}`);
  assert.ok(!findHelp('where is my backup').some(h => h[0] === 'recover')); assert.ok(isHow('How do I log a workout') && isHow('how to scan') && !isHow('how far did I run last month') && !isHow('how did I sleep last week'));
  assert.deepEqual(findHelp('how do i'), []); assert.deepEqual(findHelp('zzqx'), []);
});
test('everything in the menus can be found by searching', () => { const have = new Set(PLACES.map(p => p[0])); assert.deepEqual([...new Set(Object.values(MENU).flat().flatMap(g => g[1].map(x => x[0])))].filter(r => !have.has(r)), []); });
