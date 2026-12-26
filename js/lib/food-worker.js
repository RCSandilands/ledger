// Keeps the UK shop list off the main thread, so typing stays smooth.
import { fill, find, lookup } from './shopsearch.js';
let ready;
async function load() {
  const r = await fetch(new URL('../../data/food/uk.bin', import.meta.url)); if (!r.ok) throw new Error('fetch');
  fill(new TextDecoder('windows-1252').decode(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
}
onmessage = async ({ data: m }) => {
  try { await (ready ||= load().catch(e => { ready = null; throw e; })); postMessage({ id: m.id, ok: m.code ? lookup(m.code) : m.q ? find(m.q, m.shop) : true }); }
  catch { postMessage({ id: m.id, error: typeof DecompressionStream === 'undefined' ? 'old' : 'load' }); }
};
