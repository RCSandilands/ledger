// A workout one step at a time, full screen: the move, what to do, a timer you can read from the floor, and what is next. The voice says it too.
import { html, useEffect, useRef, useStore, Icon, go, openSheet } from '../ui/kit.js';
import { S, ex, index, holdWorkout, setRest, persistActive, saveProfile } from '../lib/store.js';
import { standing, before, keyOf, placeText } from '../lib/guide.js';
import { kindOf, kg, many } from '../lib/stats.js';
import { clock } from '../lib/dates.js';
import { STEP } from '../lib/muscles.js';
import { MOVES, moveFor } from '../lib/moves.js';
import { warmText } from '../lib/blocks.js';
import { Demo, Thumb } from '../ui/demo.js';
import { feel, say, hush, armSound } from '../ui/feel.js';
import { useTick, Elapsed } from './timer.js';
import { BeatChip } from './beat.js';
import { tick, timedSet, SetPad, Left, holdDone, finishNow } from './workout.js';
const secsText = t => t < 100 ? `${t} seconds` : t % 60 ? `${Math.floor(t / 60)} minutes ${t % 60}` : many(t / 60, 'minute');
const exOf = s => ex(s.k === 'warm' ? s.p.ex : s.e.ex), isTimed = s => s.k === 'warm' ? !!s.p.t : timedSet(s.e.sets[s.i], kindOf(exOf(s), index().get(s.e.ex)));
/** What a step asks for, to read or to say. */
function aim(s, loud) {
  if (s.k === 'warm') return warmText(s.p); const q = s.e.sets[s.i], x = exOf(s);
  if (isTimed(s)) return q.d ? q.d < 1 ? `${Math.round(q.d * 1000)} ${loud ? 'metres' : 'm'}` : `${kg(q.d)} ${loud ? 'kilometres' : 'km'}` : q.t ? secsText(q.t) : 'As long as you like';
  return `${many(q.r, 'rep')}${q.w ? ` at ${kg(q.w)} ${loud ? 'kilos' : 'kg'}${x.load === 'each' ? loud ? ' in each hand' : ' per hand' : ''}` : ''}`;
}
const Stepper = ({ v, unit, name, down, up, onTap, off }) => html`<div class="gstep"><button aria-label=${`Less ${name}`} disabled=${off} onClick=${down}>−</button><button class="gstep-v" aria-label=${`${name}, ${v}. Change it`} onClick=${onTap}><b>${v}</b><small>${unit}</small></button><button aria-label=${`More ${name}`} onClick=${up}>+</button></div>`;
export function Guided() {
  useStore(); useTick(250); const w = S.active, said = useRef(''), beat = useRef('');
  const st = w ? standing(w) : null, now = st?.now, rest = S.rest && !S.rest.hold && now ? S.rest : null, hold = S.rest?.hold ? S.rest : null, left = S.rest ? Math.max(0, Math.ceil((S.rest.end - Date.now()) / 1000)) : 0;
  const key = !w ? '' : hold ? 'hold' + hold.end : rest ? 'rest' + keyOf(now) : now ? keyOf(now) : 'end';
  useEffect(() => { if (!w) location.replace('#/train'); else if (w.duo) location.replace('#/workout'); else if (!w.guide) { w.guide = true; persistActive(); } return hush; }, []);
  // A rest left over once the last set is done has nothing to lead to.
  useEffect(() => { if (w && !now && S.rest && !S.rest.hold) setRest(null); }, [!now]);
  useEffect(() => {
    // A held set ends a moment before it is ticked, so wait for the dust to settle.
    if (!w || w.held || said.current === key) return; const id = setTimeout(() => { const was = said.current; said.current = key; beat.current = ''; tell(was); }, 90); return () => clearTimeout(id);
  }, [key, w?.held]);
  const tell = was => {
    if (hold) return say(was ? 'Go' : ''); if (!now) return st.list.length && say('That is everything. Well done.');
    const x = exOf(now); if (rest) return say(`Rest, ${secsText(Math.round((rest.end - Date.now()) / 5000) * 5)}. Next, ${x.name}, ${aim(now, true)}.`);
    if (was.startsWith('rest')) return say(`${x.name}. ${aim(now, true)}. Go when you are ready.`); say(`${was ? 'Now ' : ''}${x.name}. ${placeText(now)}. ${aim(now, true)}.`);
  };
  useEffect(() => { if (!S.rest || w?.held) return; const m = left === 10 && S.rest.total >= 25 ? '10 seconds' : hold && S.rest.total >= 40 && left === Math.round(S.rest.total / 2) ? 'Halfway' : ''; if (m && beat.current !== m) { beat.current = m; say(m); } }, [left]);
  if (!w || w.duo) return null;
  const save = f => { f(); persistActive(); }, list = () => { hush(); save(() => { delete w.guide; }); location.replace('#/workout'); };
  const back = () => { const p = before(w); if (!p) return; setRest(null); if (p.passed) return save(() => { w.passed = w.passed.filter(k => k !== keyOf(p)); }); if (p.k === 'warm') return save(() => { p.p.done = false; }); tick(p.e, p.i, true); };
  const skip = () => { setRest(null); if (now) save(() => { w.passed = [...(w.passed || []), keyOf(now)]; }); };
  const did = () => { armSound(); if (now.k === 'warm') { feel.set(); return save(() => { now.p.done = true; }); } tick(now.e, now.i, true); };
  const pad = second => openSheet(() => html`<${SetPad} w=${w} e=${now.e} i=${now.i} second=${second} live />`, { label: 'Edit set', cls: 'padsheet' });
  const start = () => { armSound(); if (w.held) holdWorkout(); const t = now.k === 'warm' ? now.p.t : now.e.sets[now.i].t; setRest({ end: Date.now() + t * 1000, total: t, hold: now.k === 'warm' ? { prep: now.p.ex, name: exOf(now).name } : { id: now.e.id, i: now.i, name: exOf(now).name } }); };
  const stop = () => { const h = hold.hold, t = Math.max(1, Math.round(hold.total - (hold.end - Date.now()) / 1000)); setRest(null); holdDone(h, t); };
  const voice = S.profile.voice !== false, head = html`<header><button class="iconbtn" aria-label="Leave the workout open and go back" onClick=${() => { hush(); go('train'); }}><${Icon} n="down" /></button><span class="grow gclock"><b><${Elapsed} from=${w.start} held=${w.held} /></b></span><${BeatChip} /><button class="iconbtn" aria-label=${voice ? 'Turn the voice off' : 'Turn the voice on'} aria-pressed=${voice} onClick=${() => { hush(); saveProfile({ voice: !voice }); }}><${Icon} n=${voice ? 'voice' : 'mute'} /></button><button class="iconbtn" aria-label="See the whole workout" onClick=${list}><${Icon} n="list" /></button></header>
    <div class="gbar" role="img" aria-label=${`${st.n} of ${st.list.length} steps done`}>${st.list.map(s => html`<i class=${(s.done ? 'on' : s.passed ? 'off' : s === now ? 'at' : '') + (s.k === 'warm' ? ' w' : '')}></i>`)}</div>`;
  if (!now) return html`<main class="cook gd gend">${head}<div class="gendb"><${Icon} n="check" s="64" /><h1>That is everything</h1><p>${st.passed ? `You skipped ${many(st.passed, 'step')} along the way.` : 'Every set is ticked.'}</p></div><footer class="one"><button class="btn primary xl" onClick=${() => { hush(); finishNow(w); }}>Finish workout</button>${st.passed > 0 && html`<button class="btn" onClick=${() => save(() => { delete w.passed; })}>Do the ones I skipped</button>`}<button class="btn ghost" onClick=${list}>Add or change something</button></footer></main>`;
  const x = exOf(now), T = isTimed(now), q = now.k === 'set' ? now.e.sets[now.i] : null, secs = now.k === 'warm' ? now.p.t : q.t, cues = MOVES[moveFor(x)]?.c || [], cue = cues.length ? cues[(now.no || 1) % cues.length] : '', step = STEP[x.equip] || 2.5, load = q && !T && (q.w > 0 || kindOf(x, index().get(x.id)) === 'weight'), lift = d => save(() => now.e.sets.forEach(s => { if (!s.done && !!s.warm === !!q.warm) s.w = Math.max(0, Math.round((s.w + d * step) * 100) / 100); }));
  const lastDone = rest && st.list.filter(s => s.k === 'set' && s.done && !s.warm).at(-1), ls = lastDone && lastDone.e.sets[lastDone.i], ask = ls && ls.r > 0 && S.profile.effort !== false && !isTimed(lastDone);
  return html`<main class=${'cook gd' + (rest ? ' resting' : '') + (hold ? ' holding' : '') + (w.held ? ' isheld' : '')}>${head}
    <div class="cfig"><${Demo} x=${x} compact key=${x.id} />${now.run?.length > 1 && html`<div class="grun" aria-hidden="true">${now.run.map(e => html`<span class=${e === now.e ? 'on' : ''}><${Thumb} x=${ex(e.ex)} s="44" /></span>`)}</div>`}</div>
    <div class="ctext" role="status"><small>${rest ? `Next, ${placeText(now).toLowerCase()}` : placeText(now)}</small><h1>${x.name}</h1><p>${rest || hold && now.k === 'set' ? aim(now) : cue}</p></div>
    ${S.rest ? html`<div class="gtime" role="timer" aria-label=${`${left} seconds left`}><b>${clock(left)}</b><i style=${`transform:scaleX(${Math.min(1, Math.max(0, (S.rest.end - Date.now()) / 1000 / S.rest.total))})`}></i></div>`
    : T ? html`<div class="gtime"><b>${secs ? clock(secs) : q?.d ? aim(now) : 'Go'}</b>${now.k === 'warm' && !(secs && aim(now) === clock(secs)) && html`<span>${aim(now)}</span>`}</div>` : now.k === 'warm' ? html`<div class="gtime"><b class="w">${aim(now)}</b></div>`
    : html`<div class="gaim">${load && html`<${Stepper} v=${q.w ? kg(q.w) : '0'} unit=${x.load === 'each' ? 'kg per hand' : 'kg'} name="weight" off=${!q.w} down=${() => lift(-1)} up=${() => lift(1)} onTap=${() => pad(false)} />`}<${Stepper} v=${q.r} unit=${q.r === 1 ? 'rep' : 'reps'} name="reps" off=${q.r <= 1} down=${() => save(() => { q.r--; })} up=${() => save(() => { q.r++; })} onTap=${() => pad(true)} /></div>`}
    ${ask && html`<div class="gask"><${Left} key=${keyOf(lastDone)} s=${ls} name="Last set" live /></div>`}
    <footer class="runf">${rest ? html`<button class="btn" onClick=${() => setRest({ end: Math.max(Date.now(), rest.end - 15000), total: Math.max(1, rest.total - 15) })}>−15 s</button><button class="btn primary xl" onClick=${() => { armSound(); setRest(null); }}>Skip rest</button><button class="btn" onClick=${() => setRest({ end: rest.end + 15000, total: rest.total + 15 })}>+15 s</button>`
    : hold ? html`<span></span><button class="btn primary xl" onClick=${stop}>Stop here</button><span></span>`
    : html`<button class="btn" disabled=${!before(w)} onClick=${back}>Back</button>${w.held ? html`<button class="btn primary xl" onClick=${holdWorkout}><${Icon} n="play" />Carry on</button>` : T && secs > 0 && secs <= 900 ? html`<button class="btn primary xl" onClick=${start}><${Icon} n="play" />Start</button>` : T && !secs && !q?.d ? html`<button class="btn primary xl" onClick=${() => pad(true)}>Log it</button>` : html`<button class="btn primary xl" onClick=${did}><${Icon} n="check" />Done</button>`}<button class="btn" onClick=${skip}>Skip</button>`}</footer></main>`;
}
