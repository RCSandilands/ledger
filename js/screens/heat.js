// Saunas, steam rooms and cold water: log one, time one, and see how they add up.
import { html, useState, useEffect, useRef, useStore, Icon, Head, Sec, Seg, Fold, Line, go, toast, openSheet, closeSheet } from '../ui/kit.js';
import { WellTabs } from '../ui/areas.js';
import { S, dayLog, setDay, saveProfile, uid } from '../lib/store.js';
import { today, iso, clock, ago, fDayMonth, addDays } from '../lib/dates.js';
import { KINDS, nameOf, isHot, lasted, phase, skip, done, weeks, all, secsOf } from '../lib/heat.js';
import { native } from '../lib/native.js';
import { many } from '../lib/stats.js';
import { Bars } from '../ui/charts.js';
import { feel } from '../ui/feel.js';
import { Step } from './plan.js';
import { armSound, chime, useTick } from './timer.js';
const minsText = v => v < 1 ? '30 sec' : `${v} min`, hue = k => isHot(k) ? '#D95926' : '#3987E5', stepOf = k => isHot(k) ? 1 : .5, timeOf = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const Mark = ({ k }) => html`<span class="hmark" style=${`--h:${hue(k)}`}><${Icon} n=${KINDS[k][4]} s="22" /></span>`;
const put = (date, l) => setDay(date, { heat: l.length ? l : null });
/** Saves one, and offers the glass of water most people need after the heat. */
function log(date, x) {
  const was = dayLog(date).heat || []; put(date, [...was.filter(q => q.id !== x.id), x]); saveProfile({ heatLast: { ...S.profile.heatLast, [x.k]: Math.round(x.s / (x.n || 1) / 30) / 2 } }); feel.done();
  const g = S.profile.glass; toast(`${nameOf(x.k)} saved`, isHot(x.k) && date === today() ? { action: `Add ${g} ml water`, run: () => { setDay(date, { water: (dayLog(date).water || 0) + g }); toast('Water added'); }, ms: 8000 } : {});
}
/** Whether the phone can end the timer by itself, with Ledger shut away. */
const alone = () => !!native?.work && S.profile.wkNote !== false && !!native.canNote?.();
export const heatNow = () => S.profile?.heatOn || null;
function finish(o, now) { const { s, n } = done(o, now); saveProfile({ heatOn: null }); if (s < 20) return toast('Stopped. Too short to save.'); log(iso(new Date(o.at)), { id: uid(), k: o.k, s, n, at: o.at }); }
/** Mounted once for the whole app: sounds as each round begins and ends, and saves the session at the end. */
export function HeatWatch() {
  useStore(); const o = heatNow(); useTick(500, !!o); const was = useRef('');
  useEffect(() => { if (!o) { was.current = ''; return; } const now = Date.now(), p = phase(o, now), k = p ? `${o.k}${p.i}${p.on}` : 'end'; if (was.current === k) return; const first = !was.current; was.current = k; if (!first) { chime(); navigator.vibrate?.([200, 100, 200]); } if (!p) finish(o, now); else if (!first) saveProfile({ heatOn: { ...o } }); });
  // Only the Android app can sound with the screen off. Anywhere else the screen has to stay on.
  const stay = !!o && !alone(); useEffect(() => { if (!stay || !navigator.wakeLock) return; let lock, off = false; const get = () => document.visibilityState === 'visible' && navigator.wakeLock.request('screen').then(l => { if (off) l.release(); else lock = l; }).catch(() => {}); get(); document.addEventListener('visibilitychange', get); return () => { off = true; lock?.release(); document.removeEventListener('visibilitychange', get); }; }, [stay]);
  return null;
}
export function HeatBar() { useStore(); const o = heatNow(); useTick(500, !!o); const p = o && phase(o, Date.now()); return p && !location.hash.startsWith('#/heat') ? html`<button class="minibar" onClick=${() => go('heat')}><${Icon} n=${KINDS[o.k][4]} /><span class="grow">${p.on ? nameOf(o.k) : 'Time out'}</span><b class="num">${clock(Math.ceil((p.to - Date.now()) / 1000))}</b><${Icon} n="up" s="18" /></button>` : null; }
function Going({ o }) {
  useTick(250); const now = Date.now(), p = phase(o, now); if (!p) return null; const left = (p.to - now) / 1000, part = left / ((p.to - p.from) / 1000), C = 2 * Math.PI * 100;
  return html`<section class="hgo" style=${`--h:${p.on ? hue(o.k) : 'var(--mut)'}`}><div class="hring" role="timer" aria-label=${`${lasted(left)} left`}><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="100" /><circle class="on" cx="110" cy="110" r="100" stroke-dasharray=${C} stroke-dashoffset=${C * (1 - Math.min(1, part))} transform="rotate(-90 110 110)" /></svg><div><b>${clock(Math.ceil(left))}</b><span>${p.on ? nameOf(o.k) : 'Time out'}</span></div></div>
    <p>${p.on ? o.rounds > 1 ? `Round ${p.i} of ${o.rounds}` : isHot(o.k) ? 'Come out sooner if you feel unwell' : 'Get out sooner if you feel unwell' : `Cool off and drink some water. Round ${p.i + 1} of ${o.rounds} is next.`}</p>
    <div class="pad stack">${p.i < o.rounds || !p.on ? html`<button class="btn primary xl" onClick=${() => { armSound(); saveProfile({ heatOn: skip(o, Date.now()) }); }}>${p.on ? o.gap ? 'I’m out, start my break' : 'Start the next round' : 'I’m back in'}</button>` : ''}<button class=${'btn' + (p.i === o.rounds && p.on ? ' primary xl' : '')} onClick=${() => finish(o, Date.now())}>Finish and save</button><button class="btn ghost" onClick=${() => { const was = o; saveProfile({ heatOn: null }); toast('Timer stopped, nothing saved', { action: 'Undo', run: () => saveProfile({ heatOn: was }) }); }}>Stop without saving</button></div></section>`;
}
const KindPick = ({ k, set }) => html`<div class="hkinds" role="group" aria-label="What kind">${Object.entries(KINDS).map(([id, x]) => html`<button aria-pressed=${k === id} style=${`--h:${hue(id)}`} onClick=${() => set(id)}><${Icon} n=${x[4]} s="24" />${x[0]}</button>`)}</div>`;
const Row = ({ t, children }) => html`<div class="row"><span class="grow">${t}</span>${children}</div>`;
/** Adds one that has already happened, or changes one that is saved. */
function Edit({ x, k: k0, date: d0 }) {
  const [k, setK] = useState(x?.k || k0 || 'sauna'), last = q => S.profile.heatLast?.[q] || KINDS[q][2], [m, setM] = useState(x ? Math.round(x.s / (x.n || 1) / 30) / 2 : last(k)), [n, setN] = useState(x?.n || 1), [c, setC] = useState(x?.c ?? null), [date, setDate] = useState(x?.date || d0 || today()), [note, setNote] = useState(x?.note || ''), T = KINDS[k][6];
  // Someone who only came to change the note keeps the exact time the timer measured.
  const same = x && x.k === k && (x.n || 1) === n && Math.round(x.s / (x.n || 1) / 30) / 2 === m, save = () => closeSheet(() => { if (x && x.date !== date) put(x.date, (dayLog(x.date).heat || []).filter(q => q.id !== x.id)); log(date, { id: x?.id || uid(), k, s: same ? x.s : Math.round(m * 60) * n, n, ...(c != null && { c }), ...(note.trim() && { note: note.trim() }), ...(x?.hr && { hr: x.hr }), at: x?.date === date ? x.at : date === today() ? Date.now() : new Date(date + 'T18:00').getTime() }); });
  return html`<div class="flushsheet"><div class="pad"><h2>${x ? 'Change this session' : 'Log a session'}</h2></div><${KindPick} k=${k} set=${q => { setK(q); setM(last(q)); setC(null); }} />
    <${Row} t="Each round"><${Step} v=${m} min=${.5} max=${KINDS[k][3] * 2} step=${stepOf(k)} show=${minsText(m)} label="time" on=${setM} /></${Row}><${Row} t="Rounds"><${Step} v=${n} min=${1} max=${8} label="rounds" on=${setN} /></${Row}>
    <${Row} t="Temperature">${c == null ? html`<button class="btn sm" onClick=${() => setC(KINDS[k][5])}>Add</button>` : html`<${Step} v=${c} min=${T[0]} max=${T[1]} step=${T[1] > 60 ? 5 : 1} show=${`${c}°C`} label="temperature" on=${setC} />`}</${Row}>
    <div class="pad"><label class="field"><span>Date</span><input type="date" max=${today()} value=${date} onChange=${e => e.target.value && e.target.value <= today() && setDate(e.target.value)} /></label><label class="field"><span>Note, if you like</span><input maxlength="120" value=${note} onInput=${e => setNote(e.target.value)} /></label><p class="mut">${`${lasted(Math.round(m * 60) * n)} in all`}</p>
      <div class="stack"><button class="btn primary" onClick=${save}>Save</button>${x && html`<button class="btn ghost" onClick=${() => closeSheet(() => { const l = dayLog(x.date).heat || []; put(x.date, l.filter(q => q.id !== x.id)); toast('Removed', { action: 'Undo', run: () => put(x.date, l) }); })}>Remove</button>`}</div></div></div>`;
}
export const logHeat = (k, date) => openSheet(() => html`<${Edit} k=${k} date=${date} />`, { label: 'Log a session' });
const edit = x => openSheet(() => html`<${Edit} x=${x} />`, { label: 'Change this session' });
function Start({ kind }) {
  const h = S.profile.heat || {}, [k, setK] = useState(KINDS[kind] ? kind : KINDS[h.k] ? h.k : 'sauna'), [m, setM] = useState((h.k === k && h.m) || S.profile.heatLast?.[k] || KINDS[k][2]), [n, setN] = useState(h.n || 1), [g, setG] = useState(h.g ?? 5), hot = isHot(k);
  const begin = () => { armSound(); saveProfile({ heat: { k, m, n, g }, heatOn: { k, at: Date.now(), secs: Math.round(m * 60), rounds: n, gap: n > 1 ? g * 60 : 0 } }); scrollTo({ top: 0 }); };
  return html`<${KindPick} k=${k} set=${q => { setK(q); setM(S.profile.heatLast?.[q] || KINDS[q][2]); }} />
    <${Row} t=${n > 1 ? 'Each round' : 'How long'}><${Step} v=${m} min=${.5} max=${KINDS[k][3]} step=${stepOf(k)} show=${minsText(m)} label="time" on=${setM} /></${Row}><${Row} t="Rounds"><${Step} v=${n} min=${1} max=${6} label="rounds" on=${setN} /></${Row}>${n > 1 && html`<${Row} t="Break between rounds"><${Step} v=${g} min=${0} max=${30} show=${g ? `${g} min` : 'None'} label="break" on=${setG} /></${Row}>`}
    ${hot && m > 20 && html`<p class="note pad-x">Many UK gyms and pools ask you to stay no longer than 20 minutes at a time.</p>`}
    <div class="pad stack"><button class="btn primary xl" onClick=${begin}><${Icon} n="play" s="20" />Start the timer</button><button class="btn" onClick=${() => logHeat(k)}><${Icon} n="check" s="20" />I’ve already been, log it</button></div><p class="note pad-x">${hot ? 'Heat and steam can damage a phone or watch, so leave them outside. Logging it afterwards takes a few seconds.' : alone() ? 'Leave your phone where you can hear it. It sounds when your time is up, even when locked.' : 'Leave Ledger open where you can hear it. The screen stays on, as the sound only plays while it is.'}</p>`;
}
const SAFE = [['Come out straight away if you feel dizzy, sick or faint, and sit down somewhere cooler.', 1], ['Drink water before and after. Steam dries you out too, even though your skin stays wet.', 1], ['Leave it for another day if you have been drinking alcohol, have just eaten a big meal or feel unwell.', 1], ['If you are pregnant, or have a heart condition, high or low blood pressure, diabetes or epilepsy, ask your GP or midwife first. The same goes for medicine that affects your blood pressure or how you sweat.', 1], ['Get into cold water slowly and keep your head out. The first minute can make you gasp and your heart race, which is dangerous for some people with a heart condition.', 0], ['Never do a cold plunge alone, and warm up slowly afterwards with dry clothes and a warm drink.', 0]];
export function Heat({ kind }) {
  useStore(); const o = heatNow(), now = today(), l = all(S.days), w = weeks(S.days, now), cur = w.at(-1), [more, setMore] = useState(false), cold = w.some(x => x.cold), hot = w.some(x => x.hot), [side, setSide] = useState(null), at = side || (hot || !cold ? 'hot' : 'cold');
  return html`<main><${Head} title="Sauna and steam" sub="And cold water" back="wellbeing" /><${WellTabs} at="heat" />${o ? html`<${Going} o=${o} />` : html`<${Start} kind=${kind} />`}
    ${l.length > 0 && html`<${Sec} title="This week"><div class="pad-x facts2">${[[cur.n, cur.n === 1 ? 'Session' : 'Sessions'], ...(hot ? [[cur.hot ? lasted(cur.hot) : 'None', 'In the heat']] : []), ...(cold ? [[cur.cold ? lasted(cur.cold) : 'None', 'In the cold']] : [])].map(([v, t]) => html`<div><b>${v}</b><small>${t}</small></div>`)}</div></${Sec}>
      <${Sec} title="Last eight weeks"><div class="pad-x">${hot && cold && html`<${Seg} label="Which" value=${at} onChange=${setSide} options=${[['hot', 'Heat'], ['cold', 'Cold']]} />`}<${Bars} rows=${w.map(x => ({ v: Math.round(x[at] / 6) / 10, label: `Week of ${fDayMonth(x.from)}`, x: fDayMonth(x.from) }))} label=${at === 'hot' ? 'Minutes in the heat each week' : 'Minutes in the cold each week'} unit=" min" /></div></${Sec}>
      <${Sec} title="Your sessions"><div class="blk hlist">${l.slice(0, more ? 200 : 6).map(x => html`<button class="src conn" key=${x.id} onClick=${() => edit(x)}><${Mark} k=${x.k} /><span class="grow"><b>${nameOf(x.k)}</b><small>${`${lasted(x.s)}${x.n > 1 ? ` over ${many(x.n, 'round')}` : ''}${x.c != null ? `, ${x.c}°C` : ''}${x.hr ? `, heart rate up to ${x.hr}` : ''}${x.note ? `. ${x.note}` : ''}`}</small></span><small class="mut">${ago(x.date)}</small></button>`)}</div>${l.length > 6 && !more && html`<div class="pad-x"><button class="link" onClick=${() => setMore(true)}>Show ${Math.min(200, l.length)}</button></div>`}</${Sec}>`}
    <${Fold} title="Staying safe" sub="Worth reading before your first one"><div class="pad-x"><ul class="news">${SAFE.map(([t]) => html`<li>${t}</li>`)}</ul><p class="mut">General advice, not medical advice. Follow the rules where you go.</p></div></${Fold}><div class="pad"></div></main>`;
}
