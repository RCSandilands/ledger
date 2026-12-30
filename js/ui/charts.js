import { html, useState, useRef, useLayoutEffect } from './kit.js';
import { useGlide, useMorph } from './motion.js';
import { thin } from '../lib/stats.js';
import { toDay, fromDay, fFull, fMonthShort, addDays, weekStart, fDayMonth } from '../lib/dates.js';
export function useWidth() { const r = useRef(), [w, set] = useState(340); useLayoutEffect(() => { if (!r.current) return; const o = new ResizeObserver(e => set(Math.max(200, Math.floor(e[0].contentRect.width)))); o.observe(r.current); return () => o.disconnect(); }, []); return [r, w]; }
export function niceTicks(lo, hi, n = 4) {
  if (hi <= lo) hi = lo + 1; const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(m => m * p >= raw) * p;
  const a = Math.floor(lo / s) * s, out = []; for (let v = a; v < hi + s - 1e-9; v += s) out.push(Math.round(v * 1000) / 1000); return out;
}
const compact = v => v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? v.toLocaleString('en-GB') : String(v);
/** points: [{date, v, tip}] oldest first. Shows each session, joined; gaps over 90 days are left open. */
const flatTicks = (lo, hi) => { const s = lo >= 20 ? 1 : .1, m = Math.round(lo / s) * s; return [m - s, m, m + s].map(v => Math.round(v * 10) / 10); };
export function LineChart({ points: raw, unit = '', height = 210, best, goal, label, mean, onPick }) {
  const [ref, W] = useWidth(), [at, setAt_] = useState(null), points = onPick ? raw : thin(raw, mean ? 120 : 80, mean), setAt = v => { const n = typeof v === 'function' ? v(at) : v; if (onPick) { if (n == null) return; onPick(n); } setAt_(n); }, monthly = points !== raw;
  const R = 14, T = 18, B = 24, H = height, few = points.length < 2, [clip] = useState(() => 'p' + Math.random().toString(36).slice(2, 8)), was = useRef(unit), draw = useRef(0); if (was.current !== unit) { was.current = unit; draw.current++; }
  const vs = few ? [0, 1] : points.map(p => p.v), flat = !goal && Math.max(...vs) === Math.min(...vs), ticks = flat ? flatTicks(vs[0]) : niceTicks(Math.min(...vs), Math.max(...vs, goal || 0)), d0 = few ? 0 : toDay(points[0].date), d1 = few ? 1 : Math.max(toDay(points.at(-1).date), d0 + 1);
  // The edges glide when the period changes, so the line stretches or gathers in place of jumping.
  const [x0, x1, lo, hi] = useGlide([d0, d1, ticks[0], ticks.at(-1)], few ? '' : unit || '-');
  if (few) return html`<div ref=${ref} class="chart-empty">${points.length ? 'One session in this period. The line starts with the second.' : 'No sessions in this period. Try a longer one.'}</div>`;
  const L = Math.max(38, 12 + 7 * Math.max(...ticks.map(t => compact(t).length)));
  const X = d => L + (toDay(d) - x0) / (x1 - x0) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let path = ''; points.forEach((p, i) => { const gap = i && toDay(p.date) - toDay(points[i - 1].date) > 90; path += `${!i || gap ? 'M' : 'L'}${X(p.date).toFixed(1)} ${Y(p.v).toFixed(1)}`; });
  const peak = points.reduce((a, p) => p.v > a.v ? p : a), sel = at === null ? null : points[Math.min(at, points.length - 1)];
  const near = e => { const r = ref.current.getBoundingClientRect(), px = e.clientX - r.left; let b = 0, bd = 1e9; points.forEach((p, i) => { const d = Math.abs(X(p.date) - px); if (d < bd) { bd = d; b = i; } }); setAt(b); };
  const px = X(peak.date), anchor = px > W - 60 ? 'end' : px < L + 40 ? 'start' : 'middle';
  const last = points.at(-1), ends = d1 - d0 > 60 ? fMonthShort : fDayMonth;
  return html`<div class="chart" ref=${ref}>
    <div class="readout" aria-live="off">${sel ? html`<b>${compact(Math.round(sel.v * 10) / 10)}${unit}</b> ${fFull(sel.date)}${sel.tip ? html`<span> ${sel.tip}</span>` : ''}` : html`<span>${label}${monthly ? mean ? ', average of each month' : ', best of each month' : ''}. Drag to read it.</span>`}</div>
    <svg width=${W} height=${H} tabindex="0" role="img" aria-label=${`${label}. ${raw.length} sessions from ${fFull(points[0].date)} to ${fFull(last.date)}. Highest ${Math.round(peak.v * 10) / 10}${unit}, latest ${Math.round(last.v * 10) / 10}${unit}.`}
      onPointerDown=${near} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && near(e)} onPointerLeave=${() => setAt(null)} onBlur=${() => setAt(null)}
      onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setAt(a => Math.max(0, Math.min(points.length - 1, (a ?? points.length) + d))); } }}>
      <clipPath id=${clip}><rect x=${L - 8} y="0" width=${W - L - R + 16} height=${H - B + 4} /></clipPath>${ticks.filter(t => Y(t) > T - 9 && Y(t) < H - B + 9).map(t => html`<g><line class="grid" x1=${L} x2=${W - R} y1=${Y(t)} y2=${Y(t)} /><text class="tick" x=${L - 7} y=${Y(t) + 4} text-anchor="end">${compact(t)}</text></g>`)}
      <text class="tick" x=${L} y=${H - 5}>${ends(points[0].date)}</text><text class="tick" x=${W - R} y=${H - 5} text-anchor="end">${ends(last.date)}</text>
      ${best && best <= hi && best >= lo && best > peak.v ? html`<g><line class="ref" x1=${L} x2=${W - R} y1=${Y(best)} y2=${Y(best)} /></g>` : ''}
      ${goal > 0 && html`<g><line class="refgoal" x1=${L} x2=${W - R} y1=${Y(goal)} y2=${Y(goal)} /><text class="lab halo" x=${L + 4} y=${Y(goal) - 6}>${`Goal ${Math.round(goal * 10) / 10}${unit}`}</text></g>`}
      <defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hot)" stop-opacity=".34" /><stop offset="1" stop-color="var(--hot)" stop-opacity="0" /></linearGradient></defs><g clip-path=${`url(#${clip})`}><g key=${'a' + draw.current} class="fadein">${path.split('M').filter(Boolean).filter(s => s.includes('L')).map(s => html`<path fill="url(#fade)" d=${`M${s}L${s.split('L').at(-1).split(' ')[0]} ${H - B}L${s.split(' ')[0]} ${H - B}Z`} />`)}</g>
      <path key=${'l' + draw.current} class="ln drawn" pathLength="1" d=${path} style=${points.length > 120 ? 'stroke-width:1.5' : ''} />
      ${points.length <= 40 && points.map(p => html`<circle class="pt" cx=${X(p.date)} cy=${Y(p.v)} r="3" />`)}</g>
      <circle class="dot" cx=${px} cy=${Y(peak.v)} r="5" /><text class="lab" x=${px} y=${Y(peak.v) - 9} text-anchor=${anchor}>${Math.round(peak.v * 10) / 10}${unit}</text>
      ${sel && html`<g><line class="cross" x1=${X(sel.date)} x2=${X(sel.date)} y1=${T} y2=${H - B} /><circle class="dot" cx=${X(sel.date)} cy=${Y(sel.v)} r="5" /></g>`}
    </svg></div>`;
}
/** rows: [{key, label, v, tip}] */
/** say: how to put a value into words, where a number and a unit are not enough. col: the colour of what is measured. */
export function Bars({ rows, height = 150, avg, avgLabel, label, unit = '', col, say = v => `${Math.round(v * 10) / 10}${unit}` }) {
  const [ref, W] = useWidth(), [at, setAt] = useState(null), L = Math.max(avg || 0, ...rows.map(r => r.v)) >= 1000 ? 44 : 30, T = avg > 0 ? 28 : 14, B = 22, H = height, slot = (W - L - 4) / rows.length, bw = Math.max(2, Math.min(24, slot - 2));
  const ticks = niceTicks(0, Math.max(avg || 0, ...rows.map(r => r.v), 1), 3), hi = ticks.at(-1), Y = v => T + (hi - v) / hi * (H - T - B), sel = rows[at], grow = useMorph(rows.map(r => Math.round(r.v / hi * 1e4) / 1e4));
  const pick = e => { const r = ref.current.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - L) / slot); setAt(i >= 0 && i < rows.length ? i : null); };
  return html`<div class="chart" ref=${ref}><div class="readout">${sel ? html`<b>${say(sel.v)}</b> ${sel.label}${sel.tip ? html`<span> ${sel.tip}</span>` : ''}` : html`<span>${label}</span>`}</div>
    <svg width=${W} height=${H} tabindex="0" role="img" aria-label=${`${label}. ${rows.length} bars, latest ${say(rows.at(-1).v)}${avg ? `, ${avgLabel || `average ${say(avg)}`}` : ''}.`} onPointerDown=${pick} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && pick(e)} onPointerLeave=${() => setAt(null)} onBlur=${() => setAt(null)}
      onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setAt(a => Math.max(0, Math.min(rows.length - 1, (a ?? rows.length) + d))); } }}>
      ${ticks.map(t => html`<g><line class="grid" x1=${L} x2=${W} y1=${Y(t)} y2=${Y(t)} /><text class="tick" x=${L - 6} y=${Y(t) + 4} text-anchor="end">${compact(t)}</text></g>`)}
      ${rows.map((r, i) => { const x = L + i * slot + (slot - bw) / 2, y = Y(grow[i] * hi), h = H - B - y, k = Math.min(4, bw / 2, h); return r.v > 0 && html`<path class=${'bar' + (at === i ? ' on' : '')} style=${col ? `fill:${col}` : ''} d=${`M${x} ${H - B}v${-(h - k)}q0 ${-k} ${k} ${-k}h${bw - 2 * k}q${k} 0 ${k} ${k}v${h - k}z`} />`; })}
      ${avg > 0 && html`<g><line class="ref" x1=${L} x2=${W} y1=${Y(avg)} y2=${Y(avg)} /><line class="ref" x1=${L} x2=${L + 22} y1="9" y2="9" /><text class="lab" x=${L + 29} y="14">${avgLabel}</text></g>`}
      <text class="tick" x=${L} y=${H - 5}>${rows[0].x}</text><text class="tick" x=${W} y=${H - 5} text-anchor="end">${rows.at(-1).x}</text></svg></div>`;
}
/** One year of days, week per column. counts: Map(date -> sets) */
/** `read` lets the same picture show anything else: {tone(v) 0 to 1, say(v), none, hint, label, col}. */
export function YearGrid({ year, counts, onPick, read }) {
  const [ref, W] = useWidth(), [at, setAt] = useState(null), start = weekStart(`${year}-01-01`), last = `${year}-12-31`, n = Math.floor((toDay(last) - toDay(start)) / 7) + 1, c = (W - 2) / n, g = c > 9 ? 2 : 1, cells = [];
  const max = 30;
  for (let i = 0; i < n * 7; i++) { const d = addDays(start, i); if (d < `${year}-01-01` || d > last) continue; const v = counts.get(d) || 0, col = Math.floor(i / 7), row = i % 7;
    cells.push(html`<rect key=${d} x=${col * c} y=${14 + row * c} width=${c - g} height=${c - g} rx=${Math.min(2, c / 4)} class="cell" style=${v ? `fill:color-mix(in oklab, ${read?.col || 'var(--hot)'} ${Math.round(read ? 22 + 78 * read.tone(v) : 35 + 65 * Math.min(1, v / max))}%, var(--s2))` : ''} />`); }
  const pick = e => { const r = ref.current.querySelector('svg').getBoundingClientRect(), d = addDays(start, Math.floor((e.clientX - r.left) / c) * 7 + Math.floor((e.clientY - r.top - 14) / c)); setAt(d.startsWith(String(year)) ? d : null); };
  const v = at ? counts.get(at) || 0 : 0;
  return html`<div class="chart" ref=${ref}><div class="readout">${at ? html`<b>${read ? v ? read.say(v) : read.none : v ? `${v} ${v === 1 ? 'set' : 'sets'}` : 'Rest'}</b> ${fFull(at)}${v ? html` <button class="link" onClick=${() => onPick(at)}>Open</button>` : ''}` : html`<span>${read ? read.hint : 'Each square is a day; brighter means more sets.'}</span>`}</div>
    <svg width=${W} height=${16 + 7 * c} role="img" aria-label=${`${read ? read.label : 'Training days'} in ${year}: ${[...counts.keys()].filter(d => d.startsWith(String(year))).length}${read ? ' days recorded' : ''}`} onClick=${pick}>
    ${[...'JFMAMJJASOND'].map((m, i) => html`<text class="tick sm" x=${Math.floor((toDay(`${year}-${String(i + 1).padStart(2, '0')}-01`) - toDay(start)) / 7) * c} y="9">${m}</text>`)}${cells}
    ${at && html`<rect class="cellsel" x=${Math.floor((toDay(at) - toDay(start)) / 7) * c - 1} y=${13 + ((toDay(at) - toDay(start)) % 7) * c} width=${c - g + 2} height=${c - g + 2} rx="2" />`}</svg></div>`;
}
export const Meter = ({ v, label }) => html`<span class="meter" role="img" aria-label=${label}><i style=${`width:${v > 0 ? Math.max(2, Math.min(100, v * 100)) : 0}%`}></i></span>`;
/** Plates on one side of the bar, drawn in competition colours. */
const PC = { 25: ['#D8453B', 74], 20: ['#3D74C9', 74], 15: ['#E4B02A', 64], 10: ['#3E9A5B', 52], 5: ['#E9E7DC', 38], 2.5: ['#2F2F31', 30], 1.25: ['#9AA3A0', 24], 1: ['#3E9A5B', 22], 0.5: ['#E9E7DC', 18] };
export function PlateDiagram({ plates, bar }) {
  let x = 34; const items = plates.map(p => { const [c, h] = PC[p] || ['#777', 40], w = p >= 10 ? 15 : p >= 2.5 ? 12 : 9, r = { p, c, h, w, x }; x += w + 2; return r; });
  return html`<svg class="plates" viewBox="0 0 220 84" role="img" aria-label=${`Each side: ${plates.join(', ') || 'no plates'}, on a ${bar} kilogram bar`}>
    <rect x="0" y="38" width="28" height="6" fill="#8A9690" /><rect x="26" y="33" width="6" height="16" rx="1" fill="#B9C4BE" /><rect x="32" y="37" width="180" height="8" rx="2" fill="#A3AFA9" />
    ${items.map(i => html`<rect x=${i.x} y=${41 - i.h / 2} width=${i.w} height=${i.h} rx="2.5" fill=${i.c} stroke="#101A17" />`)}</svg>`;
}
/** A small line or row of bars with no axes, for beside a figure that says the number. */
export function Spark({ v, bars, on, col, w = 120, h = 40 }) {
  const l = bars || v, hi = Math.max(...l, 1e-9), lo = bars ? 0 : Math.min(...l), n = l.length;
  if (bars) { const s = w / n, b = Math.min(24, Math.max(1, s - (s > 6 ? 3 : .6))); return html`<svg class="spark" width=${w} height=${h} aria-hidden="true">${l.map((x, i) => { const t = Math.max(2, x / hi * h); return html`<rect x=${i * s + (s - b) / 2} y=${h - t} width=${b} height=${t} rx=${Math.min(3, b / 2)} class=${i === on ? 'bar' : 'bar dim'} style=${col ? `fill:${col};opacity:1` : ''} />`; })}</svg>`; }
  if (n < 2) return null; const X = i => 5 + i / (n - 1) * (w - 10), Y = x => h - 5 - (hi === lo ? .5 : (x - lo) / (hi - lo)) * (h - 10);
  return html`<svg class="spark" width=${w} height=${h} aria-hidden="true"><path class="ln" d=${l.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(x).toFixed(1)}`).join('')} /><circle class="dot" cx=${X(n - 1)} cy=${Y(l.at(-1))} r="4" /></svg>`;
}
/** Two running totals over the days of a month. a: this one, bright. b: the one to beat, grey. */
export function Race({ a, b, an, bn, fmt, height = 220 }) {
  const [ref, W] = useWidth(), [at, setAt] = useState(null), H = height, L = 42, R = 12, T = 14, B = 24, n = Math.max(b.length, 28, a.length), ticks = niceTicks(0, Math.max(a.at(-1) || 0, b.at(-1) || 0, 1), 3), hi = ticks.at(-1);
  const X = i => L + i / (n - 1) * (W - L - R), Y = v => T + (hi - v) / hi * (H - T - B), path = l => l.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), i = at ?? a.length - 1, va = a[Math.min(i, a.length - 1)], vb = b[Math.min(i, b.length - 1)] || 0, diff = va - vb, past = i > a.length - 1;
  const near = e => { const r = ref.current.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - L) / (W - L - R) * (n - 1))))); };
  return html`<div class="chart race" ref=${ref}><div class="race-h"><div><span class="key"><i></i>${an}</span><b>${past ? '–' : fmt(va)}</b></div><div><span class="key b"><i></i>${bn}</span><b>${fmt(vb)}</b></div><p>${past ? `By day ${i + 1}` : `By day ${i + 1}, ${Math.abs(diff) < 1e-9 ? 'level' : `${fmt(Math.abs(diff))} ${diff > 0 ? 'ahead' : 'behind'}`}`}</p></div>
    <svg width=${W} height=${H} tabindex="0" role="img" aria-label=${`Running total by day of the month. ${an}: ${fmt(a.at(-1))} by day ${a.length}. ${bn}: ${fmt(b[a.length - 1] ?? b.at(-1))} by the same day, ${fmt(b.at(-1))} in all.`} onPointerDown=${near} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && near(e)} onPointerLeave=${() => setAt(null)} onBlur=${() => setAt(null)} onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setAt(Math.max(0, Math.min(n - 1, i + d))); } }}>
      ${ticks.map(t => html`<g><line class="grid" x1=${L} x2=${W - R} y1=${Y(t)} y2=${Y(t)} /><text class="tick" x=${L - 7} y=${Y(t) + 4} text-anchor="end">${compact(t)}</text></g>`)}${[1, 8, 15, 22, 29].map(d => html`<text class="tick" x=${X(d - 1)} y=${H - 5} text-anchor=${d === 1 ? 'start' : 'middle'}>${d}</text>`)}
      <path class="ln was" d=${path(b)} /><path class="area" d=${`${path(a)}L${X(a.length - 1)} ${H - B}L${L} ${H - B}z`} /><path class="ln" d=${path(a)} /><line class="cross" x1=${X(i)} x2=${X(i)} y1=${T} y2=${H - B} /><circle class="dot was" cx=${X(Math.min(i, b.length - 1))} cy=${Y(vb)} r="4.5" />${!past && html`<circle class="dot" cx=${X(i)} cy=${Y(va)} r="5.5" />`}</svg></div>`;
}
/** Bars you slide a finger along to choose one. */
export function Scrub({ rows, at, onPick, height = 92, label, marks = [] }) {
  const [ref, W] = useWidth(), n = rows.length, s = W / n, b = Math.max(1.5, s - (s > 5 ? 2 : .6)), hi = Math.max(...rows.map(r => r.v), 1), H = height, move = e => { const r = ref.current.getBoundingClientRect(); onPick(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / s)))); };
  return html`<div class="chart scrub" ref=${ref}><svg width=${W} height=${H + 20} role="slider" tabindex="0" aria-label=${label} aria-valuemin="0" aria-valuemax=${n - 1} aria-valuenow=${at} aria-valuetext=${rows[at].label} onPointerDown=${e => { e.currentTarget.setPointerCapture?.(e.pointerId); move(e); }} onPointerMove=${e => e.buttons && move(e)} onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key]; if (d) { e.preventDefault(); onPick(Math.max(0, Math.min(n - 1, at + d))); } }}>
    <rect width=${W} height=${H} fill="transparent" />${rows.map((r, i) => { const t = r.v ? Math.max(2, r.v / hi * (H - 10)) : 1; return html`<rect x=${i * s} y=${H - t} width=${b} height=${t} rx=${Math.min(3, b / 2)} class=${'bar' + (i === at ? '' : ' dim')} />`; })}<path class="nub" d=${`M${at * s + b / 2 - 5} ${H + 9}l5 -6 5 6z`} />${marks.map(([i, t]) => html`<text class="tick sm" x=${i * s} y=${H + 19}>${t}</text>`)}</svg></div>`;
}
/** Weight against reps: the curve is the estimate, the dots are what was really lifted. */
export function RepCurve({ est, real, at, onPick, height = 210 }) {
  const [ref, W] = useWidth(), H = height, L = 40, R = 14, T = 14, B = 24, n = est.length, all = [...est, ...real.filter(Boolean)], ticks = niceTicks(Math.min(...all), Math.max(...all)), lo = ticks[0], hi = ticks.at(-1), X = i => L + i / (n - 1) * (W - L - R), Y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B);
  const near = e => onPick(Math.max(0, Math.min(n - 1, Math.round((e.clientX - ref.current.getBoundingClientRect().left - L) / (W - L - R) * (n - 1)))));
  return html`<div class="chart scrub" ref=${ref}><svg width=${W} height=${H} role="slider" tabindex="0" aria-label="Reps" aria-valuemin="1" aria-valuemax=${n} aria-valuenow=${at + 1} aria-valuetext=${`${at + 1} reps, about ${Math.round(est[at])} kg`} onPointerDown=${e => { e.currentTarget.setPointerCapture?.(e.pointerId); near(e); }} onPointerMove=${e => e.buttons && near(e)} onKeyDown=${e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); onPick(Math.max(0, Math.min(n - 1, at + d))); } }}>
    <rect width=${W} height=${H} fill="transparent" />${ticks.map(t => html`<g><line class="grid" x1=${L} x2=${W - R} y1=${Y(t)} y2=${Y(t)} /><text class="tick" x=${L - 7} y=${Y(t) + 4} text-anchor="end">${compact(t)}</text></g>`)}${est.map((_, i) => (i === 0 || i === n - 1 || (i + 1) % 3 === 0) && html`<text class="tick" x=${X(i)} y=${H - 5} text-anchor="middle">${i + 1}</text>`)}
    <line class="cross" x1=${X(at)} x2=${X(at)} y1=${T} y2=${H - B} /><path class="ln" d=${est.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')} />${real.map((v, i) => v ? html`<circle class="dot was" cx=${X(i)} cy=${Y(v)} r="4.5" />` : '')}<circle class="dot" cx=${X(at)} cy=${Y(est[at])} r="6.5" /></svg></div>`;
}
/** Counts up to its figure the first time it is seen. */
export function Count({ v, fmt = x => Math.round(x).toLocaleString('en-GB') }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, [n, set] = useState(still ? v : 0);
  useLayoutEffect(() => { if (still) { set(v); return; } let id; const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 900); set(v * (1 - (1 - k) ** 3)); if (k < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [v]);
  return html`<span aria-label=${fmt(v)}>${fmt(n)}</span>`;
}
