import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { sendWord, splitAt } from '../js/lib/sendwatch.js';
test('an address is read however it is typed', () => {
  for (const t of ['192.168.1.20:40123', ' 192.168.1.20 40123 ', '192.168.1.20 : 40123']) assert.deepEqual(splitAt(t), { host: '192.168.1.20', port: 40123 });
  assert.deepEqual(splitAt('41235', '192.168.1.20'), { host: '192.168.1.20', port: 41235 }); assert.deepEqual(splitAt(':41235', '192.168.1.20'), { host: '192.168.1.20', port: 41235 });
  for (const t of ['', '41235', '192.168.1.20', '192.168.0.300:5555', '192.168.1.20:99999', 'my watch', 'example.com:443']) assert.equal(splitAt(t), null, t);
});
test('every reason the phone can give has its own words', () => {
  const kt = ['Adb', 'Send'].map(f => fs.readFileSync(new URL(`../android/app/src/main/kotlin/app/ledger/fitness/${f}.kt`, import.meta.url), 'utf8')).join('\n');
  const why = new Set([...kt.matchAll(/(?:AdbOops|bad)\("(\w+)"/g), ...kt.matchAll(/-> "(\w+)"/g), ...kt.matchAll(/\) "(\w+)" else "(\w+)", e\.mess/g)].map(m => m[1])); assert.ok(why.size >= 9, [...why].join());
  for (const w of why) if (w !== 'fail') assert.notEqual(sendWord(w, 'send'), sendWord('fail', 'send'), w);
  assert.notEqual(sendWord('port', 'pair'), sendWord('port', 'send'));
});
