// New versions of the web app. The browser fetches one in the background; it takes over once every Ledger page has closed, or as soon as Update is pressed.
let reg = null, next = null, tell = () => {}, last = 0;
export const canUpdate = () => !!next, canCheck = () => !!reg;
export const useUpdate = () => next?.postMessage('activate');
const ready = w => { if (!w || next === w || !navigator.serviceWorker.controller) return; next = w; tell(); dispatchEvent(new Event('ledger-new')); };
/** One may be found before this runs, or be left waiting from last time, so look at those as well as listening for the next. */
const watch = w => { if (!w) return; if (w.state === 'installed') return ready(w); w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); };
export async function follow(run) {
  const had = !!navigator.serviceWorker.controller; tell = run; last = Date.now();
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
  reg = await navigator.serviceWorker.register('./sw.js'); reg.addEventListener('updatefound', () => watch(reg.installing)); watch(reg.waiting); watch(reg.installing);
  // A phone can keep the app open for days, so look again when it is brought back.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 9e5) check().catch(() => {}); });
}
/** True once a new version is ready, false when this is the latest. Throws with no signal. */
export async function check() {
  last = Date.now(); await reg.update(); const w = reg.installing;
  if (w) await new Promise((yes, no) => { const f = () => { if (w.state === 'redundant') no(Error('The download stopped.')); else if (w.state !== 'installing') yes(); }; w.addEventListener('statechange', f); f(); });
  watch(reg.waiting); return !!next;
}
