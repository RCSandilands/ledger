// Recording a run, ride, walk or hike with the phone's GPS.
import { html, useState, useEffect, useRef, useStore, Icon, Head, Seg, Toggle, go, toast, confirmSheet } from '../ui/kit.js';
import { S, uid, saveWorkout, saveProfile, saveExercise, ex, exMap } from '../lib/store.js';
import { clock, today } from '../lib/dates.js';
import { G, listenGps, elapsed, canRecord, background, begin, pause, resume, quitGps, warmUp, coolDown, whenKm, whenBack, wake, signal } from '../lib/recorder.js';
import { KINDS, speedNow, tripWorkout, partOfDay, toGoal } from '../lib/trip.js';
import { liveMap } from '../ui/map.js';
import { armSound, useTick } from './timer.js';
import { BeatChip } from './beat.js';
const mins = s => { const m = Math.round(s / 60); return m < 1 ? 'less than a minute' : m === 1 ? 'a minute' : `${m} minutes`; };
const say = t => { if (S.profile.kmVoice === false) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; speechSynthesis.speak(u); } catch { /* This phone does not speak. */ } };
whenBack(away => toast(S.gps?.at ? `Your phone stopped Ledger for ${mins(away)}. It joins the gap with a straight line.` : 'Your recording is still here.', { ms: 6000 }));
export function useGps() { const [, f] = useState(0); useEffect(() => listenGps(() => f(n => n + 1)), []); return G; }
/** Mounted for the whole app: speaks each kilometre in a browser, keeps the screen on there, and keeps in step with a guided run. */
export function GpsWatch() {
  useStore(); const g = S.gps;
  useEffect(() => { whenKm(t => { if (background || S.gps?.guide) return; navigator.vibrate?.(200); say(t); }); wake(); }, []);
  const hold = !!g?.at && !background; useEffect(() => { if (!hold || !navigator.wakeLock) return; let lock, off = false; const get = () => document.visibilityState === 'visible' && navigator.wakeLock.request('screen').then(l => { if (off) l.release(); else lock = l; }).catch(() => {}); get(); document.addEventListener('visibilitychange', get); return () => { off = true; lock?.release(); document.removeEventListener('visibilitychange', get); }; }, [hold]);
  return null;
}
export const REFUSED = { no: background ? 'Ledger is not allowed to use your location. Allow it in your phone’s settings, under Apps, Ledger, Permissions, Location.' : 'Ledger is not allowed to use your location. On an iPhone, open Settings, then Privacy & Security, Location Services, Safari Websites, and choose While Using. On other phones, look in your browser’s site settings.', rough: 'Ledger only has your rough location, which is too vague to measure a run. In your phone’s settings, under Apps, Ledger, Permissions, Location, switch on Use precise location.', off: 'Location is switched off on this phone. Swipe down from the top of the screen and switch it on, then press Start again.' };
const PICK = [['run', 'Run'], ['ride', 'Ride'], ['walk', 'Walk'], ['hike', 'Hike']], pace = kmh => kmh > 1.5 ? clock(Math.round(3600 / kmh)) : '–';
const Dots = ({ is, ac }) => html`<i class=${'gpsd ' + (is === 'on' ? ac <= 12 ? 'good' : 'fair' : ['weak', 'wait'].includes(is) ? 'poor' : 'bad')} aria-hidden="true"><b></b><b></b><b></b></i>`;
const Signal = () => { const g = useGps(), t = signal(); return t ? html`<p class="gpss" role="status"><${Dots} is=${g.is} ac=${g.ac} />${t}</p>` : null; };
function Start() {
  const g = useGps(), kind = S.profile.gpsKind || 'run', [busy, setBusy] = useState(false), bad = g.why ? REFUSED[g.why] || REFUSED.off : '';
  useEffect(() => { warmUp(); return coolDown; }, []);
  const start = async () => { armSound(); if (!background && S.profile.kmVoice !== false) { try { speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); } catch { /* It stays quiet. */ } } setBusy(true); await begin(uid(), kind, { voice: S.profile.kmVoice !== false, goal: S.profile.gpsGoal?.[kind] || 0 }); setBusy(false); };
  if (!canRecord) return html`<main><${Head} back="train" title="Record with GPS" /><div class="pad"><p>Claude’s page does not let Ledger see where you are, so it cannot measure a run from here.</p><p>Use the Ledger app for Android, or open Ledger from its own web address and add it to your Home Screen. Both can record.</p></div></main>`;
  return html`<main><${Head} back="train" title="Record with GPS" sub="Distance, pace and your route" /><div class="pad-x"><${Seg} label="What are you doing?" value=${kind} onChange=${gpsKind => saveProfile({ gpsKind })} options=${PICK} /></div>
    <div class="pad recgo"><button class="recb" disabled=${busy} onClick=${start}><b>${busy ? 'Starting' : 'Start'}</b><small>${KINDS[kind][0].toLowerCase()}</small></button>${!bad && html`<${Signal} />`}${!g.is && !bad && html`<p class="gpss">${background ? 'Android asks to use your location when you press Start' : 'Your phone asks to use your location when you press Start'}</p>`}${bad && html`<p class="recbad" role="alert">${bad}</p>`}</div>
    <${Goal} key=${kind} kind=${kind} />
    <${Toggle} label=${kind === 'ride' ? 'Speak every 5 kilometres' : 'Speak each kilometre'} sub=${`${kind === 'ride' ? 'Your average speed' : 'Your time for it'}${background ? ', over your music' : ''}`} on=${S.profile.kmVoice !== false} onChange=${kmVoice => saveProfile({ kmVoice })} />
    <p class="note pad">${background ? 'You can lock your phone and put it away. Ledger keeps recording, and shows a notification while it does.' : html`<b>Keep Ledger open with the screen on.</b> Phones stop web apps when the screen locks. Ledger keeps the screen from locking by itself, and has a pocket mode so nothing gets pressed by accident.`}</p><p class="note pad-x">Ledger only listens to your location while this page is open or a recording is under way. The route stays on this phone.</p></main>`;
}
const FAR = { run: [3, 5, 10], ride: [10, 20, 40], walk: [3, 5, 10], hike: [5, 10, 15] };
/** A distance to aim for. Remembered for each kind. */
function Goal({ kind }) {
  const now = S.profile.gpsGoal?.[kind] || 0, [other, setOther] = useState(now > 0 && !FAR[kind].includes(now)), [text, setText] = useState(other ? String(now) : ''), set = v => saveProfile({ gpsGoal: { ...S.profile.gpsGoal, [kind]: v } });
  return html`<div class="field pad-x recgoal"><span id="aim">Distance to aim for</span><div class="chips flush" role="group" aria-labelledby="aim">${[[0, 'None'], ...FAR[kind].map(k => [k, `${k} km`])].map(([v, t]) => html`<button aria-pressed=${!other && now === v} onClick=${() => { setOther(false); set(v); }}>${t}</button>`)}<button aria-pressed=${other} onClick=${() => { setOther(true); set(parseFloat(text) || 0); }}>Other</button></div>${other && html`<label class="unit"><input inputmode="decimal" maxlength="5" value=${text} aria-label="Distance in kilometres" placeholder="21.1" onInput=${e => { const q = e.target.value.replace(',', '.').replace(/[^\d.]/g, ''); setText(q); set(Math.min(300, Math.max(0, Math.round((parseFloat(q) || 0) * 10) / 10))); }} /><span>km</span></label>`}</div>`;
}
/** Where you are now, on the streets if they can be had. */
function LiveMap() {
  const box = useRef(), map = useRef(), [is, setIs] = useState('wait'), g = useGps(), on = S.profile.maps !== false, first = !!g.here, l = g.trip?.last || g.here;
  useEffect(() => { if (!on || !first) return; let live = true; const host = document.createElement('div'); host.className = 'mhost'; box.current.append(host); liveMap(host, G.here).then(m => { if (!live) return m.stop(); map.current = m; m.line(G.pts); m.at(G.here); setIs('on'); }, () => { host.remove(); if (live) setIs('no'); }); return () => { live = false; map.current?.stop(); map.current = null; host.remove(); }; }, [on, first]);
  useEffect(() => { if (document.visibilityState === 'visible') map.current?.line(G.pts); }, [g.pts.length]); useEffect(() => { if (document.visibilityState === 'visible') map.current?.at(G.here); }, [g.here?.la, g.here?.lo]);
  return html`<div class="rmap live" ref=${box}>${is !== 'on' && html`<${Trace} pts=${g.pts} here=${l} />`}${on && first && is === 'wait' && html`<p class="mload"><span class="spin"></span>Loading the map</p>`}</div>${is === 'on' && html`<p class="mcred pad-x">Map: OpenFreeMap © OpenMapTiles, data from OpenStreetMap</p>`}`;
}
/** The bare line, for when there is no signal for a map. */
function Trace({ pts, here }) {
  if (!here || pts.length < 2) return html`<div class="rbare"><span class="mut">${here ? 'Your route appears here' : 'Waiting for GPS'}</span></div>`;
  const step = Math.ceil(pts.length / 400), l = pts.filter((_, i) => i % step === 0 || i === pts.length - 1), c = Math.cos(l[0].la * Math.PI / 180), xs = l.map(p => p.lo * c), ys = l.map(p => -p.la), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, k = 260 / Math.max(w, h, 1e-4), X = i => 20 + (xs[i] - x0) * k + (260 - w * k) / 2, Y = i => 20 + (ys[i] - y0) * k + (260 - h * k) / 2, n = l.length - 1;
  return html`<div class="rbare"><svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="Your route so far"><path d=${l.map((p, i) => `${i && !p.b ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(i).toFixed(1)}`).join('')} fill="none" stroke="var(--act)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /><circle cx=${X(n)} cy=${Y(n)} r="8" fill="var(--act)" stroke="var(--bg)" stroke-width="3" /></svg></div>`;
}
const Big = ({ v, u, n }) => html`<div><b class="num">${v}</b><span>${u ? `${n}, ${u}` : n}</span></div>`;
/** A black screen with the figures on it, for a phone that has to stay awake in a pocket. */
function Pocket({ off }) {
  const g = useGps(), [held, setHeld] = useState(false), t = useRef(); useTick(1000); const down = () => { setHeld(true); t.current = setTimeout(off, 900); }, up = () => { setHeld(false); clearTimeout(t.current); }; useEffect(() => up, []);
  return html`<div class="pocket" role="dialog" aria-label="Pocket mode"><div><b class="num">${(g.trip.d / 1000).toFixed(2)}</b><span>km</span><b class="num">${clock(elapsed())}</b></div><button class=${held ? 'held' : ''} onPointerDown=${down} onPointerUp=${up} onPointerLeave=${up} onPointerCancel=${up} onContextMenu=${e => e.preventDefault()} onKeyDown=${e => e.key === 'Enter' && off()}><i></i><span>Hold to unlock</span></button></div>`;
}
function Aim({ p, goal }) {
  const { left, part, all } = toGoal(p, goal); return html`<div class="recaim"><span class="abar" role="progressbar" aria-label=${`Progress to ${goal} km`} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(part * 100)}><i style=${`transform:scaleX(${part.toFixed(3)})`}></i></span><p>${left ? html`<b>${left < 1000 ? `${Math.ceil(left / 10) * 10} m` : `${(left / 1000).toFixed(1)} km`} to go</b>${all ? html`<span>${`${goal} km in about ${clock(Math.round(all))}`}</span>` : ''}` : html`<b>${`${goal} km done`}</b><span>Carry on, or finish when you like</span>`}</p></div>`;
}
function Under() {
  const g = useGps(), r = S.gps, [end, setEnd] = useState(false), [pocket, setPocket] = useState(false); useTick(500, !!r.at); const t = elapsed(r), p = g.trip, ride = r.kind === 'ride';
  if (!p) return html`<div class="empty"><h2>Opening your recording</h2></div>`; if (end) return html`<${Finish} back=${() => { setEnd(false); resume(); }} />`; if (pocket) return html`<${Pocket} off=${() => setPocket(false)} />`;
  const now = r.at ? speedNow(p, Date.now()) : 0, avg = p.m > 20 && p.d > 50 ? p.d / p.m * 3.6 : 0, last = p.laps.at(-1), bad = ['no', 'off', 'none', 'weak', 'wait', 'rough'].includes(g.is);
  return html`<main class="cook recl"><header><b class="grow">${KINDS[r.kind][0]}${r.at ? '' : ', paused'}</b><${BeatChip} /><button class="iconbtn" aria-label="Leave it recording and go back" onClick=${() => go('train')}><${Icon} n="down" /></button></header>
    <${LiveMap} />${bad && r.at && html`<${Signal} />`}
    <div class="recn"><div class="recd"><b class="num">${(p.d / 1000).toFixed(2)}</b><span>km</span></div><div class="recs"><${Big} v=${clock(t)} n="Time" /><${Big} v=${ride ? now ? now.toFixed(1) : '–' : pace(now)} u=${ride ? 'km/h' : '/km'} n="Now" /><${Big} v=${ride ? avg ? avg.toFixed(1) : '–' : pace(avg)} u=${ride ? 'km/h' : '/km'} n="Average" /></div>
      ${r.goal > 0 && html`<${Aim} p=${p} goal=${r.goal} />`}<p class="recl1">${last ? `Kilometre ${p.laps.length} took ${clock(last)}${p.laps.length > 1 ? `, your fastest is ${clock(Math.min(...p.laps))}` : ''}` : `${Math.max(0, 1000 - Math.round(p.d / 10) * 10)} m to your first kilometre`}</p></div>
    <footer class="runf"><button class="btn" onClick=${() => { pause(); setEnd(true); }}>Finish</button><button class="btn primary xl" onClick=${() => r.at ? pause() : resume()}><${Icon} n=${r.at ? 'pause' : 'play'} />${r.at ? 'Pause' : 'Resume'}</button><button class="btn" onClick=${() => setPocket(true)}>Pocket</button></footer></main>`;
}
function Finish({ back }) {
  const g = useGps(), r = S.gps, [kind, setKind] = useState(r.kind), [note, setNote] = useState(''), p = g.trip, all = elapsed(r), km = p.d / 1000, ok = all >= 60 || p.d >= 200, start = new Date(r.start), [name, setName] = useState(null), title = name ?? `${partOfDay(start)} ${KINDS[kind][0].toLowerCase()}`;
  const [end] = useState(Date.now()), save = () => { const w = { ...tripWorkout(r, p, g.pts, { id: uid(), kind, secs: all, note: note.trim(), end }), ...(title.trim() && { name: title.trim() }) }, x = w.entries[0].ex; if (!exMap().get(x)) saveExercise(ex(x)); saveProfile({ sinceBackup: (S.profile.sinceBackup || 0) + 1 }); saveWorkout(w); location.replace('#/done/' + w.id); quitGps(); };
  return html`<main class="cook runend"><header><b class="grow">Finished</b></header><div class="pad"><h1>${km.toFixed(2)} km</h1><div class="recs left"><${Big} v=${clock(p.m || all)} n="Moving" /><${Big} v=${clock(all)} n="In all" /><${Big} v=${p.m > 20 && p.d > 50 ? kind === 'ride' ? (km / p.m * 3600).toFixed(1) : clock(p.m / km) : '–'} u=${kind === 'ride' ? 'km/h' : '/km'} n="Average" /></div>
      ${p.gap > 100 && html`<p class="note flush">${`About ${p.gap < 1000 ? `${Math.round(p.gap / 50) * 50} m` : `${(p.gap / 1000).toFixed(1)} km`} of this is a straight line between two points, because the signal was lost${background ? '' : ' or Ledger was not on the screen'}.`}</p>`}
      <label class="field"><span>Name</span><input maxlength="60" value=${title} onInput=${e => setName(e.target.value)} /></label><div class="field"><span>What was it?</span><${Seg} label="What was it?" value=${kind} onChange=${setKind} options=${PICK} /></div><label class="field"><span>How did it feel?</span><textarea rows="2" maxlength="300" value=${note} onInput=${e => setNote(e.target.value)}></textarea></label>${!ok && html`<p class="note flush">There is not enough here to save yet. It needs a minute, or 200 metres.</p>`}</div>
    <footer class="fin"><button class="btn primary xl" disabled=${!ok} onClick=${save}>Save</button><button class="btn" onClick=${back}>Keep going</button><button class="btn ghost" onClick=${() => confirmSheet({ title: 'Discard this recording?', body: 'The distance and the route will not be saved.', yes: 'Discard', run: () => { quitGps(); go('train'); } })}>Discard</button></footer></main>`;
}
export function Record() { useStore(); return S.gps && !S.gps.guide ? html`<${Under} />` : S.gps ? html`<div class="empty"><h2>A guided run is recording</h2><p>Finish that one first.</p><button class="btn primary" onClick=${() => go('running')}>Go to it</button></div>` : html`<${Start} />`; }
export function RecBar() { useStore(); const g = useGps(), r = S.gps; useTick(1000, !!r?.at); if (!r || r.guide || !g.trip) return null; return html`<button class="minibar" onClick=${() => go('record')}><${Icon} n="shoe" /><span class="grow">${r.at ? `${KINDS[r.kind][0]}, ${(g.trip.d / 1000).toFixed(2)} km` : `${KINDS[r.kind][0]} paused`}</span><b class="num">${clock(elapsed(r))}</b><${Icon} n="up" s="18" /></button>`; }
/** The way in, on Train. */
export const RecordCard = () => html`<button class="card linkcard" onClick=${() => go('record')}><span class="grow"><h2>${S.gps && !S.gps.guide ? 'Back to your recording' : 'Record a run or ride'}</h2><span class="mut">Distance, pace and a map of where you went</span></span><${Icon} n="next" /></button>`;
