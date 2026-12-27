import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('no class is laid out twice by accident', () => {
  const css = read('css/app.css').replace(/\/\*[^]*?\*\//g, ''), seen = new Map(), known = ['two-b', 'key']; let depth = 0, buf = '', sel = '';
  for (const c of css) { if (c === '{') { if (!depth++) sel = buf.trim(); buf = ''; } else if (c === '}') { if (!--depth && !sel.startsWith('@') && /(^|[;\s])display:/.test(buf)) for (const s of sel.split(',').map(x => x.trim())) if (/^\.[\w-]+$/.test(s)) seen.set(s.slice(1), (seen.get(s.slice(1)) || 0) + 1); buf = ''; } else buf += c; }
  assert.deepEqual([...seen].filter(([k, n]) => n > 1 && !known.includes(k)).map(x => x[0]), []);
});
test('the movement for an exercise is worked out once and stays right', async () => {
  const { moveFor } = await import('../js/lib/moves.js');
  assert.equal(moveFor({ name: 'Leg curl', category: 'Legs' }), moveFor({ name: 'Leg curl', category: 'Legs' }));
  assert.notEqual(moveFor({ name: 'Close grip row', category: 'Back' }), moveFor({ name: 'Close grip row', category: 'Cardio' }));
  assert.equal(moveFor({ name: 'Leg curl', category: 'Legs', move: 'bike' }), 'bike');
});
test('nothing leaves a missing page without a way on', () => { for (const f of fs.readdirSync(new URL('../js/screens', import.meta.url))) assert.ok(!/<\$\{Head\}[^>]*title="[^"]* not found"/.test(read('js/screens/' + f)), f); });
