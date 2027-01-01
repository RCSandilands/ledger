// Widgets on the phone's home screen, and Ledger on a Galaxy Watch. Both belong to the Android app.
import { html, useState, useEffect, useRef, Icon, Sec, Fold, toast, go, useStore, openSheet, closeSheet } from '../ui/kit.js';
import { S, ex, exMap, saveProfile, saveEat, setDay, saveWorkout, deleteWorkout } from '../lib/store.js';
import { native } from '../lib/native.js';
import { today, addDays, fLong, fWeekday, ago } from '../lib/dates.js';
import { widgets, taps, QUICK, quickOf, countTo } from '../lib/widget.js';
import { measured, trim } from '../lib/spot.js';
import { added, eatenOn, didOn, markOf } from '../lib/wristlog.js';
import { recipeFood } from '../lib/eat.js';
import { slim } from '../lib/food.js';
import { fromWatch, settle, forWatch, fromGym } from '../lib/wrist.js';
import { nameOf, lasted } from '../lib/heat.js';
import { weekOf } from '../lib/week.js';
import { classOn } from '../lib/classes.js';
import { sess } from '../lib/events.js';
import { dayEntries } from './plan.js';
import { muscleSets, setText, kindOf } from '../lib/stats.js';
import { recipeBook } from '../lib/foods.js';
import { facing } from '../lib/guide.js';
import { tick, timedSet } from './workout.js';
import { persistActive, setRest, saveBodyweight, dayLog, index, newEntry, uid, setEaten } from '../lib/store.js';
import { WatchHelp } from './howto.js';
import { SendWatch, FitWatch, canSend } from './send.js';
import { fitState } from '../lib/sendwatch.js';
import { MUSCLES } from '../lib/muscles.js';
import { targetFor } from './daytarget.js';
import { workoutTitle } from './common.js';
import { paintMap } from './share.js';
import { glance } from './goals.js';
import { settleFelt } from '../lib/felt.js';
let map = '', mapKey = '', lastBook = null;
/** What to send now, as text. The body map is only drawn again when it would look different. */
export async function widgetText() {
  const now = today(), css = getComputedStyle(document.documentElement), accent = css.getPropertyValue('--ac').trim(), light = document.documentElement.dataset.mode === 'light', ms = muscleSets(S.workouts, exMap(), addDays(now, -6), now), top = Object.entries(ms).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => MUSCLES[k]);
  const key = JSON.stringify([ms, accent, light, S.profile.figure]); if (key !== mapKey) { map = top.length ? await paintMap(ms) : ''; mapKey = key; }
  const book = S.eat?.days || S.eat?.picks?.length ? await recipeBook().catch(() => null) : null; lastBook = book;
  return JSON.stringify({ ...widgets(S, now, { title: workoutTitle, target: targetFor(now), accent, light, muscles: top, book, goals: glance(), name: id => ex(id).name, say: setText, gym: gymFor(now), lifts: liftsFor(now) }), pics: { map } });
}
const how = () => ({ get: ex, rest: S.profile.rest, timed: (s, x) => timedSet(s, kindOf(x, index().get(x.id))) });
/** Gym sessions the watch can run without the phone: what the plan has in the next week, then routines, then the last few done. */
function gymFor(now) {
  const out = [], o = how(), add = (...a) => { const g = forWatch(...a); if (g && !out.some(x => x.name === g.name && x.items.length === g.items.length)) out.push(g); }; try {
    for (let i = 0; i < 7 && out.length < 2; i++) { const date = addDays(now, i); for (const x of weekOf(S, date, now)[0].due) { const p = S.plans.find(q => q.id === x.pid); if (!p?.days || p.kind === 'run' || classOn(p.days[x.d], x.w) || p.kind === 'event' && sess(p, x.w, x.d).kind !== 'lift' || out.length > 1) continue; add(`p-${x.w}-${x.d}`, x.name, i ? `Planned for ${fWeekday(date)}` : 'Planned today', dayEntries(p, x.w, x.d).entries, o, { id: p.id, w: x.w, d: x.d }); } }
    for (const r of S.routines.slice(0, 5)) add(`r-${r.id}`, r.name, 'Your routine', r.items.map(i => newEntry(i.ex, i.sets, i.reps)), o);
    for (const w of S.workouts.filter(w => !w.cls && !w.run && w.entries.some(e => e.sets.some(s => s.r))).slice(0, 3)) add(`w-${w.id}`, workoutTitle(w), `Done ${ago(w.date, now).toLowerCase()}`, w.entries, o);
  } catch (e) { console.error('Watch sessions', e); } return out.slice(0, 8);
}
/** The lifts done most in the last half year, each with what was lifted last, for adding to a session on the watch. */
function liftsFor(now) {
  const from = addDays(now, -183), n = new Map(); for (const w of S.workouts) { if (w.date < from) break; for (const e of w.entries) if (e.sets.some(s => s.r)) { const x = n.get(e.ex) || { c: 0, e }; x.c++; n.set(e.ex, x); } }
  const l = [...n.values()].sort((a, b) => b.c - a.c).slice(0, 40).map(x => x.e); return forWatch('l', '', '', l, how(), null, 40)?.items.map(({ p, ...x }) => ({ ...x, s: [x.s.filter(s => !s[4]).at(-1) || x.s.at(-1)] })) || [];
}
/** Readings taken on the watch. A scan counts as typed in, so nothing that arrives by itself later writes over it. */
function takeReadings(l) {
  const { scans, spots, ecg } = measured(l, today()); if (!scans.length && !spots.length && !ecg.length) return;
  for (const { date, kg, v } of scans) { if (kg) saveBodyweight([...S.bodyweight.filter(b => b.date !== date), { date, v: kg }]); setDay(date, { ...v, own: [...new Set([...(dayLog(date).own || []), ...Object.keys(v)])] }); }
  for (const { date, ...x } of spots) setDay(date, { spot: [...(dayLog(date).spot || []).filter(o => o.at !== x.at), x].slice(-24) });
  for (const { date, ...x } of ecg) setDay(date, { ecg: [...(dayLog(date).ecg || []).filter(o => o.at !== x.at), x] }); for (const [d, k] of trim(S.days)) setDay(d, { ecg: k });
  if (!S.active && !S.run) toast(scans.length ? 'Your body scan is here from your watch' : ecg.length ? 'Your ECG trace is here from your watch' : 'Your reading is here from your watch', { action: 'See it', run: () => go(scans.length ? 'body' : 'ready'), ms: 8000 });
}
/** Food, workouts done and spoken meals added on the watch. */
function takeAdded({ eat, eatOff, did, didOff, said }) {
  const put = book => { const by = new Map(); for (const x of eat) { const l = eatenOn(x, S, id => { const [m, ...r] = id.split(':'), rid = r.join(':'), e = S.eat, at = e?.days ? Math.round((Date.parse(x.date) - Date.parse(e.start)) / 864e5) : -1, y = e?.days?.[at]?.find(y => y.slot === m && (y.r === rid || y.f?.id === rid)); if (y?.f) return { f: y.f, g: y.g }; const rec = book?.map.get(rid); return rec ? { f: slim(recipeFood(rec)), g: (y?.x || 1) * 100 } : null; }); if (l.length) by.set(x.date, [...(by.get(x.date) || []), ...l]); }
    for (const [d, l] of by) { const was = S.diary[d]?.items || [], had = new Set(was.map(i => i.id)), more = l.filter(i => !had.has(i.id)); if (more.length) setEaten(d, [...was, ...more]); } };
  for (const x of eatOff) { const was = S.diary[x.date]?.items || [], k = markOf(x.at), l = was.filter(i => !String(i.id).startsWith(k)); if (l.length < was.length) setEaten(x.date, l); }
  if (eat.some(x => x.id.startsWith('e:')) && !lastBook) recipeBook().then(put, () => put(null)); else if (eat.length) put(lastBook);
  for (const x of didOff) if (S.workouts.some(w => w.id === 'wd-' + Math.round(x.at))) deleteWorkout('wd-' + Math.round(x.at));
  for (const x of did) { const w = didOn(x); if (S.workouts.some(o => o.id === w.id)) continue; saveWorkout(w); if (!S.active) toast(`${w.name || 'Your workout'} is here from your watch`, { action: 'See it', run: () => go('workout/' + w.id), ms: 8000 }); }
  if (said.length) { const was = S.profile.said || []; saveProfile({ said: [...was, ...said.filter(x => !was.some(y => y.at === x.at))].slice(-12) }); if (!S.active) toast('You told your watch what you ate', { action: 'Add it', run: () => go('food'), ms: 8000 }); }
}
/** Brings in water and habits tapped while Ledger was closed. */
export function takeTaps() {
  if (!native?.pending || !S.ready || !S.profile) return false; let l; try { l = JSON.parse(native.pending() || '[]'); } catch { return false; } if (!l.length) return false;
  const { water, ticks, shop, moves, caf, heat, kgs, gyms, moods, felt } = taps(l, today(), S.active?.start); for (const [d, ml] of water) setDay(d, { water: Math.max(0, (S.days[d]?.water || 0) + ml) });
  takeReadings(l); takeAdded(added(l, today()));
  for (const [d, x, off] of caf) { const was = dayLog(d).caf || [], i = off ? was.findLastIndex(y => y.k === x.k && y.at === x.at) : -1; if (!off) setDay(d, { caf: [...was, { id: uid(), ...x }] }); else if (i >= 0) setDay(d, { caf: was.length > 1 ? was.filter((_, j) => j !== i) : null }); }
  for (const [d, x] of heat) { const was = dayLog(d).heat || []; if (was.some(y => y.at === x.at)) continue; setDay(d, { heat: [...was, { id: uid(), ...x }] }); saveProfile({ heatLast: { ...S.profile.heatLast, [x.k]: Math.round(x.s / x.n / 30) / 2 } }); if (!S.active) toast(`${nameOf(x.k)}, ${lasted(x.s)}, is here from your watch`, { action: 'See it', run: () => go('heat'), ms: 8000 }); }
  for (const [d, kg] of kgs) saveBodyweight([...S.bodyweight.filter(b => b.date !== d), { date: d, v: kg }]);
  for (const j of gyms) { const g = fromGym(j, S); if (!g) continue; saveWorkout(g.w); g.drop.forEach(deleteWorkout); toast(`${g.w.name || 'Your workout'} is here from your watch`, { action: 'See it', run: () => go('workout/' + g.w.id), ms: 8000 }); }
  for (const [d, v] of moods) setDay(d, { mood: v || null }); if (felt.length) saveProfile({ feltWait: [...(S.profile.feltWait || []), ...felt].slice(-40) }); rated();
  if (shop.length && S.eat) { const t = { ...S.eat.ticks }; for (const [k, on] of shop) if (on) t[k] = 1; else delete t[k]; saveEat({ ...S.eat, ticks: t }); }
  // Sets finished on the watch or the lock screen, and the rest between them, in the order they were tapped. Whatever is next in the workout is the one they were showing.
  for (const m of moves.slice(0, 12)) { if (!S.active || S.active.duo) break; if (m !== 'set') { const r = S.rest; if (r) setRest(m && r.end > Date.now() ? { ...r, end: r.end + m * 1000, total: r.total + m } : null); continue; } const n = facing(S.active).now; if (!n) break; if (n.k === 'warm') { n.p.done = true; persistActive(); } else tick(n.e, n.i, true); }
  const r = S.profile.challenge; if (r && ticks.length) { const all = { ...r.ticks }; for (const [d, h, on] of ticks) all[d] = { ...all[d], [h]: on }; saveProfile({ challenge: { ...r, ticks: all } }); }
  return true;
}
/** How hard a workout was, said on the watch. It may get here before the workout does, and waits until then. */
function rated() { const l = S.profile.feltWait; if (!l?.length) return; const r = settleFelt(l, S.workouts, today()); r.put.forEach(saveWorkout); if (r.wait.length !== l.length) saveProfile({ feltWait: r.wait.length ? r.wait : null }); }
let taking = false;
/** Brings in what the watch recorded. Each stays in the phone's keeping until it is safely in the log. */
export async function takeRuns() {
  if (!native?.runs || !S.ready || !S.profile || taking) return; taking = true;
  try {
    for (const j of await native.runs()) {
      const w = fromWatch(j); if (!w) { native.ran(j.id); continue; } const t = settle(w, S); if (t.is === 'wait') continue; if (t.is === 'had') { native.ran(j.id); continue; }
      await saveWorkout(t.w); for (const id of t.old || []) deleteWorkout(id); const day = S.days[w.date]; if (w.run.vo2 && !day?.own?.includes('vo2')) setDay(w.date, { vo2: w.run.vo2 }); native.ran(j.id); const at = t.w.id;
      if (!S.active && !S.run) toast(t.is === 'join' ? 'Your heart rate from the watch is in this workout' : `${w.name} is here from your watch`, { action: 'See it', run: () => go('workout/' + at), ms: 8000 });
    }
  } catch (e) { console.error('Watch runs', e); } finally { rated(); taking = false; }
}
export const KINDS = [['live', 'Workout', 'The rest countdown and next set, or a button to resume', 'timer'], ['count', 'Countdown', 'Days to your race or any date you choose', 'flag'], ['dash', 'Dashboard', 'The whole day in one: session, food, water, steps and sleep', 'today'], ['today', 'Today', 'Your session, water and steps', 'today'], ['next', 'Next session', 'What it is and when, with a start button', 'dumbbell'], ['rings', 'Rings', 'Training, water, steps, protein and sleep', 'heart'], ['week', 'Your week', 'Which days you trained, and your streak', 'cal'], ['food', 'Food', 'What is left today, with protein, carbs and fat', 'food'], ['water', 'Water', 'Add a glass without opening Ledger', 'drop'], ['sleep', 'Sleep', 'Last night and its stages', 'moon'], ['body', 'Your body', 'Weight, fat and muscle from your last scan', 'scale'], ['steps', 'Steps', 'How far you are today', 'steps'], ['muscles', 'Muscles', 'A map of what you trained this week', 'user'], ['habits', 'Habits', 'Tick off your challenge habits', 'check'], ['quick', 'Quick buttons', 'Workout, scan, food and run', 'plus'], ['ready', 'Recovery', 'How rested you are, and what to do with it', 'heart'], ['meals', 'Meals', 'What you are eating today, from your plan', 'chef'], ['shop', 'Shopping list', 'Tick things off without opening Ledger', 'basket'], ['budget', 'Food budget', 'What is left to spend this week', 'basket'], ['caf', 'Caffeine', 'What is still in you, now and at bedtime', 'bolt'], ['goals', 'Your goals', 'How far along each one is', 'flag'], ['plan', 'Plan progress', 'Your week, and how far through you are', 'flag'], ['month', 'Your month', 'Every day you trained, on a calendar', 'cal']];
/** The date the countdown widget and lock screen use. */
export function CountPick() {
  useStore(); const c = countTo(S, today()), own = S.profile.countTo, change = () => openSheet(() => html`<form class="pad" onSubmit=${e => { e.preventDefault(); const name = e.target.n.value.trim(), date = e.target.d.value; if (!(date >= today())) return toast('Choose a date that is still to come.'); closeSheet(() => { saveProfile({ countTo: { name: name.slice(0, 40), date } }); toast('Counting down'); }); }}><h2>Count down to</h2><label class="field"><span>What is it?</span><input name="n" maxlength="40" placeholder="Holiday, wedding, race" value=${own?.name || ''} /></label><label class="field"><span>Date</span><input name="d" type="date" min=${today()} value=${own?.date || ''} required /></label><div class="stack"><button class="btn primary">Save</button>${own && html`<button type="button" class="btn ghost" onClick=${() => closeSheet(() => saveProfile({ countTo: null }))}>Use my next event instead</button>`}</div></form>`, { label: 'Count down to' });
  return html`<${Sec} title="Counting down to" right=${html`<button class="link" onClick=${change}>${own ? 'Change' : 'Choose a date'}</button>`}><p class="note pad-x">${c ? `${c.name}, ${fLong(c.date)}${c.own ? '' : ', from your plan'}` : 'Nothing yet. Pick any date, or start a race plan and it is used by itself.'}</p></${Sec}>`;
}
export function QuickPick() {
  useStore(); const l = quickOf(S.profile), flip = k => { if (l.includes(k)) return l.length > 1 ? saveProfile({ quickw: l.filter(x => x !== k) }) : toast('Keep at least one.'); if (l.length > 3) return toast('There is room for four. Take one off first.'); saveProfile({ quickw: [...l, k] }); };
  return html`<${Sec} title="Your quick buttons" note="Up to four, for the Quick buttons widget."><div class="pad-x"><div class="chips flush wrap" role="group" aria-label="Quick buttons">${Object.entries(QUICK).map(([k, [t]]) => html`<button aria-pressed=${l.includes(k)} onClick=${() => flip(k)}>${t}</button>`)}</div></div></${Sec}>`;
}
const pin = (k, t) => { if (!native.pin(k)) toast('Your home screen does not take widgets this way. Hold a blank part of it and choose Widgets, then Ledger.', { ms: 8000 }); else toast(`Choose where to put ${t}`); };
export const WidgetList = () => !native?.pin ? html`<div class="pad"><p>${/iPhone|iPad/.test(navigator.userAgent) ? 'Apple only allows widgets from apps in the App Store, so Ledger on an iPhone cannot have them.' : 'Widgets need the Ledger app for Android. The web page cannot put anything on your home screen.'}</p><p class="mut">Everything they show is on Today.</p></div>`
  : html`<div class="blk widg">${KINDS.map(([k, t, s, i]) => html`<div><span class="shelf-i"><${Icon} n=${i} s="22" /></span><span class="grow"><b>${t}</b><small>${s}</small></span><button class="btn sm" aria-label=${`Add the ${t} widget`} onClick=${() => pin(k, t)}>Add</button></div>`)}</div>`;
