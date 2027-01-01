import { h, html, render, useState, useEffect, useLayoutEffect, useRef, useMemo, useErrorBoundary } from '../vendor/preact.js';
import { S, subscribe } from '../lib/store.js';
export { h, html, render, useState, useEffect, useLayoutEffect, useRef, useMemo };

export function useStore() { const [, f] = useState(0); useEffect(() => subscribe(() => f(n => n + 1)), []); return S; }

/* ---------- icons ---------- */
const I = {
  run: 'M14.800 5.500a1.700 1.700 0 103.400 0 1.700 1.700 0 00-3.400 0M7 10.500l3.500-2.500 4 1.500-2.500 5 3.500 2.500-1 4.500M11 14.500L9 18H4.500M14.500 9.500l1.800 2.800h3.200',
  bike: 'M2.500 16.500a3.500 3.500 0 107 0 3.500 3.500 0 00-7 0M14.500 16.500a3.500 3.500 0 107 0 3.500 3.500 0 00-7 0M6 16.500l3-7h6l3 7M9 9.500l3.500 7H6M12.500 16.500l3-9.500H18M7.500 7h3.500M9.200 9.500L8.800 7',
  steps: 'M7.500 3.500C5.800 3.500 5 5.300 5 7.500c0 1.900.7 2.900.9 4.300h3.400c.2-1.400.9-2.400.9-4.300 0-2.200-1-4-2.700-4zM6 14.500h3.300c0 1.900-.6 3-1.700 3S6 16.400 6 14.500zM16.500 6.500c-1.700 0-2.700 1.800-2.700 4 0 1.900.7 2.900.9 4.300h3.400c.2-1.400.9-2.400.9-4.300 0-2.200-.8-4-2.500-4zM14.700 17.500H18c0 1.900-.5 3-1.600 3s-1.700-1.100-1.700-3z',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', wind: 'M3 9h11a2.500 2.500 0 10-2.500-2.500M3 13h15a2.500 2.500 0 11-2.500 2.500M3 17h7a2 2 0 11-2 2',
  voice: 'M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11', mute: 'M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4',
  expand: 'M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5', flag: 'M6 21V4M6 5c4-3 8 3 12 0v9c-4 3-8-3-12 0', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', steam: 'M7 4c-2 3 2 5 0 8s2 5 0 8M12 4c-2 3 2 5 0 8s2 5 0 8M17 4c-2 3 2 5 0 8s2 5 0 8', snow: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500', flame: 'M12 3c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3 2-4 .5 1.500 1 2 2 2 0-3-1-5 1-9z', chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  today: 'M4 20V9M10 20V4M16 20v-7M2 20h20', history: 'M5 4h14v17H5zM5 9h14M9 4v17', progress: 'M3 17l6-6 4 4 8-9M15 6h6v6', dumbbell: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',
  more: 'M5 12h.01M12 12h.01M19 12h.01', timer: 'M12 6a8 8 0 100 16 8 8 0 000-16zM12 10v4l2 2M9 2h6', trophy: 'M7 4h10v6a5 5 0 01-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v5M8 20h8',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14', edit: 'M4 20l1-5L16 4l4 4L9 19z', share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8', repeat: 'M4 11V9a3 3 0 013-3h12M16 3l3 3-3 3M20 13v2a3 3 0 01-3 3H5M8 21l-3-3 3-3',
  camera: 'M4 7h3.500l1.500-2.500h6L16.500 7H20a1 1 0 011 1v11a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1zM12 9a4 4 0 100 8 4 4 0 000-8z', watch: 'M12 6a6 6 0 100 12 6 6 0 000-12zM9 6.800L9.500 3h5l.5 3.800M9 17.200l.5 3.800h5l.5-3.800M12 9.500V12l1.800 1.200', play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', food: 'M7 3v7a3 3 0 006 0V3M10 13v8M10 3v5M18 21v-7h-2V7c0-2.500 1-4 2-4z', heart: 'M12 20S4 15 4 9a4 4 0 018-1.500A4 4 0 0120 9c0 6-8 11-8 11z', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M12 8v8M16 8v8', drop: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z', moon: 'M20 14A8 8 0 1110 4a6.500 6.500 0 0010 10z', shoe: 'M3 7v9h18c0-3-3-3.500-5-4.500S12 7 12 7c-2 2-6 2-9 0zM3 19h18', smile: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8.500 14a4 4 0 007 0M9 9.500h.01M15 9.500h.01', basket: 'M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6', tape: 'M3 8h18v8H3zM7 8v4M11 8v3M15 8v4M19 8v3', book: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14', star: 'M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z', torch: 'M8 3h8v4l-2 3v11h-4V10L8 7zM8 7h8', chef: 'M7 21h10v-6a4 4 0 10-1-8 4.500 4.500 0 00-8 0 4 4 0 10-1 8zM7 17h10',
  user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 4-6 8-6s8 2 8 6', bell: 'M6 17v-6a6 6 0 0112 0v6l2 2H4zM10 21.500h4', text: 'M4 7V5h16v2M12 5v14M9 19h6', lock: 'M6 11h12v10H6zM8.500 11V8a3.500 3.500 0 017 0v3', half: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3v18M12 8l6 0M12 12h9M12 16l6 0', info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.500h.01', save: 'M12 3v11M8 10l4 4 4-4M5 15v5h14v-5',
  up: 'M12 19V5M6 11l6-6 6 6', note: 'M5 4h14v12l-4 4H5zM15 20v-4h4M8 9h8M8 13h5', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', scale: 'M4 4h16v16H4zM8 9a6 6 0 018 0l-2.5 3h-3z', swap: 'M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4', cal: 'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5',
};
export const Icon = ({ n, s = 22 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${n === 'more' ? 3 : 1.9} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${I[n]} /></svg>`;
export const Mark = ({ s = 28 }) => html`<svg width=${s} height=${s} viewBox="0 0 64 64" aria-hidden="true"><path fill="var(--hot)" d="M8 6h13v42h35v10H8z"/><path fill="var(--hot)" d="M26 21h10v22H26zM41 31h8v12h-8z"/></svg>`;

/* ---------- navigation: hash routes, plus sheets that the phone's back button closes ---------- */
export const route = () => location.hash.replace(/^#\/?/, '') || 'today';
let sheets = [], closing = 0, after = [], redraw = () => {}, toasts = [], redrawToasts = () => {};
export function openSheet(el, opts = {}) { sheets = [...sheets, { el, opts, key: Math.random() }]; history.pushState({ sheet: sheets.length }, ''); redraw(); }
/** Close the top sheet (or n of them), then run `then` once the browser's history has settled. */
export function closeSheet(then, n = 1) {
  n = Math.min(n, sheets.length); if (!n) { then?.(); return; }
  if (closing) { if (then) after.push(then); return; }
  closing = n; if (then) after.push(then); history.go(-n);
}
export const closeAll = then => closeSheet(then, sheets.length);
export const go = path => closeAll(() => { location.hash = '#/' + path; });
export const goBack = (fallback = 'today') => { if (history.state?.app || history.length > 1) history.back(); else location.hash = '#/' + fallback; };
window.addEventListener('popstate', () => {
  if (!sheets.length) return;
  sheets = sheets.slice(0, sheets.length - (closing || 1)); closing = 0; redraw();
  const run = after; after = []; run.forEach(f => f());
});
// Going back returns to the place on the page you left. Each history entry gets a number, and each number its scroll position.
const spots = new Map(); let here = 0, count = Date.now(), aim = 0, turn = 0;
const mark = () => { here = history.state?.k; if (!here) history.replaceState({ ...history.state, k: here = ++count }, ''); };
try { history.scrollRestoration = 'manual'; } catch {}
addEventListener('scroll', () => { if (!sheets.length) spots.set(here, scrollY); }, { passive: true });
addEventListener('touchstart', () => { turn++; }, { passive: true });
function settle() { const id = ++turn, y = aim; let n = 0; const f = () => { if (id !== turn) return; window.scrollTo(0, y); if (Math.abs(scrollY - y) > 2 && ++n < 12) setTimeout(f, 50); }; f(); }
// A picture tapped on a card grows into the page it opens, where the browser can do that.
let lifted = null; const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
addEventListener('click', e => { const b = e.target.closest?.('button, a'), c = b?.querySelector('.cover') || b?.parentElement?.closest('.scw, .pcov, .card')?.querySelector('.cover'); lifted = c && b.closest('main') ? { c, at: Date.now() } : null; }, true);
function change(draw) {
  const l = lifted; lifted = null; if (!l || !document.startViewTransition || document.hidden || still() || Date.now() - l.at > 900 || !l.c.isConnected || !/^(plan|programme|class|event)\//.test(route())) return draw();
  const root = document.documentElement; l.c.style.viewTransitionName = 'cover'; root.classList.add('growing');
  const t = document.startViewTransition(() => new Promise(ok => { draw(); setTimeout(() => { l.c.style.viewTransitionName = ''; const c = document.querySelector('.shero .cover, .pcov-t .cover'); if (c) c.style.viewTransitionName = 'cover'; ok(); }, 30); }));
  t.finished.catch(() => {}).finally(() => { root.classList.remove('growing'); document.querySelectorAll('.cover').forEach(c => { if (c.style.viewTransitionName) c.style.viewTransitionName = ''; }); }); t.ready.catch(() => {});
}
export function useRoute() {
  const [r, set] = useState(() => { mark(); return { r: route() }; });
  useEffect(() => { const f = () => { mark(); aim = spots.get(here) || 0; change(() => set({ r: route() })); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useLayoutEffect(settle, [r]);
  return r.r;
}
/** Lets a sheet be pulled down and away. It follows the finger, and goes back if let go early. */
function pull(d, shut) {
  let y0 = 0, x0 = 0, dy = 0, on = 0, t0 = 0; const grab = e => e.target.closest?.('.grab'), busy = e => e.target.closest?.('input[type=range], textarea, .demo, canvas, .chips, .cols, svg[tabindex], .slide');
  const start = e => { on = 0; if (e.touches.length > 1 || busy(e) && !grab(e)) return; if (d.scrollTop > 0 && !grab(e)) return; let p = e.target; while (p && p !== d) { if (p.scrollTop > 0) return; p = p.parentElement; } on = 1; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = e.timeStamp; };
  const move = e => { if (!on) return; const y = e.touches[0].clientY - y0, x = e.touches[0].clientX - x0; if (on === 1) { if (Math.abs(y) < 7 && Math.abs(x) < 7) return; if (y < 0 || Math.abs(x) > y) { on = 0; return; } on = 2; d.style.transition = 'none'; d.style.animation = 'none'; } if (e.cancelable) e.preventDefault(); dy = Math.max(0, y); d.style.transform = `translateY(${dy}px)`; d.style.setProperty('--gone', Math.min(1, dy / d.offsetHeight)); };
  const end = e => { if (on !== 2) { on = 0; return; } on = 0; const fast = dy / Math.max(1, e.timeStamp - t0), go = e.type !== 'touchcancel' && (dy > Math.min(180, d.offsetHeight * .35) || fast > .55 && dy > 30); d.style.transition = still() ? 'none' : 'transform .2s ease-out'; d.style.transform = go ? 'translateY(105%)' : ''; if (go) { d.style.setProperty('--gone', 1); setTimeout(shut, still() ? 0 : 160); setTimeout(() => { if (d.isConnected && d.open) { d.style.transform = ''; d.style.removeProperty('--gone'); } }, 900); } else d.style.removeProperty('--gone'); };
  d.addEventListener('touchstart', start, { passive: true }); d.addEventListener('touchmove', move, { passive: false }); d.addEventListener('touchend', end); d.addEventListener('touchcancel', end);
}
function Sheet({ s, top }) {
  const ref = useRef(); useEffect(() => { if (!s.opts.full) pull(ref.current, () => closeSheet()); }, []);
  useEffect(() => { const d = ref.current; if (!d.open) { d.setAttribute('autofocus', ''); d.showModal(); d.focus(); d.scrollTop = 0; } }, []);
  return html`<dialog ref=${ref} tabindex="-1" class=${'sheet ' + (s.opts.full ? 'full ' : '') + (s.opts.cls || '')} aria-label=${s.opts.label || 'Panel'}
    onCancel=${e => { e.preventDefault(); if (top) closeSheet(); }} onClick=${e => { if (e.target === ref.current) closeSheet(); }}>
    <div class="sheet-in">${!s.opts.full && html`<div class="grab"></div>`}${s.el()}</div></dialog>`;
}
export function SheetHost() {
  const [, f] = useState(0); redraw = () => f(n => n + 1); useStore();
  useEffect(() => { document.documentElement.classList.toggle('locked', sheets.length > 0); });
  return sheets.map((s, i) => html`<${Sheet} key=${s.key} s=${s} top=${i === sheets.length - 1} />`);
}
export function toast(text, { action, run, big, up, ms = action ? 7000 : 2800 } = {}) {
  const t = { text, action, run, big, up, key: Math.random() }; toasts = [...toasts.filter(x => x.text !== text && x.big).slice(-1), t]; redrawToasts();
  setTimeout(() => { toasts = toasts.filter(x => x !== t); redrawToasts(); }, ms);
}
export function ToastHost() {
  const [, f] = useState(0); redrawToasts = () => f(n => n + 1); const ref = useRef();
  // A popover sits above open sheets, which a normal element cannot.
  useLayoutEffect(() => { const e = ref.current; if (!e.showPopover) return; try { if (e.matches(':popover-open')) e.hidePopover(); if (toasts.length) e.showPopover(); } catch {} });
  return html`<div ref=${ref} class=${'toasts' + (toasts.at(-1)?.up ? ' up' : '')} popover="manual" role="status" aria-live="polite">${toasts.map(t => html`<div key=${t.key} class=${'toast' + (t.big ? ' big' : '')} onClick=${() => { toasts = toasts.filter(x => x !== t); redrawToasts(); }}>
    ${t.big && html`<${Icon} n="trophy" />`}<span>${t.text}</span>${t.action && html`<button onClick=${e => { e.stopPropagation(); toasts = toasts.filter(x => x !== t); redrawToasts(); t.run(); }}>${t.action}</button>`}</div>`)}</div>`;
}
/** Ask before anything that removes data. */
export const confirmSheet = ({ title, body, yes, danger = true, run }) => openSheet(() => html`<div class="pad"><h2>${title}</h2><p class="mut">${body}</p>
  <div class="stack"><button class=${'btn ' + (danger ? 'danger' : 'primary')} onClick=${() => closeSheet(run)}>${yes}</button><button class="btn ghost" onClick=${() => closeSheet()}>Cancel</button></div></div>`, { label: title });

/* ---------- small parts ---------- */
export const Seg = ({ value, options, onChange, label }) => html`<div class="seg" role="group" aria-label=${label}>${options.map(([v, t]) => html`<button aria-pressed=${v === value} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
export function Chips({ value, options, onChange, label }) {
  const r = useRef(), edge = () => { const e = r.current; if (e) { e.classList.toggle('morer', e.scrollLeft + e.clientWidth < e.scrollWidth - 4); e.classList.toggle('morel', e.scrollLeft > 4); } };
  // Bring the chosen chip into view, and fade whichever edge has more behind it.
  useLayoutEffect(() => { const e = r.current, b = e.querySelector('[aria-pressed=true]'); if (b && (b.offsetLeft + b.offsetWidth > e.scrollLeft + e.clientWidth - 24 || b.offsetLeft < e.scrollLeft + 24)) e.scrollTo({ left: b.offsetLeft - (e.clientWidth - b.offsetWidth) / 2 }); edge(); }, [value, options.length]);
  return html`<div class="chips" ref=${r} onScroll=${edge} role="group" aria-label=${label}>${options.map(([v, t]) => html`<button aria-pressed=${v === value} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
}
export const Head = ({ title, sub, back, right }) => html`<header class="head">${back && html`<button class="iconbtn" aria-label="Back" onClick=${() => goBack(back)}><${Icon} n="back" /></button>`}
  <div class="head-t"><h1>${title}</h1>${sub && html`<p>${sub}</p>`}</div>${right}</header>`;
export const Sec = ({ title, right, children, note }) => html`<section class="sec"><div class="sec-h"><h2>${title}</h2>${right}</div>${note && html`<p class="note">${note}</p>`}${children}</section>`;
/** A ledger line: figure in the margin, double rule, then the entry. */
export const Line = ({ m, m2, title, sub, right, onClick, label, hot }) => {
  const inner = html`<span class=${'margin' + (hot ? ' hot' : '')}><b>${m}</b>${m2 && html`<small>${m2}</small>`}</span><span class="entry"><span class="t">${title}</span>${sub && html`<span class="s">${sub}</span>`}</span>${right && html`<span class="r">${right}</span>`}`;
  return onClick ? html`<button class="line" onClick=${onClick} aria-label=${label}>${inner}</button>` : html`<div class="line">${inner}</div>`;
};
export const Empty = ({ title, body, action, run, also, then }) => html`<div class="empty"><h2>${title}</h2><p>${body}</p>${action && html`<button class="btn primary" onClick=${run}>${action}</button>`}${also && html`<button class="btn" onClick=${then}>${also}</button>`}</div>`;
export const Toggle = ({ on, onChange, label, sub }) => html`<label class="row"><span class="grow"><span>${label}</span>${sub && html`<small>${sub}</small>`}</span><input type="checkbox" role="switch" checked=${on} onChange=${e => onChange(e.target.checked)} /></label>`;

/* ---------- files ---------- */
/** Several files at once. Gives an empty list if the person backs out. */
export const pickFiles = (accept, o = {}) => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.multiple = !o.capture; if (accept) i.accept = accept; if (o.capture) i.setAttribute('capture', 'environment'); i.style.display = 'none'; document.body.append(i); i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; i.click(); });
export const pickFile = accept => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.style.display = 'none'; document.body.append(i); i.onchange = () => { ok(i.files[0] || null); i.remove(); }; i.oncancel = () => { ok(null); i.remove(); }; i.click(); });
/** Phone share sheet where there is one, otherwise a download. Resolves false if the person backed out. */
let host1; const saver = () => host1 ||= Promise.race([globalThis.claude.use('downloads').catch(() => null), new Promise(ok => setTimeout(ok, 9000, null))]).then(h => { if (!h) host1 = null; return h; });
if (globalThis.claude?.use) saver();
/** False where a page is not allowed to save files, such as a shared link opened from outside. */
import { native } from '../lib/native.js';
export const canSave = async () => !globalThis.claude?.use || !!await saver();
export async function sendFile(content, name, type) {
  if (native) { const ok = await native.save(name, type, content).catch(() => false); if (!ok) toast('The file was not saved.'); return ok; }
  const file = new File([content], name, { type });
  // On claude.ai a page saves files through the site, which asks first. Links to files do nothing there.
  if (globalThis.claude?.use) {
    const host = await saver(); if (!host) { toast('Files cannot be saved from this link. Nothing was saved.', { ms: 7000 }); return false; }
    try { await host.save({ filename: name, data: file }); return true; } catch (e) { toast(e?.code === 'host_unavailable' ? 'This app cannot save files. Open Ledger in your browser to save it.' : 'The file was not saved.', { ms: 6000 }); return false; }
  }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}

/** Places to go next, as one quiet list. rows: [icon, title, sub, run] */
export const Shelf = ({ title, rows }) => html`<section class="shelf" aria-label=${title}>${title && html`<h2>${title}</h2>`}<div class="blk">${rows.filter(Boolean).map(([i, t, sub, run]) => html`<button onClick=${run}><span class="shelf-i">${typeof i === 'string' ? html`<${Icon} n=${i} s="22" />` : i}</span><span class="grow"><b>${t}</b>${sub && html`<small>${sub}</small>`}</span><${Icon} n="next" s="18" /></button>`)}</div></section>`;
/** Something lesser used, folded away under its name until wanted. */
export const Fold = ({ title, sub, children, open }) => { const [on, set] = useState(!!open); return html`<section class=${'fold' + (on ? ' on' : '')}><button class="fold-b" aria-expanded=${on} onClick=${() => set(!on)}><span class="grow"><b>${title}</b>${sub && html`<small>${sub}</small>`}</span><${Icon} n="down" s="20" /></button>${on && html`<div class="fold-c">${children}</div>`}</section>`; };
/** A page for something that is no longer here, with a way on. */
const ALL = { programmes: 'See all programmes', train: 'Go to Train', challenges: 'See all challenges', classes: 'See all classes', recipes: 'See all recipes', exercises: 'See all exercises', history: 'See all workouts', batch: 'See what to cook' };
export const Gone = ({ title, back }) => html`<main><${Head} title=${title} back=${back} /><${Empty} title="It is not on this phone" body="It may have been deleted, or the link came from another phone." action=${ALL[back] || 'Go back'} run=${() => go(back)} /></main>`;
/** Keeps a fault in one part from locking everything around it. `at` clears it when it changes, and `or` is shown in its place. */
export function Guard({ at, or, children }) {
  const [e, clear] = useErrorBoundary(x => console.error('A part of the page stopped', x)); useEffect(() => { if (e) clear(); }, [at]);
  return e ? or(clear) : children;
}
