import { html, useState, useEffect, useRef, useStore, Icon, goBack, Seg, toast } from '../ui/kit.js';
import { S, dayLog, setDay } from '../lib/store.js';
import { today, clock } from '../lib/dates.js';
import { CALM, breath } from '../lib/coach.js';
import { plural } from './plan.js';
export function Calm() {
  useStore(); const [k, setK] = useState('even'), [mins, setMins] = useState(3), [run, setRun] = useState(null), [t, setT] = useState(0), said = useRef(''), c = CALM.find(x => x[0] === k), still = matchMedia('(prefers-reduced-motion: reduce)').matches, total = mins * 60;
  const log = sec => { const m = Math.round(sec / 60); if (m) { setDay(today(), { calm: (dayLog(today()).calm || 0) + m }); toast(`${plural(m, 'minute')} of breathing logged`); } };
  useEffect(() => { if (!run) return; let id, lock, off = false; navigator.wakeLock?.request('screen').then(l => { if (off) l.release(); else lock = l; }).catch(() => {});
    const f = () => { const s = (performance.now() - run) / 1000; if (s >= total) { setRun(null); setT(0); log(total); navigator.vibrate?.([120, 80, 120]); return; } setT(s); const q = breath(c[3], s), key = q.rounds + '-' + q.i; if (said.current !== key) { said.current = key; navigator.vibrate?.(q.name === 'Hold' ? 10 : 25); } id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => { off = true; lock?.release(); cancelAnimationFrame(id); }; }, [run]);
  const b = breath(c[3], t), size = still ? .8 : .42 + .58 * (run ? b.full : 0), stop = () => { log(t); setRun(null); setT(0); }, R = 150, C = 2 * Math.PI * R;
  return html`<main class="calm"><header><h1 class="grow">${run ? c[1] : 'Breathe'}</h1><button class="iconbtn" aria-label="Close" onClick=${() => { if (run) stop(); goBack('wellbeing'); }}><${Icon} n="x" /></button></header>
    <div class="orb"><svg viewBox="0 0 320 320" aria-hidden="true"><circle class="orb-t" cx="160" cy="160" r=${R} /><circle class="orb-p" cx="160" cy="160" r=${R} stroke-dasharray=${C} stroke-dashoffset=${C * (1 - (run ? t / total : 0))} transform="rotate(-90 160 160)" /><circle class="orb-b" cx="160" cy="160" r=${134 * size} style=${still ? `opacity:${.25 + .6 * (run ? b.full : 0)}` : ''} /></svg>
      <div><b role="status">${run ? b.name : `${mins} min`}</b><span class="num">${run ? b.left : c[3].map(s => s[1]).join(', ')}</span></div></div>
    ${run ? html`<footer><p class="mut num">${clock(Math.ceil(total - t))} left</p><button class="btn" onClick=${stop}>Finish early</button></footer>`
    : html`<footer><${Seg} label="Pattern" value=${k} onChange=${setK} options=${CALM.map(x => [x[0], x[1]])} /><p class="mut">${c[2]}. ${c[3].map((s, i) => `${i ? s[0].toLowerCase() : s[0]} for ${s[1]}`).join(', ')}.</p><${Seg} label="Length" value=${mins} onChange=${setMins} options=${[[1, '1 min'], [3, '3 min'], [5, '5 min'], [10, '10 min']]} /><button class="btn primary xl" onClick=${() => { said.current = ''; setT(0); setRun(performance.now()); }}>Begin</button><small class="mut">Breathe gently. If you feel light-headed, stop and breathe normally.</small></footer>`}</main>`;
}
