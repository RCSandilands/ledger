// Moving exercise diagrams. The 3D athlete is only loaded when one is opened; lists use a small picture sheet.
import { html, useState, useEffect, useRef, Icon, Guard } from './kit.js';
import { MOVES, moveFor } from '../lib/moves.js';
import { S } from '../lib/store.js';
import { sheetUrl } from './tint.js';
import { BodyPair, exerciseLevels } from './bodymap.js';
const KEYS = Object.keys(MOVES), COLS = 13, ROWS = Math.ceil(KEYS.length / COLS);
export const Thumb = ({ x, s = 56, cls = '' }) => { const i = KEYS.indexOf(moveFor(x)); return html`<span class=${'thumb ' + cls} aria-hidden="true" style=${`width:${s}px;height:${s}px;background-image:url(${sheetUrl('moves')});background-size:${COLS * s}px ${ROWS * s}px;background-position:${-(i % COLS) * s}px ${-Math.floor(i / COLS) * s}px`}></span>`; };
/** The same picture as a background that fills whatever box it is given. */
export const small = x => { const i = KEYS.indexOf(moveFor(x)); return `background-image:url(${sheetUrl('moves')});background-size:${COLS * 100}% ${ROWS * 100}%;background-position:${i % COLS / (COLS - 1) * 100}% ${Math.floor(i / COLS) / (ROWS - 1) * 100}%`; };
const VIEWS = [['Front', 0], ['Side', Math.PI / 2], ['Back', Math.PI]];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A new look means a new figure on a new canvas: one that has been shut down cannot be drawn on again. */
export function Demo(o) { const p = S.profile, k = [moveFor(o.x), o.x.id, p?.figure, p?.look?.skin, p?.look?.hair, p?.accent].join('|'); return html`<${Guard} at=${k} or=${() => html`<${Flat} x=${o.x} />`}><${Moving} key=${k} ...${o} /></${Guard}>`; }
const Flat = ({ x }) => html`<div class="demo flat"><${BodyPair} levels=${exerciseLevels(x)} /></div>`;
function Moving({ x, compact }) {
  const id = moveFor(x), move = MOVES[id], box = useRef(), cv = useRef(), st = useRef({}), [play, setPlay] = useState(!calm()), [slow, setSlow] = useState(false), [state, setState] = useState('wait'), [full, setFull] = useState(false), [face, setFace] = useState(null), bar = useRef(); st.current.play = play; st.current.slow = slow;
  useEffect(() => {
    let off = false, raf = 0, stage, seen = true, t = 0, last = 0, drag = null, dirty = true, to = null; const c = cv.current, el = box.current, view = { az: 0, el: 0 };
    const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }), ro = new ResizeObserver(() => { if (stage) { const r = el.getBoundingClientRect(); stage.size(r.width, r.height, Math.min(2, devicePixelRatio || 1)); dirty = true; wake(); } });
    const loop = now => { raf = 0; if (off || !stage || !seen || document.hidden) { last = 0; return; } const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; if (st.current.play) { t += dt * (st.current.slow ? .45 : 1); dirty = true; } if (to != null) { const d = to - (view.az0 + view.az); if (Math.abs(d) < .004) { view.az += d; to = null; } else view.az += d * Math.min(1, dt * 7 || .1); view.el += (.12 - view.el0 - view.el) * .12; dirty = true; } if (dirty) { stage.az = view.az0 + view.az; stage.el = Math.max(-.05, Math.min(1.2, view.el0 + view.el)); stage.frame(t); if (bar.current && !st.current.grab) { const v = t % stage.secs / stage.secs; bar.current.value = v; bar.current.style.setProperty('--v', v); } dirty = false; } if (st.current.play || drag || to != null) raf = requestAnimationFrame(loop); else last = 0; };
    const wake = () => { if (!raf && !off) raf = requestAnimationFrame(loop); }; st.current.wake = wake;
    const down = e => { to = null; setFace(null); drag = { x: e.clientX, y: e.clientY, az: view.az, el: view.el }; c.setPointerCapture(e.pointerId); wake(); }, move2 = e => { if (!drag) return; view.az = drag.az - (e.clientX - drag.x) * .011; view.el = drag.el + (e.pointerType === 'mouse' ? (e.clientY - drag.y) * .006 : 0); dirty = true; }, up = () => { drag = null; };
    st.current.face = a => { let d = a - (view.az0 + view.az); d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; to = view.az0 + view.az + d; wake(); }; st.current.seek = v => { t = v * stage.secs; dirty = true; wake(); };
    st.current.turn = d => { view.az += d; dirty = true; wake(); };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move2); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); document.addEventListener('visibilitychange', wake);
    c.addEventListener('webglcontextlost', () => { if (!off) setState('flat'); });
    import('./stage.js').then(async ({ Stage }) => { if (off) return; const s = await Stage.create(c, { sex: S.profile.figure, look: S.profile.look, accent: getComputedStyle(document.documentElement).getPropertyValue('--ac').trim() }); if (off) return s.dispose(); stage = s; const r = el.getBoundingClientRect(); s.set(move); s.paint(exerciseLevels(x)); s.size(r.width, r.height, Math.min(2, devicePixelRatio || 1)); view.az0 = s.az; view.el0 = s.el; s.frame(0); setState('on'); io.observe(el); ro.observe(el); wake(); }).catch(e => { console.warn('No 3D here', e); if (!off) setState('flat'); });
    return () => { off = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', wake); stage?.dispose(); };
  }, []);
  useEffect(() => { st.current.wake?.(); }, [play, slow]);
  useEffect(() => { if (!full) return; const k = e => e.key === 'Escape' && setFull(false); addEventListener('keydown', k); document.documentElement.classList.add('locked'); return () => { removeEventListener('keydown', k); document.documentElement.classList.remove('locked'); }; }, [full]);
  if (state === 'flat') return html`<${Flat} x=${x} />`;
  return html`<div class=${'demo ' + state + (compact ? ' compact' : '') + (full ? ' whole' : '')} ref=${box}>
    <canvas ref=${cv} tabindex="0" role="img" aria-label=${`${move.n}, moving diagram. Arrow keys turn the figure.`} onKeyDown=${e => { const d = { ArrowLeft: .3, ArrowRight: -.3 }[e.key]; if (d) { e.preventDefault(); st.current.turn(d); } else if (e.key === ' ') { e.preventDefault(); setPlay(p => !p); } }}></canvas>
    ${state === 'wait' && html`<${Thumb} x=${x} s=${compact ? 180 : 230} cls="ghost" />`}
    ${state === 'on' && html`<div class="demo-v" role="group" aria-label="View">${VIEWS.map(([n, a]) => html`<button aria-pressed=${face === n} onClick=${() => { setFace(n); st.current.face(a); }}>${n}</button>`)}</div>${!compact && html`<button class="iconbtn demo-x" aria-label=${full ? 'Close full screen' : 'Full screen'} onClick=${() => setFull(!full)}><${Icon} n=${full ? 'x' : 'expand'} s="20" /></button>`}
      <div class="demo-c"><button class="iconbtn" aria-label=${play ? 'Pause' : 'Play'} onClick=${() => setPlay(!play)}><${Icon} n=${play ? 'pause' : 'play'} s="20" /></button><input ref=${bar} class="seek" type="range" min="0" max="1" step="0.005" aria-label="Move through one rep" onPointerDown=${() => { st.current.grab = 1; setPlay(false); }} onPointerUp=${() => { st.current.grab = 0; }} onPointerCancel=${() => { st.current.grab = 0; }} onInput=${e => { setPlay(false); e.target.style.setProperty('--v', e.target.value); st.current.seek(+e.target.value); }} /><button class="spd" aria-pressed=${slow} onClick=${() => { setSlow(!slow); setPlay(true); }}>Slow</button></div>`}</div>`;
}
export const Cues = ({ x }) => { const m = MOVES[moveFor(x)]; return html`<ol class="cues">${m.c.map(c => html`<li>${c}</li>`)}</ol>${m.x && html`<p class="slip"><b>Common mistake</b> ${m.x}</p>`}`; };
