// Movement that shows what changed: figures that roll, and shapes that glide from where they were. All of it stays still for anyone who asked their phone for less motion.
import { html, useState, useRef, useLayoutEffect } from './kit.js';
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Calls f with 0 to 1 over ms, slowing at the end. Always finishes on 1, even if the page stops drawing. Gives back a way to stop. */
export function run(ms, f, ease = u => 1 - (1 - u) ** 3) {
  if (calm() || document.hidden) { f(1); return () => {}; } let raf, t0, over = false;
  const end = () => { if (over) return; over = true; clearTimeout(late); cancelAnimationFrame(raf); f(1); }, late = setTimeout(end, ms + 400);
  const step = t => { if (over) return; t0 ??= t; const u = (t - t0) / ms; if (u >= 1) return end(); f(ease(u)); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
  return () => { over = true; clearTimeout(late); cancelAnimationFrame(raf); };
}
const fit = (l, n) => l.length === n ? l : l.length > n ? l.slice(l.length - n) : [...Array(n - l.length).fill(0), ...l];
/** Numbers that grow from nothing the first time, then glide to each new set. The newest stay lined up on the right. */
export function useMorph(vals, ms = 480) {
  const v = vals.map(x => x || 0), key = v.join(), [cur, set] = useState(() => calm() ? v : v.map(() => 0)), at = useRef(cur);
  useLayoutEffect(() => { const from = fit(at.current, v.length); return run(ms, k => set(at.current = k === 1 ? v : v.map((x, i) => from[i] + (x - from[i]) * k))); }, [key]);
  return fit(cur, v.length);
}
/** The edges of a chart, gliding from one period to the next. A different kind of figure starts afresh. */
export function useGlide(nums, kind, ms = 480) {
  const key = nums.join(), [cur, set] = useState(nums), at = useRef(nums), was = useRef(kind), fresh = was.current !== kind;
  useLayoutEffect(() => { if (was.current !== kind) { was.current = kind; set(at.current = nums); return; } const from = at.current; if (from.join() === key) return; return run(ms, k => set(at.current = k === 1 ? nums : nums.map((x, i) => from[i] + (x - from[i]) * k))); }, [key, kind]);
  return fresh ? nums : cur;
}
/** Text whose digits roll to their new value. */
export function Roll({ t }) {
  const s = String(t), n = s.length; return html`<span class="roll"><span class="sr">${s}</span><span aria-hidden="true">${[...s].map((c, i) => /\d/.test(c) ? html`<span key=${'d' + (n - i)} class="rolld" data-n=${c}><i style=${`--n:${c}`}></i></span>` : html`<span key=${'c' + (n - i)} class="rollc" data-n=${c}></span>`)}</span></span>`;
}
/** Steps through 0 to n - 1 while playing. `wait(i)` is how long to stay on each, in milliseconds. */
export function usePlay(n, wait) {
  const [at, setAt] = useState(null), [on, setOn] = useState(false), i = at == null ? n - 1 : Math.min(at, n - 1);
  useLayoutEffect(() => { if (!on) return; if (i >= n - 1) { setOn(false); return; } const t = setTimeout(() => setAt(i + 1), wait(i)); return () => clearTimeout(t); }, [on, i, n]);
  return { i, on, at, toggle: () => { if (!on && i >= n - 1) setAt(0); setOn(!on); }, pick: k => { setOn(false); setAt(k); } };
}
