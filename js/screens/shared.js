// Something shared to Ledger from another app: a body scan, a receipt, a recipe or a link. Works out which, and asks when it cannot tell.
import { html, useState, useEffect, useRef, useStore, Icon, Head, Shelf, go, toast } from '../ui/kit.js';
import { S } from '../lib/store.js';
import { native } from '../lib/native.js';
import { carry } from '../lib/carry.js';
import { kindOf, readScan } from '../lib/read.js';
import { scanSheet } from './shape.js';
import { receiptFrom } from './budget.js';
import { wordsIn } from './reading.js';
const LINK = /https?:\/\/[^\s<>"]+/;
/** Looks for something another app has just handed over. The phone gives it once. */
export function takeShared() { if (!native?.shared || !S.ready || !S.profile || S.profile.setup != null) return; let o; try { o = JSON.parse(native.shared() || 'null'); } catch { return; } if (!o) return; carry.put('shared', o); go('shared'); globalThis.ledgerSort?.(); }
if (native?.shared) globalThis.ledgerShared = takeShared;
const blobOf = o => new Blob([Uint8Array.from(atob(o.b64), c => c.charCodeAt(0))], { type: o.type || 'image/jpeg' });
const to = (path, then) => { location.replace('#/' + path); if (then) setTimeout(then, 450); };
export function Shared() {
  useStore(); const [o, set] = useState(null), [text, setText] = useState(''), [busy, setBusy] = useState(true), u = useRef('');
  const send = (k, t, b) => { if (k === 'scan') { const got = readScan(t); if (!got.smm && !got.fat && !got.kg) { toast('No body figures could be read in that. Use the screen that lists skeletal muscle and body fat.', { ms: 7000 }); return to('body', () => scanSheet()); } to('body', () => scanSheet(got)); } else if (k === 'receipt') to('budget', () => receiptFrom(t)); else { const l = LINK.exec(t)?.[0]; carry.put('recipe', b ? { pics: [b] } : l && t.length < 400 ? { url: l } : { text: t }); to('snap'); } };
  const sort = async () => {
    const x = carry.take('shared'); if (!x) return setBusy(false); setBusy(true); let t = x.text || '', b = null;
    try { if (x.kind === 'image') { b = blobOf(x); if (u.current) URL.revokeObjectURL(u.current); u.current = URL.createObjectURL(b); t = await wordsIn([b]); } } catch { t = ''; }
    const k = LINK.test(t) && t.length < 400 && !b ? 'link' : kindOf(t); if (k) return send(k, t, b); setText(t); set({ b }); setBusy(false);
  };
  useEffect(() => { globalThis.ledgerSort = sort; sort(); return () => { delete globalThis.ledgerSort; if (u.current) URL.revokeObjectURL(u.current); }; }, []);
  if (busy) return html`<main><${Head} back="today" title="Reading it" /><div class="pad reading" role="status"><span class="spin"></span><b>Working out what this is</b></div></main>`;
  if (!o) return html`<main><${Head} back="today" title="Share to Ledger" /><div class="empty"><h2>Nothing waiting</h2><p>In another app, press Share on a picture or a link and choose Ledger. It takes body scans, receipts and recipes.</p></div></main>`;
  return html`<main><${Head} back="today" title="What is this?" sub="Ledger could not tell on its own" />${o.b && html`<div class="pics pad-x"><figure><img src=${u.current} alt="What you shared" /></figure></div>`}
    <${Shelf} rows=${[['scale', 'A body scan', 'Weight, fat and muscle', () => send('scan', text)], ['basket', 'A receipt', 'Adds it to your food budget', () => send('receipt', text)], ['chef', 'A recipe or food label', 'Works out what is in it', () => send('recipe', text, o.b)]]} /></main>`;
}