/** Ledger on a Galaxy Watch: whether it is there, and how to put it there. */
export function WatchApp() {
  const [w, set] = useState(null), [sent, setSent] = useState(false), live = useRef(true), look = () => native.watch().then(x => live.current && set(x), () => live.current && set({ node: false }));
  useEffect(() => { if (native?.watch) look(); return () => { live.current = false; }; }, []); if (!native?.watch) return html`<${WatchHelp} />`;
  // It takes the phone a little while to hear from a watch app that has only just arrived.
  const can = canSend(), send = can && html`<${SendWatch} key="send" done=${() => { setSent(true); setTimeout(look, 8000); }} />`;
  const f = native.watchUpdate && fitState(w);
  return html`${!sent && html`<${Sec} title="On your Galaxy Watch"><div class="pad-x"><p>${!w ? 'Looking for your watch.' : w.app ? `Ledger is on ${w.name || 'your watch'}. Hold the watch face to add a tile or a complication.` : w.node ? `${w.name || 'Your watch'} is connected, but Ledger is not on it yet.` : 'No watch found. Check that it is connected in the Galaxy Wearable app.'}</p>${w && !w.app && html`<p class="mut">The steps to put it there are below.</p>`}</div></${Sec}>`}
    ${w?.app && !sent && can && f && html`<${Sec} title="Watch app"><${FitWatch} w=${w} look=${look} /></${Sec}>`}
    ${w?.app && !sent && can ? html`<${Fold} title=${f ? 'Send it over wifi' : 'Update the watch app'} sub=${f === 'allow' ? 'If you cannot find that setting' : f ? 'If Bluetooth does not work' : 'Only after Ledger itself has been updated'}><div class="pad-x"><p>${`${w.name || 'Your watch'} already has Ledger. Look for it in the watch’s list of apps. You need this only when there is a newer one.`}</p></div>${send}</${Fold}>` : send}<${WatchHelp} own=${can} />`;
}
