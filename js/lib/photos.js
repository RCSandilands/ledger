// Progress photos. Kept in their own store on this phone, never sent anywhere. The backup file leaves them out, so they have a zip of their own.
import { demo } from './demo.js';
let db; const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('ledger-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
const run = async (mode, f) => { if (demo) return mode === 'readonly' ? [] : undefined; const d = await open(); return new Promise((ok, no) => { const t = d.transaction('photos', mode), r = f(t.objectStore('photos')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const VIEWS = [['front', 'Front'], ['side', 'Side'], ['back', 'Back']];
export const allPhotos = async () => (await run('readonly', s => s.getAll())).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at);
export const keepPhoto = p => run('readwrite', s => s.put(p)), dropPhoto = id => run('readwrite', s => s.delete(id)), dropAll = () => run('readwrite', s => s.clear());
/** Small enough to keep hundreds, sharp enough for a phone screen. Redrawing also drops the location saved in a photo. */
export async function shrink(file, max = 1400) {
  const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close();
  return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('blank')), 'image/jpeg', .86));
}

/* A plain zip of the pictures: any phone or computer can open it, and Ledger can read it back. */
let table; const crc = b => { table ||= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; }); let c = ~0; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
export async function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const f of files) {
    const b = new Uint8Array(await f.blob.arrayBuffer()), name = new TextEncoder().encode(f.name), c = crc(b), head = (sig, more) => { const d = new DataView(new ArrayBuffer(more ? 46 : 30)); let o = 0; const u4 = v => { d.setUint32(o, v, true); o += 4; }, u2 = v => { d.setUint16(o, v, true); o += 2; }; u4(sig); if (more) u2(20); u2(20); u2(0x800); u2(0); u2(0); u2(33); u4(c); u4(b.length); u4(b.length); u2(name.length); u2(0); if (more) { u2(0); u2(0); u2(0); u4(0); u4(at); } return new Uint8Array(d.buffer); };
    dir.push(head(0x02014b50, true), name); parts.push(head(0x04034b50), name, f.blob); at += 30 + name.length + b.length;
  }
  const size = dir.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
export const nameOf = p => `${p.date}-${p.view}-${p.at}.jpg`;
/** The date, view and order from a name written above, or null for any other picture. */
export const fromName = n => { const m = /(?:^|\/)(\d{4}-\d\d-\d\d)-(front|side|back)-(\d+)\.jpg$/.exec(n); return m && { date: m[1], view: m[2], at: +m[3] }; };
