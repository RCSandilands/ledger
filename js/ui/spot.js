// Points at a part of the page, for the tour and for the tips people get the first time they open an area.
import { useEffect } from './kit.js';
/** A name starting with a quote is a heading; anything else is a selector. */
const spot = find => { const m = document.querySelector('main'); if (!m || !find) return null; if (find[0] === '"') { const h = [...m.querySelectorAll('h1, h2, h3')].find(e => e.textContent.trim().startsWith(find.slice(1))); return h?.closest('.sec, .card') || h; } return m.querySelector(find); };
const clear = () => document.querySelectorAll('[data-tour]').forEach(e => e.removeAttribute('data-tour'));
/** Rings the part and brings it into view. It looks again for a few seconds, since some parts arrive late. */
export function usePoint(find, on, deps) {
  useEffect(() => { clear(); if (!on) return; let t, tries = 0; const look = () => { const e = spot(find); if (e) { e.setAttribute('data-tour', e.offsetWidth > innerWidth - 12 ? 'wide' : ''); const y = e.getBoundingClientRect().top + scrollY; window.scrollTo({ top: Math.max(0, y - 76), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } else if (find && ++tries < 12) t = setTimeout(look, 250); }; t = setTimeout(look, 420); return () => { clearTimeout(t); clear(); }; }, deps);
  useEffect(() => { if (!on) return; document.documentElement.classList.add('touring'); return () => document.documentElement.classList.remove('touring'); }, [on]);
}
