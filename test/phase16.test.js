import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { PLACES, SETTINGS, best, fit, wordsOf, homeOf, HOME } from '../js/lib/find.js';
import { NEWS, VERSION } from '../js/lib/news.js';
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('every place search offers is a page the app has', () => { const app = src('js/app.js'); for (const [r] of PLACES) assert.match(app, new RegExp(`\\b${r.split('/')[0]}: `), r); });
test('every setting search offers is on the page it names', () => { const s = src('js/screens/settings.js'); for (const [page, id] of SETTINGS) { assert.ok(s.includes(`\n  ${page}: [`), page); assert.ok(s.includes(`id="${id}"`), id); } });
test('search puts the closest name first and forgives accents and apostrophes', () => {
  const f = q => best(q, SETTINGS, s => s[2], s => s[3])[0]?.[2];
  assert.equal(f('dark'), 'Dark or light'); assert.equal(f('light mode'), 'Dark or light'); assert.equal(f('font'), 'Text size'); assert.equal(f('backup'), 'Save a backup'); assert.equal(f('whats new'), 'What’s new'); assert.equal(f('kg'), 'Plates at your gym'); assert.equal(f('zzz'), undefined);
  assert.equal(best('sleep', PLACES, p => p[1], p => p[3])[0][0], 'sleep'); assert.ok(fit(wordsOf('creme'), 'Crème fraîche')); assert.equal(fit(wordsOf(''), 'x'), 0); });
test('a saved Today order keeps working when parts are added or taken away', () => {
  const all = HOME.map(h => h[0]); assert.deepEqual(homeOf({}), { order: all, off: ['ready', 'week', 'well'] });
  const h = homeOf({ home: { order: ['food', 'gone', 'food', 'body'], off: ['rings', 'gone'] } }); assert.deepEqual(h.order.slice(0, 3), ['food', 'caffeine', 'body']); assert.equal(h.order.length, all.length); assert.equal(new Set(h.order).size, all.length); assert.deepEqual(h.off, ['rings']); });
test('the version in Settings is the version of the Android app', () => { assert.equal(NEWS[0][0], VERSION); assert.ok(src('android/app/build.gradle.kts').includes(`versionName = "${VERSION}"`)); });
/* ---------- colours ---------- */
const css = src('css/app.css'), pick = re => Object.fromEntries([...css.match(re)[1].matchAll(/--([a-z0-9]+): (#[0-9A-Fa-f]{3,8})/g)].map(m => [m[1], m[2]]));
const lum = h => { const x = h.length === 4 ? [...h.slice(1)].map(c => c + c) : h.slice(1).match(/../g); const [r, g, b] = x.map(c => { const v = parseInt(c, 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const con = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
test('text can be read in every look', () => {
  const dark = pick(/:root, \.dk[^{]*\{([^}]*)\}/), light = { ...dark, ...pick(/data-mode=light\] \{([^}]*)\}/) }, black = { ...dark, ...pick(/data-mode=black\] \{([^}]*)\}/) };
  for (const [n, l] of Object.entries({ dark, light, black })) for (const bg of ['bg', 's1', 's2']) for (const t of ['ink', 'mut', 'soft', 'bad', 'vio', 'rose', 'blu', 'grn', ...(n === 'light' ? ['act'] : [])]) assert.ok(con(l[t], l[bg]) >= 4.5, `${n}: ${t} on ${bg} is ${con(l[t], l[bg]).toFixed(2)}`);
  for (const m of css.matchAll(/data-mode=light\]\[data-accent=(\w+)\] \{ --act: (#\w+)/g)) for (const bg of ['bg', 's1', 's2']) assert.ok(con(m[2], light[bg]) >= 4.5, `${m[1]} on ${bg}`);
  assert.ok(con(light.onbad, light.bad) >= 4.5); });
