// The whole workout as one short list, to put in order, add to and take from.
import { html, useState, useRef, useStore, Icon, closeSheet, openSheet } from '../ui/kit.js';
import { S, ex, persistActive, emit } from '../lib/store.js';
import { moveTo, takeOut, setCountTo, planText, allDone } from '../lib/session.js';
import { many } from '../lib/stats.js';
import { Thumb } from '../ui/demo.js';

/** Row being dragged, where it would land and how far it has moved. Rows between slide out of its way. */
function Lineup({ w, live, add, swap }) {
  useStore(); const box = useRef(), start = useRef(), [d, setD] = useState(null), keep = () => live ? persistActive() : emit(), l = w.entries, [said, setSaid] = useState(''), [gone, setGone] = useState(null);
  const put = (from, to) => { const e = l[from]; if (!moveTo(w, from, to)) return; setGone(null); keep(); setSaid(`${ex(e.ex).name}, now ${to + 1} of ${l.length}`); setTimeout(() => document.getElementById('grip-' + e.id)?.focus({ preventScroll: true }), 30); };
  const down = (i, e) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const s = box.current; start.current = { y: e.clientY, top: s.scrollTop, r: [...s.querySelectorAll('.lrow')].map(q => q.getBoundingClientRect()) }; setD({ from: i, to: i, dy: 0 }); navigator.vibrate?.(8); };
  const move = e => { if (!d) return; const s = box.current, b = s.getBoundingClientRect(), a = start.current; if (e.clientY > b.bottom - 60) s.scrollTop += 10; else if (e.clientY < b.top + 60) s.scrollTop -= 10; const dy = e.clientY - a.y + s.scrollTop - a.top, me = a.r[d.from], mid = me.top + me.height / 2 + dy; setD({ ...d, dy, to: a.r.filter((q, j) => j !== d.from && q.top + q.height / 2 < mid).length }); };
  const up = () => { if (!d) return; setD(null); if (d.to !== d.from) put(d.from, d.to); }, shift = j => !d ? '' : j === d.from ? `transform:translateY(${d.dy}px)` : `transform:translateY(${(j > d.from && j <= d.to ? -1 : j < d.from && j >= d.to ? 1 : 0) * start.current.r[d.from].height}px)`;
  return html`<div class="picker"><header class="head"><button class="iconbtn" aria-label="Close" onClick=${() => closeSheet()}><${Icon} n="x" /></button><div class="head-t"><h1>Edit workout</h1></div></header>
    <p class="note pad-x">Drag the handle to change the order.</p><p class="vh" role="status">${said}</p>
    <div class=${'scroll lrows' + (d ? ' moving' : '')} ref=${box}>${l.map((e, i) => { const x = ex(e.ex), did = e.sets.filter(s => s.done).length, n = e.sets.length; return html`<div class=${'lrow' + (d?.from === i ? ' held' : '')} key=${e.id} style=${shift(i)}>
      <button class="grip" id=${'grip-' + e.id} aria-label=${`Move ${x.name}, ${i + 1} of ${l.length}. Use the up and down arrow keys`} onPointerDown=${q => down(i, q)} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${() => setD(null)} onKeyDown=${q => { const k = { ArrowUp: -1, ArrowDown: 1 }[q.key]; if (k) { q.preventDefault(); put(i, i + k); } }}><i></i></button><${Thumb} x=${x} s="52" />
      <span class="grow"><b>${x.name}</b><small>${allDone(e) ? 'Done' : did ? `${did} of ${n} done` : planText(e, x.category === 'Cardio')}${e.pair && l[i + 1] ? `. Superset with ${ex(l[i + 1].ex).name}` : ''}</small></span>
      <div class="lrow-a"><div class="setn" role="group" aria-label=${`Sets of ${x.name}`}><button aria-label="One set fewer" disabled=${n < 2 || e.sets.at(-1).done} onClick=${() => { setCountTo(e, n - 1); keep(); }}>−</button><b>${many(n, 'set')}</b><button aria-label="One more set" disabled=${n >= 20} onClick=${() => { setCountTo(e, n + 1); keep(); }}>+</button></div>
        <button class="iconbtn" aria-label=${`Swap ${x.name}`} onClick=${() => swap(e)}><${Icon} n="swap" s="22" /></button><button class="iconbtn" aria-label=${`Remove ${x.name}`} onClick=${() => { const back = takeOut(w, e); keep(); setGone({ name: x.name, back }); }}><${Icon} n="trash" s="22" /></button></div></div>`; })}
      ${!l.length && html`<p class="pad mut">Nothing in this workout yet.</p>`}</div>
    ${gone && html`<div class="undo" role="status"><span class="grow">${gone.name} removed</span><button class="link" onClick=${() => { gone.back(); keep(); setGone(null); }}>Undo</button></div>`}<div class="foot footb"><button class="btn" onClick=${add}><${Icon} n="plus" />Add exercises</button><button class="btn primary" onClick=${() => closeSheet()}>Done</button></div></div>`;
}
export const openLineup = (w, o) => openSheet(() => html`<${Lineup} w=${w} ...${o} />`, { full: true, label: 'Edit workout' });
