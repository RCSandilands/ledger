import { demo } from './demo.js';
// The Android app wraps these same pages and adds what a browser may not do: Health Connect, reading text in photos, saving files.
const N = globalThis.LedgerNative, wait = new Map(); let n = 0;
if (N) globalThis.ledgerReply = (id, ok, data) => { const w = wait.get(id); wait.delete(id); if (w) ok ? w[0](data) : w[1](new Error(data || 'It did not work. Try again.')); };
const call = (name, ...a) => new Promise((ok, no) => { const id = `c${++n}`; wait.set(id, [ok, no]); try { N[name](id, ...a); } catch (e) { wait.delete(id); no(e); } });
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = () => no(new Error('That picture could not be opened.')); r.readAsDataURL(blob); });
// On the tour the phone's side is left alone, so no reminder, copy or health record can come from made-up data.
export const native = N && !demo ? {
  /** ready, ask, update or none */
  health: () => N.health(),
  ask: () => call('askHealth').then(v => v === 'true'),
  read: from => call('readHealth', String(from)).then(JSON.parse),
  /** Part of a long history. Older copies of the app can only read up to now. */
  span: N.readHealthSpan ? (a, b) => call('readHealthSpan', String(a), String(b)).then(JSON.parse) : null,
  // Older copies of the app do not have these.
  askGive: N.askGive ? kind => call('askGive', kind).then(v => v === 'true') : null,
  give: o => call('give', JSON.stringify(o)).then(JSON.parse), takeBack: () => call('takeBack'),
  pulse: N.pulse ? l => call('pulse', JSON.stringify(l)).then(JSON.parse) : null,
  /** A day by the half hour, for the dial: {st: [48 step counts], hr: [48 average heart rates]}. */
  hours: N.hours ? date => call('hours', date).then(JSON.parse) : null, beats: N.beats ? days => call('beats', days).then(JSON.parse) : null,
  check: N.checkHealth ? () => call('checkHealth').then(JSON.parse) : null,
  open: N.open ? what => N.open(what) : null,
  text: async blob => call('readText', await b64(blob)),
  /** Lines of text with their place in the picture: [{ t, x, y, w, h }]. */
  lines: N.lines ? async blob => JSON.parse(await call('lines', await b64(blob))) : null,
  /** The words of a web page, for reading a recipe someone chose: { url, html }. */
  page: N.page ? url => call('page', url).then(JSON.parse) : null,
  /** What another app shared to Ledger, as text, once. */
  shared: N.shared ? () => N.shared() : null,
  save: async (name, type, content) => (await call('saveFile', name, type || 'application/octet-stream', await b64(new Blob([content])))) === 'true',
  share: N.shareFile ? async (name, type, content) => { N.shareFile(name, type, await b64(new Blob([content]))); return true; } : null,
  /** Copies made automatically: in the phone's own backup, and in a folder. Each call answers with where things stand. */
  keep: N.keepState ? { state: () => call('keepState').then(JSON.parse), phone: on => call('keepPhone', on).then(JSON.parse), folder: on => call('keepFolder', on).then(JSON.parse), put: async (base, day, text) => JSON.parse(await call('keepPut', base, day, await b64(new Blob([text])))), found: () => call('keepFound') } : null,
  /** Older copies of the app cannot choose a folder. Says whether the one just chosen held nothing to read. */
  bare: N.bareFolder ? () => N.bareFolder() : null,
  /** The text of a file someone opened with Ledger. Given once, then empty. */
  opened: N.opened ? () => N.opened() : null,
  /** A file of any kind opened with Ledger, or null. Given once. */
  file: N.openedFile ? () => { const t = N.openedFile(); if (!t) return null; const o = JSON.parse(t); return new File([Uint8Array.from(atob(o.b64), c => c.charCodeAt(0))], o.name); } : null,
  /** Where a workout went, from whatever recorded it: {points}, {ask: true} if Android wants to check first, or {none: true}. */
  route: N.route ? (s, e, ask) => call('route', s, e, !!ask).then(JSON.parse) : null,
  /** Recording a run or ride. start gives ok, no (not allowed), rough (only roughly allowed) or off (location is switched off). */
  track: N.trackStart ? { start: o => call('trackStart', JSON.stringify(o)), pause: on => N.trackPause(on), stop: () => N.trackStop(), warm: on => N.trackWarm(on), read: from => N.trackRead(from) } : null,
  strap: N.strap ? on => N.strap(on) : null, onBeat: f => { globalThis.ledgerBeat = f; },
  askCal: N.askCal ? () => call('askCal').then(v => v === 'true') : null,
  /** Puts the list in the phone's calendar in place of what was there. null takes Ledger's calendar away. */
  cal: N.calendar ? l => call('calendar', l ? JSON.stringify(l) : '') : null,
  askNotify: () => call('askNotify').then(v => v === 'true'),
  remind: N.remind ? l => N.remind(l) : null, glance: l => N.glance?.(l),
  /** Samsung Health's own readings: none, away (it is not on this phone) or ready. ask and read answer {ok, why}. */
  sam: N.samState && N.samState() !== 'none' ? { state: () => N.samState(), ask: () => call('samAsk').then(JSON.parse), read: from => call('samRead', String(from)).then(JSON.parse), span: N.samSpan ? (a, b) => call('samSpan', String(a), String(b)).then(JSON.parse) : null } : null,
  /** Garmin Connect with the person's own key. link, get and file answer {ok, body, why}. */
  garmin: N.garminState ? { on: () => N.garminState(), link: k => call('garminLink', k).then(JSON.parse), get: p => call('garminGet', p).then(JSON.parse), file: id => call('garminFile', String(id)).then(JSON.parse), forget: () => N.garminForget() } : null,
  /** Widgets and the watch. */
  pending: N.pending ? () => N.pending() : null, pin: N.pinWidget ? k => !!N.pinWidget(k) : null, watch: N.watch ? () => call('watch').then(JSON.parse) : null, watchUpdate: N.watchUpdate ? () => call('watchUpdate').then(JSON.parse) : null,
  /** Putting the watch app on the watch: listening for it, pairing with its code, and sending. pair and go answer {ok, why}. */
  send: N.sendState ? { state: () => JSON.parse(N.sendState()), look: on => N.sendLook(on), seen: () => JSON.parse(N.sendSeen()), pair: (host, port, code) => call('sendPair', host, port, code).then(JSON.parse), go: (host, port) => call('sendGo', host, port).then(JSON.parse) } : null,
  /** What the watch recorded and sent over, until each is taken. */
  runs: N.watchRuns ? () => call('watchRuns').then(JSON.parse) : null, ran: id => N.ranTaken?.(id),
  /** The open workout, for the lock screen: what is next and when the rest ends. null takes it away. */
  work: N.work ? o => N.work(o ? JSON.stringify(o) : '') : null, noteSettings: N.noteSettings ? () => N.noteSettings() : null, canNote: N.canNote ? () => N.canNote() : null,
} : null;
// A web view has no screen lock or speech of its own, so the app stands in for both.
if (N) {
  if (!navigator.wakeLock) { let held = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { N.awake(++held > 0); let off = false; return { release: async () => { if (!off) { off = true; N.awake(--held > 0); } } }; } } }); }
  if (!globalThis.speechSynthesis) { globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; Object.defineProperty(globalThis, 'speechSynthesis', { value: { speak: u => N.say(u.text), cancel: () => N.say('') } }); }
}
