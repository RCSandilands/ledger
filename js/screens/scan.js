import { html, useState, useEffect, useRef, Icon, openSheet, closeSheet, toast, pickFile } from '../ui/kit.js';
import { feel } from '../ui/feel.js';
import { barcode } from '../lib/food.js';
import { byBarcode, lookOnline } from '../lib/foods.js';
import { openFood, foodForm } from './food.js';
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
/** The phone's own barcode reader where it has one, otherwise the one that ships with Ledger. */
const readers = {};
const getReader = (qr = false) => readers[qr] ||= (async () => {
  try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes(qr ? 'qr_code' : 'ean_13')) { const d = new BarcodeDetector({ formats: qr ? ['qr_code'] : FORMATS }); return async c => (await d.detect(c)).map(r => r.rawValue); } } catch {}
  const Z = await import('../vendor/zxing.js'), url = new URL('../vendor/zxing_reader.wasm', import.meta.url).href;
  Z.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? url : pre + p } });
  return async c => (await Z.readBarcodes(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), { formats: qr ? ['QRCode'] : ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'], tryHarder: true })).map(r => r.text);
})().catch(e => { readers[qr] = null; throw e; });
export const readCode = async c => (await (await getReader(true))(c)).find(t => t.length > 20) || null;
const read = async c => { for (const t of await (await getReader())(c)) { const b = barcode(t); if (b) return b; } return null; };
export const openScanner = o => openSheet(() => html`<${Scanner} ...${o} />`, { full: true, label: 'Scan a barcode' });
/** Reads a code off another phone's screen. onText gets what it says. */
export const openCodeScanner = onText => openSheet(() => html`<${Scanner} onText=${onText} />`, { full: true, label: 'Scan their code' });
function Scanner({ date, meal, onText }) {
  const v = useRef(), [msg, setMsg] = useState('wait'), [torch, setTorch] = useState(null), track = useRef(), [typing, setTyping] = useState(false);
  const qr = !!onText, scan = qr ? readCode : read, found = async code => {
    feel.tap(); if (qr) return closeSheet(() => onText(code)); let f = null, bad = false; try { f = await byBarcode(code); } catch { bad = true; }
    closeSheet(() => f ? openFood(f, { date, meal }) : openSheet(() => html`<${Missing} code=${code} bad=${bad} date=${date} meal=${meal} />`, { label: 'Not found' }));
  };
  useEffect(() => {
    let off = false, stream, timer, last = null; const c = document.createElement('canvas');
    const look = async () => { const e = v.current; if (off || !e) return; if (e.videoWidth) { const w = e.videoWidth, h = e.videoHeight, cw = qr ? Math.min(w, h) : Math.min(w, h * 1.4), ch = qr ? cw : Math.min(h, cw * .62), k = Math.min(1, 1100 / cw); c.width = cw * k; c.height = ch * k; c.getContext('2d', { willReadFrequently: true }).drawImage(e, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height); try { const b = await scan(c); if (off) return; if (b && (qr || b === last)) { off = true; found(b); return; } last = b || last; } catch { if (!off) setMsg('reader'); return; } } timer = setTimeout(look, 130); };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setMsg('none');
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); } catch (e) { return setMsg(e.name === 'NotAllowedError' ? 'denied' : 'none'); }
      if (off) return stream.getTracks().forEach(t => t.stop()); track.current = stream.getVideoTracks()[0]; const e = v.current; e.srcObject = stream; e.muted = true; await e.play().catch(() => {}); if (off) return; setMsg('on'); if (track.current.getCapabilities?.().torch) setTorch(false); look();
    })(); getReader(qr).catch(() => {});
    return () => { off = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  const photo = async () => { const f = await pickFile('image/*'); if (!f) return; try { const b = await createImageBitmap(f), c = document.createElement('canvas'), k = Math.min(1, 1600 / Math.max(b.width, b.height)); c.width = b.width * k; c.height = b.height * k; c.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, c.width, c.height); const code = await scan(c); if (code) found(code); else toast(qr ? 'No code could be read in that picture. Try one that shows the whole square.' : 'No barcode could be read in that photo. Try closer, with the bars flat and sharp.'); } catch { toast('That photo could not be read. Type the number instead.'); } };
  const type = e => { e.preventDefault(); const b = barcode(e.target.c.value); if (b) found(b); else toast('That number is not a barcode. Check the digits under the bars.'); };
  const say = qr ? { wait: 'Starting the camera.', on: 'Hold their code inside the frame until it opens.', denied: 'Ledger is not allowed to use the camera. Turn it on for this site in your phone’s settings, or ask them to send the file instead.', none: 'No camera could be opened here. Ask them to send the file, or use a picture of the code.', reader: 'The code reader has not downloaded yet. Connect to the internet once, or ask them to send the file.' }[msg] : { wait: 'Starting the camera.', on: 'Hold the barcode inside the frame.', denied: 'Ledger is not allowed to use the camera. Turn it on for this site in your phone’s settings, or use a photo or the number below.', none: 'No camera could be opened here. Use a photo, or type the number under the bars.', reader: 'The barcode reader has not downloaded yet. Connect to the internet once, or type the number.' }[msg];
  return html`<div class="scan"><video ref=${v} playsinline muted aria-label="Camera view"></video><header class="head"><button class="iconbtn" aria-label="Close scanner" onClick=${() => closeSheet()}><${Icon} n="x" /></button><div class="head-t"><h1>${qr ? 'Scan their code' : 'Scan a barcode'}</h1></div>${torch !== null && html`<button class="iconbtn" aria-label="Torch" aria-pressed=${torch} onClick=${() => { track.current.applyConstraints({ advanced: [{ torch: !torch }] }).then(() => setTorch(!torch)).catch(() => {}); }}><${Icon} n="torch" /></button>`}</header>
    ${msg === 'on' || msg === 'wait' ? html`<div class=${'frame' + (qr ? ' sq' : '')} aria-hidden="true"></div>` : html`<div class="grow"></div>`}<div class="scan-f"><p role="status">${say}</p>${!qr && (typing || (msg !== 'on' && msg !== 'wait')) ? html`<form class="typed" onSubmit=${type}><input name="c" inputmode="numeric" autocomplete="off" maxlength="14" aria-label="Barcode number" placeholder="Barcode number" /><button class="btn sm primary">Find</button></form>` : ''}<div class="two-b"><button onClick=${photo}>Use a photo</button>${!qr && !typing && (msg === 'on' || msg === 'wait') && html`<button onClick=${() => setTyping(true)}>Type the number</button>`}</div></div></div>`;
}
function Missing({ code, bad, date, meal }) {
  const [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const online = async () => { if (/^2\d{12}$/.test(code)) return setNote('This barcode was printed in the shop, so the same number can mean something else elsewhere. Add it from the label instead.'); setBusy(true); setNote(''); try { const f = await lookOnline(code); if (f) return closeSheet(() => openFood(f, { date, meal })); setNote('It is not in the online list either. You can add it from the label.'); } catch { setNote(navigator.onLine ? 'Open Food Facts did not answer. Try again in a minute, or add it from the label.' : 'You are offline. Add it from the label, or try again later.'); } setBusy(false); };
  return html`<div class="pad"><h2>${bad ? 'The shop list is not ready' : 'Not in the built-in list'}</h2><p class="mut">Barcode ${code}. ${bad ? 'It has not finished downloading to this phone.' : 'It may be new, or sold by a small brand.'}</p>${note && html`<p class="err mt" role="status">${note}</p>`}
    <div class="stack">${!globalThis.claude && html`<button class="btn primary" disabled=${busy} onClick=${online}>${busy ? 'Looking' : 'Look it up online'}</button>`}<button class="btn" onClick=${() => closeSheet(() => foodForm({ code }, f => openFood(f, { date, meal })))}>Add it from the label</button><button class="btn ghost" onClick=${() => closeSheet(() => openScanner({ date, meal }))}>Scan again</button></div>${!globalThis.claude && html`<p class="note mt">Looking it up sends only this barcode to openfoodfacts.org, a public food database. Nothing about you or your diary is sent.</p>`}</div>`;
}
