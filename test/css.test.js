import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
// State words are added to many kinds of element, so a bare rule for one would restyle them all.
test('no bare rule for a state class', () => { const css = fs.readFileSync(new URL('../css/app.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, ''); for (const c of ['done', 'on', 'now', 'picked', 'full', 'big', 'run', 'cont', 'live', 'warm']) assert.ok(!new RegExp(`(^|[},])\\s*\\.${c}\\s*[{,]`).test(css), `.${c} is styled on its own`); });
