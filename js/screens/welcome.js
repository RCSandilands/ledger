import { html, useState, useStore, Mark, toast } from '../ui/kit.js';
import { saveProfile } from '../lib/store.js';
import { beginTour, STOPS } from './tour.js';
import { thousands } from '../lib/stats.js';
import { AccentPick, FigurePick, restoreFrom } from './settings.js';
import { Found } from './copies.js';
import { choose } from './bring.js';
// On an iPhone, the icon on the Home Screen keeps its own data, apart from Safari's. Setting up in Safari first would mean starting again.
const TAB = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && !globalThis.claude;
const AddFirst = ({ skip }) => html`<div><h1>Put Ledger on your Home Screen</h1><p class="mut">Do this before you set it up. The icon opens Ledger full screen and keeps its own data, separate from Safari.</p><ol class="method flushm"><li>Open this page in Safari, if you are not there already.</li><li>Tap the Share button, the square with an arrow pointing up. If you cannot see it, tap the three dots first.</li><li>Scroll down and tap Add to Home Screen, then Add.</li><li>Open Ledger from its new icon and carry on there.</li></ol><button class="btn ghost" onClick=${skip}>Use it in the browser instead</button></div>`;
export function Welcome() {
  useStore(); const [d, set] = useState({ name: '', accent: 'yellow', figure: 'male' }), [step, setStep] = useState(TAB ? -1 : 0), [busy, setBusy] = useState(false); document.documentElement.dataset.accent = d.accent;
  const done = () => setStep(2), keep = () => { saveProfile({ ...d, name: d.name.trim() }); location.hash = '#/today'; };
  return html`<main class="welcome"><div class="brand"><${Mark} s="64" /><b>Ledger</b></div>
    ${step < 0 ? html`<${AddFirst} skip=${() => setStep(0)} />` : step === 0 ? html`<form onSubmit=${e => { e.preventDefault(); if (d.name.trim()) setStep(1); }}><h1>Train, eat and rest well, on the record.</h1><${Found} /><label class="field"><span>Your name</span><input value=${d.name} onInput=${e => set({ ...d, name: e.target.value })} maxlength="30" autocomplete="given-name" required /></label>
      <div class="field"><span>Pick your plate</span><${AccentPick} value=${d.accent} onChange=${accent => set({ ...d, accent })} /></div><div class="field"><span>Figure for diagrams</span><${FigurePick} value=${d.figure} onChange=${figure => set({ ...d, figure })} /></div><button class="btn primary xl" disabled=${!d.name.trim()}>Continue</button><button type="button" class="btn ghost" onClick=${() => restoreFrom(false)}>Restore a Ledger backup</button></form>`
    : step === 2 ? html`<div><h1>You are set up${d.name.trim() ? `, ${d.name.trim()}` : ''}</h1><p class="mut">Want to be shown round first? The tour is ${STOPS.length} short stops through the real screens, on a made-up log. Leave whenever you like and your own is waiting.</p><div class="stack"><button class="btn primary xl" onClick=${() => { keep(); beginTour(); }}>Show me round</button><button class="btn" onClick=${keep}>Go straight in</button></div></div>`
    : html`<div><h1>Bring your history?</h1><p class="mut">Ledger reads the files that FitNotes, Strong and Hevy export from their settings. Everything stays on this phone, and you can do this later under Connections.</p><div class="stack"><button class="btn primary xl" disabled=${busy} onClick=${async () => { setBusy(true); await choose({ then: done }); setBusy(false); }}>${busy ? 'Importing' : 'Choose my file'}</button><button class="btn" onClick=${done}>Start fresh</button><button class="btn ghost" onClick=${() => setStep(0)}>Back</button></div></div>`}</main>`;
}
