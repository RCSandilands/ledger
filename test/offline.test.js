import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { build } from '../tools/stamp.mjs';
test('sw.js matches the current files (run node tools/stamp.mjs)', () => assert.equal(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), build()));
