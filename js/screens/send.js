// Sends Ledger to a Galaxy Watch from the phone itself: get the watch ready, type its code, and wait.
import { html, Icon, useState, useEffect, useRef, Sec, toast } from '../ui/kit.js';
import { native } from '../lib/native.js';
import { sendWord, sendTried, splitAt, fitState, FIT_WORDS, FIT_ALLOW } from '../lib/sendwatch.js';
const READY = [
  'Put the watch on its charger, so it stays awake and on wifi.',
  'On the watch, open Settings, then Connection. Turn Bluetooth off, then check Wi-Fi is on the same network as this phone.',
  'Go to Settings, About watch, Software information. Tap Software version quickly until it says developer mode is on. Skip this if you have done it before.',
  'Go back to Settings and open Developer options, right at the bottom. Turn on ADB debugging, then Wireless debugging, and allow what it asks.'];
export const canSend = () => { try { return !!native?.send && native.send.state().has; } catch { return false; } };
export function SendWatch({ done }) {
  const known = useState(() => native.send.state().knows)[0];
  const [step, setStep] = useState(known ? 'send' : 'ready'), [seen, setSeen] = useState({ pair: [], join: [], sent: 0 }), [code, setCode] = useState(''), [at, setAt] = useState(''), [typed, setTyped] = useState(false);
  const [host, setHost] = useState(known), [busy, setBusy] = useState(''), [oops, setOops] = useState(null), [tale, setTale] = useState(''), [mine, setMine] = useState(), [name, setName] = useState(''), [slow, setSlow] = useState(false), live = useRef(true), tried = useRef('');
  const looking = step === 'pair' || step === 'send';
  useEffect(() => () => { live.current = false; native.send.look(false); }, []);
  useEffect(() => { if (!looking) return; native.send.look(true); const id = setInterval(() => { try { setSeen(native.send.seen()); } catch { /* it is asked again in a second */ } }, 1000); return () => clearInterval(id); }, [looking]);
  useEffect(() => { setSlow(false); if (!looking || busy) return; const id = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(id); }, [step, busy]);
  useEffect(() => { if (!busy || !navigator.wakeLock) return; let lock, off = false; navigator.wakeLock.request('screen').then(l => { if (off) l.release(); else lock = l; }).catch(() => {}); return () => { off = true; lock?.release(); }; }, [busy]);
  const move = s => { setStep(s); setOops(null); setTyped(false); setAt(''); };
  const p = seen.pair.at(-1), j = seen.join.find(x => x.host === host) || (known && !host ? seen.join.at(-1) : null), hand = typed || (slow && !(step === 'pair' ? p : j));
  const pair = async () => {
    const to = hand && at ? splitAt(at) : p; if (!/^\d{6}$/.test(code)) return setOops('six'); if (!to) return setOops(hand ? 'where' : 'wait');
    if (hand) setTyped(true); setBusy('pair'); setOops(null); const r = await native.send.pair(to.host, to.port, code).catch(() => ({ why: 'fail' })); if (!live.current) return; setBusy(''); if (r.ok || r.why === 'code') setCode('');
    if (!r.ok) { setMine(r.mine); setTale(sendTried({ ...r, port: to.port })); return setOops(r.why); } setHost(to.host); tried.current = ''; move('send');
  };
  const send = async to => {
    if (!to) return setOops('where'); if (hand) setTyped(true); setBusy('send'); setOops(null); const r = await native.send.go(to.host, to.port).catch(() => ({ why: 'fail' })); if (!live.current) return; setBusy('');
    if (!r.ok) { if (r.why === 'pair') { move('pair'); } setMine(r.mine); setTale(sendTried({ ...r, port: to.port })); return setOops(r.why); } setName(r.name || ''); setHost(to.host); setStep('done'); native.send.look(false); done?.();
  };
  // Once they are paired nothing more is needed from anyone, so it goes by itself. Only once for each address, so a fault is not repeated for ever.
  useEffect(() => { if (step !== 'send' || busy || !j || known === host || tried.current === `${j.host}:${j.port}`) return; tried.current = `${j.host}:${j.port}`; send(j); }, [step, busy, j?.host, j?.port]);
  const pc = Math.round(100 * (seen.sent || 0)), n = { ready: 1, pair: 2, send: 3, done: 4 }[step];
  const bad = oops && html`<p class="err" role="alert">${sendWord(oops, step, mine)}</p>${tale && !['six', 'wait', 'where'].includes(oops) && html`<p class="mut tried">${tale}</p>`}`, find = (ok, yes, no) => html`<p class=${'finds' + (ok ? ' on' : '')} role="status"><${Icon} n=${ok ? 'check' : 'watch'} s="20" /><span>${ok ? yes : no}</span></p>`;
  const Hand = ({ label, eg }) => html`<label class="field"><span>${label}</span><input value=${at} onInput=${e => setAt(e.target.value)} placeholder=${eg} autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text" /></label>`;
  return html`<${Sec} title=${step === 'done' ? 'Ledger is on your watch' : 'Send Ledger to your watch'}><div class="pad-x sendw">
    ${step !== 'done' && !(known && step === 'send') && html`<p class="mut">${`Step ${n} of 3`}</p>`}
    ${step === 'ready' ? html`<h3>Get the watch ready</h3><ol class="method flushm">${READY.map(s => html`<li>${s}</li>`)}</ol><p class="mut">You need a Galaxy Watch 4 or later. This is done once. Later updates come over Bluetooth.</p><div class="stack"><button class="btn primary" onClick=${() => move('pair')}>Wireless debugging is on</button></div>`
    : step === 'pair' ? html`<h3>Pair them</h3><p>On the watch, open Wireless debugging and tap Pair new device. Leave that screen open and type its six numbers here.</p>
      ${find(p, 'Found your watch', 'Listening for your watch')}
      <form onSubmit=${e => { e.preventDefault(); if (!busy) pair(); }}><label class="field"><span>Code on the watch</span><input class="codein" value=${code} onInput=${e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputmode="numeric" autocomplete="off" /></label>
      ${hand && Hand({ label: 'Address and port, from the same screen as the code', eg: '192.168.1.20:40123' })}${bad}
      <div class="stack"><button class="btn primary" disabled=${!!busy}>${busy ? 'Trying to reach the watch' : 'Pair'}</button>${!hand && !p && html`<button type="button" class="btn ghost" onClick=${() => setTyped(true)}>Type the address myself</button>`}<button type="button" class="btn ghost" disabled=${!!busy} onClick=${() => move('ready')}>Back to step 1</button></div></form>`
    : step === 'send' ? html`<h3>${busy ? 'Sending' : known ? 'Update the watch' : 'Send it'}</h3>
      ${busy ? html`<p>${pc < 100 ? 'Keep Ledger open and the watch near by.' : 'All sent. The watch is checking the app now, which can take a few minutes. Keep it awake.'}</p><div class="sendbar" role="progressbar" aria-label="Sent to the watch" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pc}><i style=${`width:${pc}%`}></i></div><p class="mut">${pc}%</p>`
      : html`<p>${known ? 'Put the watch on its charger, turn its Bluetooth off, and turn on Wireless debugging in Developer options.' : 'On the watch, go back one screen, to the main Wireless debugging page, and leave it open.'}</p>${find(j, 'Your watch is ready', 'Looking for your watch')}
        ${hand && Hand({ label: 'Address and port at the top of that page. It is a different number from the pairing one.', eg: `${host || '192.168.1.20'}:41235` })}${bad}
        <div class="stack">${(j || hand) && html`<button class="btn primary" onClick=${() => send(hand && at ? splitAt(at, host) : j)}>Send Ledger</button>`}${!hand && !j && html`<button class="btn ghost" onClick=${() => setTyped(true)}>Type the address myself</button>`}<button class="btn ghost" onClick=${() => move('pair')}>Pair again</button></div>`}`
    : html`<p>${`It has been sent to ${name ? `your ${name}` : 'your watch'} and should be open there now. If not, look for Ledger in the watch’s list of apps.`}</p><ol class="method flushm"><li>Allow what Ledger asks for on the watch.</li><li>In the watch’s Settings, turn Bluetooth back on, so the two can talk.</li><li>Turn off Wireless debugging in Developer options, as it uses battery.</li></ol>`}
  </div></${Sec}>`;
}
/** Sends a newer watch app over Bluetooth, and says how it is going. */
export function FitWatch({ w, look }) {
  const [on, setOn] = useState(''), [oops, setOops] = useState(false), f = fitState(w), busy = f && on === f, show = busy ? 'going' : f;
  useEffect(() => { if (!on && f !== 'got') return; const id = setInterval(look, 4000); return () => clearInterval(id); }, [on, f]); useEffect(() => { if (f !== 'allow') return; const id = setInterval(look, 5000); return () => clearInterval(id); }, [f]);
  if (!f) return null; const go = async () => { setOops(false); setOn(f); try { await native.watchUpdate(); } catch { setOn(''); setOops(true); } };
  return html`<div class="pad-x sendw"><p role="status">${FIT_WORDS[show]}</p>${show === 'allow' && html`<ol class="method flushm">${FIT_ALLOW.map(s => html`<li>${s}</li>`)}</ol>`}${oops && html`<p class="err" role="alert">It could not be sent. Check the watch is connected in Galaxy Wearable, then try again.</p>`}${['old', 'room', 'no', 'fail'].includes(show) && html`<div class="stack"><button class="btn primary" onClick=${go}>${show === 'old' ? 'Update the watch' : 'Try again'}</button></div>`}</div>`;
}
