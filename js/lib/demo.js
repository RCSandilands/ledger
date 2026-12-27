// The guided tour runs the real app on a made-up log. It is switched on by a mark that lasts only as long as this tab, read once as the app opens.
// While it is on, nothing is written to the phone, and nothing on the phone is changed.
const KEY = 'ledger-tour', store = () => { try { return globalThis.sessionStorage; } catch { return null; } };
const was = (() => { try { return store()?.getItem(KEY) ?? null; } catch { return null; } })();
export const demo = was !== null;
/** The long tour is marked with a letter in front of the step. */
export const whole = !!was?.startsWith('all'), stepWas = Math.max(0, parseInt(String(was).replace(/^\D+/, '')) || 0);
const mark = (n, all) => (all ? 'all' : '') + n;
export const keepStep = (n, all = whole) => { try { store()?.setItem(KEY, mark(n, all)); } catch { /* It starts from the beginning next time. */ } };
const reopen = () => { location.hash = '#/today'; location.reload(); };
/** Starts it. False when this browser will not remember that it is on. */
export function startTour(n = 0, all = false) { keepStep(n, all); try { if (store()?.getItem(KEY) !== mark(n, all)) return false; } catch { return false; } reopen(); return true; }
export function endTour() { try { store()?.removeItem(KEY); } catch { /* Closing the tab ends it as well. */ } reopen(); }
