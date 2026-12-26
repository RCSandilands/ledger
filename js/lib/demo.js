// The guided tour runs the real app on a made-up log. It is switched on by a mark that lasts only as long as this tab, read once as the app opens.
// While it is on, nothing is written to the phone, and nothing on the phone is changed.
const KEY = 'ledger-tour', store = () => { try { return globalThis.sessionStorage; } catch { return null; } };
const was = (() => { try { return store()?.getItem(KEY) ?? null; } catch { return null; } })();
export const demo = was !== null;
export const stepWas = Math.max(0, parseInt(was) || 0);
export const keepStep = n => { try { store()?.setItem(KEY, String(n)); } catch { /* It starts from the beginning next time. */ } };
const reopen = () => { location.hash = '#/today'; location.reload(); };
/** Starts it. False when this browser will not remember that it is on. */
export function startTour(n = 0) { keepStep(n); try { if (store()?.getItem(KEY) !== String(n)) return false; } catch { return false; } reopen(); return true; }
export function endTour() { try { store()?.removeItem(KEY); } catch { /* Closing the tab ends it as well. */ } reopen(); }
