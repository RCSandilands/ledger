// The drawn pictures come in one skin, one hair colour and yellow. For any other choice they are recoloured on the phone, once, and kept.
import { S, emit } from '../lib/store.js';
import { lookOf, DRAWN } from '../lib/looks.js';
const TO = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }), BACK = new Uint8ClampedArray(4096).map((_, i) => { const c = i / 4095; return 255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055); });
const lin = h => [1, 3, 5].map(i => TO[parseInt(h.slice(i, i + 2), 16)]), lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
let db; const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('ledger-looks', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
const kept = async k => { try { const d = await open(); return await new Promise(ok => { const r = d.transaction('p').objectStore('p').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(); }); } catch {} };
const keep = async (sheet, k, b) => { try { const d = await open(), s = d.transaction('p', 'readwrite').objectStore('p'), r = s.getAllKeys(); r.onsuccess = () => { for (const o of r.result) if (o.startsWith(sheet + '|')) s.delete(o); s.put(b, k); }; } catch {} };
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** Changes the colours of one row of cells. Shading stays as drawn. px and mk are RGBA bytes of the same size. */
export function recolour(px, mk, { skin, hair, ac }) {
  const from = lookOf(), K = lin(skin).map((v, i) => v / lin(from.skin)[i]), H = lin(hair), hy = lum(lin(from.hair)), A = lin(ac), ay = lum(lin(DRAWN)), sk = skin !== from.skin, hr = hair !== from.hair, a = ac.toLowerCase() !== DRAWN.toLowerCase();
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue; const s = sk ? mk[i] / 255 : 0, h = hr ? mk[i + 1] / 255 : 0, c = a ? mk[i + 2] / 255 : 0; if (s + h + c < .02) continue;
    let r = TO[px[i]], g = TO[px[i + 1]], b = TO[px[i + 2]]; const y = .2126 * r + .7152 * g + .0722 * b, kh = (y / hy) ** .8, kc = y / ay, rest = Math.max(0, 1 - s - h - c);
    r = r * rest + s * r * K[0] + h * H[0] * kh + c * A[0] * kc; g = g * rest + s * g * K[1] + h * H[1] * kh + c * A[1] * kc; b = b * rest + s * b * K[2] + h * H[2] * kh + c * A[2] * kc;
    const m = Math.max(r, g, b); if (m > .8) { const t = (.8 + .2 * (1 - Math.exp(-(m - .8) * 3))) / m; r *= t; g *= t; b *= t; }
    px[i] = BACK[r * 4095 | 0]; px[i + 1] = BACK[g * 4095 | 0]; px[i + 2] = BACK[b * 4095 | 0];
  }
}
async function draw(sheet, look) {
  const [a, m] = await Promise.all([img(`data/${sheet}.webp`), img(`data/${sheet}-mask.webp`)]), W = a.naturalWidth, H = a.naturalHeight, c = document.createElement('canvas'), o = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), q = o.getContext('2d', { willReadFrequently: true }); c.width = o.width = W; c.height = H; const step = 160; o.height = step; g.drawImage(a, 0, 0);
  for (let y = 0; y < H; y += step) { const h = Math.min(step, H - y), p = g.getImageData(0, y, W, h), k = m.naturalHeight / H; q.clearRect(0, 0, W, step); q.drawImage(m, 0, y * k, m.naturalWidth, h * k, 0, 0, W, h); recolour(p.data, q.getImageData(0, 0, W, h).data, look); g.putImageData(p, 0, y); await new Promise(r => setTimeout(r, 0)); }
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('No picture')), 'image/webp', .88));
}
const have = new Map(), busy = new Set(); let ac = '';
const now = () => ({ ...lookOf(S.profile?.look), ac: ac || DRAWN });
const keyOf = (sheet, l) => `${sheet}|${l.skin}|${l.hair}|${l.ac}|3`;
/** The address of a sheet of pictures, in the colours chosen. Until those are ready, the ones as drawn. */
export function sheetUrl(name) {
  const sheet = `${name}-${S.profile?.figure === 'female' ? 'female' : 'male'}`, l = now(), base = lookOf(); if (l.skin === base.skin && l.hair === base.hair && l.ac.toLowerCase() === DRAWN.toLowerCase()) return `data/${sheet}.webp`;
  const k = keyOf(sheet, l), got = have.get(k); if (got) return got; if (!busy.has(k)) make(sheet, k, l); return `data/${sheet}.webp`;
}
async function make(sheet, k, l) {
  busy.add(k); try { let b = await kept(k); if (!b) { await new Promise(r => setTimeout(r, 350)); if (keyOf(sheet, now()) !== k) return; b = await draw(sheet, l); keep(sheet, k, b); } for (const [o, u] of have) if (o.startsWith(sheet + '|')) { have.delete(o); setTimeout(() => URL.revokeObjectURL(u), 4000); } have.set(k, URL.createObjectURL(b)); emit(); } catch (e) { console.warn('Pictures stay as drawn', e); return; } finally { if (have.has(k) || keyOf(sheet, now()) !== k) busy.delete(k); }
}
/** Called when the app's accent colour changes. */
export function accentIs(hex) { if (/^#[0-9a-f]{6}$/i.test(hex) && hex !== ac) { ac = hex; emit(); } }
