// All state lives in memory and every change is written straight to IndexedDB on this device.
import { woken, unfinished } from './session.js';
import { trace, clear as clearBeat } from './beat.js';
import { library, makeExercise, exerciseId, LIB_VERSION } from './muscles.js';
import { buildIndex, working } from './stats.js';
import { today } from './dates.js';

import { dropAll } from './photos.js';
import { demo } from './demo.js';

const listeners = new Set();
export const S = { ready: false, profile: null, workouts: [], exercises: [], routines: [], bodyweight: [], active: null, draft: null, rest: null, foods: [], meals: [], plans: [], diary: {}, days: {}, measures: [], eat: null, run: null, race: null, cls: null, v: 0, hv: 0, saveError: false };
export const subscribe = f => (listeners.add(f), () => listeners.delete(f));
export const emit = (history = false) => { S.v++; if (history) S.hv++; listeners.forEach(f => f()); };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const clone = x => JSON.parse(JSON.stringify(x));

let db;
const DATED = ['diary', 'days'], LISTS = ['workouts', 'exercises', 'routines', 'foods', 'meals', 'plans'], STORES = [...LISTS, ...DATED, 'kv'], byDate = l => Object.fromEntries(l.map(d => [d.date, d]));
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('ledger', 2);
  // Version 1 had the first four stores. Only add what is missing, so nothing already saved is touched.
  r.onupgradeneeded = () => { for (const n of STORES) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, n === 'kv' ? undefined : { keyPath: DATED.includes(n) ? 'date' : 'id' }); };
  r.onblocked = () => no(new Error('blocked'));
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); location.reload(); }; ok(r.result); }; r.onerror = () => no(r.error);
});
const all = s => new Promise((ok, no) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = k => demo && S.ready ? Promise.resolve(null) : new Promise((ok, no) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
/** Everything passed here is written in one transaction: all of it is saved, or none of it. */
let latest = Promise.resolve();
/** Resolves once the last change is on the phone. */
export const settled = () => latest.catch(() => {});
function write(fn) {
  if (demo) return latest;
  return latest = new Promise((ok, no) => {
    const t = db.transaction(STORES, 'readwrite');
    t.oncomplete = () => { if (S.saveError) { S.saveError = false; emit(); } ok(); };
    t.onabort = t.onerror = () => { if (!S.saveError) { S.saveError = true; emit(); } no(t.error); };
    fn(n => t.objectStore(n));
  });
}
const bg = p => p.catch(e => console.error('Save failed', e));
const setKv = (k, v) => bg(write(s => s('kv').put(clone(v), k)));

export async function init() {
  db = await open();
  // The tour looks at the profile to match its colours, and at nothing else.
  if (demo) { const real = await kv('profile'), s = (await import('./sample.js')).sample(real); Object.assign(S, s, { profile: { ...DEFAULTS, ...s.profile }, ready: true }); return emit(true); }
  let [workouts, exercises, routines, foods, meals, plans, diary, days, profile, bodyweight, active, rest, measures, eat, lib, run, race, cls, gps] = await Promise.all([...LISTS.map(all), ...DATED.map(all), ...['profile', 'bodyweight', 'active', 'rest', 'measures', 'eat', 'lib', 'run', 'race', 'cls', 'gps'].map(kv)]);
  if ((lib || 0) < LIB_VERSION) { const more = missing(exercises); exercises.push(...more); await write(s => { more.forEach(e => s('exercises').put(e)); s('kv').put(LIB_VERSION, 'lib'); }); }
  Object.assign(S, { workouts, exercises, routines, foods, meals, plans, diary: byDate(diary), days: byDate(days), profile: profile ? { ...DEFAULTS, ...profile } : null, bodyweight: bodyweight || [], active: active || null, rest: rest || null, measures: measures || [], eat: eat || null, run: run || null, race: race || null, cls: cls || null, gps: gps || null, ready: true });
  sortW(); emit(true);
  navigator.storage?.persist?.().catch(() => {});
}
/** Library exercises this person does not have yet, by name or by anything they merged. */
export const missing = have => { const seen = new Set(have.flatMap(e => [e.id, exerciseId(e.name), ...(e.aliases || [])])); return library().filter(e => !seen.has(e.id)); };
const sortW = () => S.workouts.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.start || 0) - (a.start || 0));

let mapV = -1, map, ixV = -1, ix;
export const exMap = () => { if (mapV !== S.hv) { map = new Map(S.exercises.map(e => [e.id, e])); mapV = S.hv; } return map; };
export const index = () => { if (ixV !== S.hv) { ix = buildIndex(S.workouts); ixV = S.hv; } return ix; };
export const ex = id => exMap().get(id) || (id === 'gym session' ? makeExercise('Gym session', 'Cardio', { muscles: {} }) : makeExercise(id, 'Other'));

export const DEFAULTS = { name: '', accent: 'yellow', figure: 'male', rest: 120, sound: true, awake: true, plates: [25, 20, 15, 10, 5, 2.5, 1.25], lastBackup: null, sinceBackup: 0, weightUnit: 'kg', heightUnit: 'cm', energy: 'kcal', shop: null, showEnergy: true, body: null, target: null, water: 2000, glass: 250, steps: 8000, sleep: 8 };
export function saveProfile(p) { S.profile = { ...DEFAULTS, ...S.profile, ...p }; setKv('profile', S.profile); emit(); }

export function saveWorkout(w) {
  // Worn while training: the strap's trace goes with the workout the first time it is saved.
  if (!demo && !w.pulse && !w.watch && w.src !== 'moved') { const p = trace(w.start, w.end); if (p) w.pulse = p; }
  const i = S.workouts.findIndex(x => x.id === w.id); if (i < 0) S.workouts.push(w); else S.workouts[i] = w;
  sortW(); emit(true); return bg(write(s => s('workouts').put(w)));
}
export function deleteWorkout(id) { S.workouts = S.workouts.filter(w => w.id !== id); emit(true); bg(write(s => s('workouts').delete(id))); }
export function saveExercise(e) {
  const i = S.exercises.findIndex(x => x.id === e.id); if (i < 0) S.exercises.push(e); else S.exercises[i] = e;
  emit(true); bg(write(s => s('exercises').put(e)));
}
export function saveRoutine(r) {
  const i = S.routines.findIndex(x => x.id === r.id); if (i < 0) S.routines.push(r); else S.routines[i] = r;
  emit(); bg(write(s => s('routines').put(r)));
}
export function deleteRoutine(id) { S.routines = S.routines.filter(r => r.id !== id); emit(); bg(write(s => s('routines').delete(id))); }
export function saveBodyweight(list) { S.bodyweight = list.sort((a, b) => a.date < b.date ? -1 : 1); setKv('bodyweight', S.bodyweight); emit(); }

/** Takes workouts out again, for undoing an import. */
export async function dropWorkouts(ids) { const off = new Set(ids); await write(s => ids.forEach(id => s('workouts').delete(id))); S.workouts = S.workouts.filter(w => !off.has(w.id)); emit(true); }
export async function applyImport(res) {
  await write(s => { res.exercises.forEach(e => s('exercises').put(e)); res.workouts.forEach(w => s('workouts').put(w)); });
  S.exercises.push(...res.exercises);
  const ids = new Set(res.workouts.map(w => w.id)); S.workouts = [...S.workouts.filter(w => !ids.has(w.id)), ...res.workouts];
  sortW(); emit(true);
}
export async function restoreBackup(b) {
  if (demo) throw new Error('This is the tour, so nothing can be restored here. Leave the tour first.');
  const more = missing(b.exercises); b = { ...b, exercises: [...b.exercises, ...more] };
  await write(s => {
    for (const n of [...LISTS, ...DATED]) { s(n).clear(); b[n].forEach(x => s(n).put(x)); }
    s('kv').put(b.profile, 'profile'); s('kv').put(b.bodyweight, 'bodyweight'); s('kv').put(b.measures, 'measures'); s('kv').put(b.eat, 'eat'); s('kv').delete('active'); s('kv').delete('rest'); s('kv').put(LIB_VERSION, 'lib');
  });
  const { workouts, exercises, routines, foods, meals, plans, bodyweight, measures, eat } = b;
  Object.assign(S, { workouts, exercises, routines, foods, meals, plans, bodyweight, measures, eat, diary: byDate(b.diary), days: byDate(b.days), profile: { ...DEFAULTS, ...b.profile }, active: null, rest: null, draft: null });
  sortW(); emit(true);
}
export async function eraseAll() {
  if (demo) return;
  await write(s => STORES.forEach(n => s(n).clear())); await dropAll().catch(() => {}); clearBeat();
  location.hash = ''; location.reload();
}
export async function applyMerge(from, to, res) {
  const target = { ...to, aliases: [...new Set([...(to.aliases || []), from.id, from.name.toLowerCase(), ...(from.aliases || [])])] };
  if (S.profile?.aims?.some(g => g.ex === from.id)) saveProfile({ aims: S.profile.aims.map(g => g.ex === from.id ? { ...g, ex: to.id } : g) });
  const plans = S.plans.filter(p => p.days.some(d => d.items.some(i => i.ex === from.id))).map(p => ({ ...p, ...(p.goal?.ex === from.id && { goal: { ...p.goal, ex: to.id } }), ...(p.goals?.[from.id] && { goals: Object.fromEntries(Object.entries(p.goals).map(([k, g]) => k === from.id ? [to.id, { ...g, ex: to.id }] : [k, g])) }), days: p.days.map(d => ({ ...d, items: d.items.map(i => i.ex === from.id ? { ...i, ex: to.id } : i) })) }));
  await write(s => { plans.forEach(p => s('plans').put(p)); res.workouts.forEach(w => s('workouts').put(w)); res.routines.forEach(r => s('routines').put(r)); s('exercises').delete(from.id); s('exercises').put(target); });
  const W = new Map(res.workouts.map(w => [w.id, w])), R = new Map(res.routines.map(r => [r.id, r]));
  S.plans = S.plans.map(p => plans.find(q => q.id === p.id) || p); S.workouts = S.workouts.map(w => W.get(w.id) || w); S.routines = S.routines.map(r => R.get(r.id) || r);
  S.exercises = S.exercises.filter(e => e.id !== from.id).map(e => e.id === to.id ? target : e);
  if (S.active) { S.active.entries.forEach(e => { if (e.ex === from.id) e.ex = to.id; }); setKv('active', S.active); }
  if (S.profile.parked?.length || S.profile.undone) { [...(S.profile.parked || []), S.profile.undone].forEach(w => w?.entries.forEach(e => { if (e.ex === from.id) e.ex = to.id; })); setKv('profile', S.profile); }
  emit(true);
}

/* The workout being logged now */
export const persistActive = () => { emit(); setKv('active', S.active); };
/** Stops the clock on the open workout, or starts it again. Time stopped is not counted. */
export function holdWorkout() { const a = S.active; if (!a) return; if (a.held) { const by = Date.now() - a.held; a.start += by; a.entries.forEach(e => e.sets.forEach(s => { if (s.at) s.at += by; })); delete a.held; } else { a.held = Date.now(); if (S.rest) setRest(null); } persistActive(); }
const timed = x => x?.category === 'Cardio' && !/burpee|climber|jumping jack/.test(x.id);
/** Sets to show for an exercise before anything is logged: the same as last time. */
export function planned(exId, count, reps) {
  const last = index().get(exId)?.at(-1), src = last ? last.all : [];
  const n = count || src.length || 3, out = [];
  for (let i = 0; i < n; i++) {
    const p = src[i] || src.at(-1) || { w: 0, r: reps || (timed(ex(exId)) ? 0 : 10) };
    const s = { w: p.w || 0, r: reps || p.r || 0, done: false }; if (p.d) s.d = p.d; if (p.t) s.t = p.t; if (p.warm) s.warm = true; out.push(s);
  }
  return out;
}
export const newEntry = (exId, count, reps) => ({ id: uid(), ex: exId, note: '', sets: planned(exId, count, reps) });
export function startWorkout(entries = [], name = '', extra = {}) {
  S.active = { id: uid(), date: today(), start: Date.now(), end: null, name, note: '', src: 'ledger', entries, ...extra }; persistActive();
}
/** A workout nobody came back to: three hours with no set ticked. Gives when it really stopped, and how many sets were done. */
export function leftOpen(a = S.active, now = Date.now()) {
  if (!a) return null; const ats = a.entries.flatMap(e => [...e.sets, ...(e.mate?.sets || [])]).filter(s => s.done).map(s => s.at || a.start), at = Math.max(a.start, ...ats); return now - Math.max(at, a.held || 0) < 3 * 36e5 ? null : { at: ats.length ? Math.max(at, a.start + 6e4) : a.start, n: ats.length };
}
/** Picks a workout up again after hours away, without counting the hours. */
export function carryOn() { const a = S.active, l = leftOpen(); if (!l) return; a.held ||= l.at; holdWorkout(); }
export function finishWorkout() {
  const was = S.active;
  const w = clean({ ...S.active, end: leftOpen()?.at || S.active.held || Date.now() }); S.active = null; S.rest = null;
  setKv('active', null); setKv('rest', null);
  if (w.entries.length) { keepRest(was, w); S.profile.sinceBackup = (S.profile.sinceBackup || 0) + 1; setKv('profile', S.profile); saveWorkout(w); return w; }
  emit(); return null;
}
/** What a workout still had to do when it was finished, so that the last one can be opened again. */
const keepRest = (a, w) => { const more = a.entries.some(e => e.sets.some(s => !s.done)); if (more && !a.duo) S.profile.undone = clone({ ...a, id: w.id }); else delete S.profile.undone; };
const parkedNow = () => S.profile.parked || [];
/** Puts the open workout aside with everything ticked so far. Gives it back, or nothing if it was empty. */
export function shelve() {
  const a = S.active; if (!a) return null; if (a.entries.length) { a.held ||= leftOpen()?.at || Date.now(); saveProfile({ parked: [a, ...parkedNow().filter(p => p.id !== a.id)] }); }
  S.active = null; S.rest = null; setKv('active', null); setKv('rest', null); emit(); return a.entries.length ? a : null;
}
/** Opens a workout, putting aside any other that is open. */
const openIt = a => { if (S.active && S.active.id !== a.id) shelve(); S.rest = null; setKv('rest', null); S.active = a; persistActive(); };
export function resume(id) { const w = parkedNow().find(p => p.id === id); if (!w) return; openIt(woken(w, Date.now(), today())); dropParked(id); }
export const dropParked = id => saveProfile({ parked: parkedNow().filter(p => p.id !== id) });
/** Undoes a discard. */
export function bringBack(a, aside) { if (aside) saveProfile({ parked: [a, ...parkedNow().filter(p => p.id !== a.id)] }); else openIt(a); }
/** Opens a finished workout again. The saved one stays in the log until this one is finished in its place. */
export function reopenWorkout(w) { openIt(woken(unfinished(w, S.profile.undone), Date.now(), w.date)); }
/** Saves a stopped workout as it is, without opening it. */
export function saveParked(id) { const w = parkedNow().find(p => p.id === id); if (!w) return null; const a = S.active, r = S.rest; S.active = w; const f = finishWorkout(); S.active = a; S.rest = r; if (a) setKv('active', a); if (r) setKv('rest', r); dropParked(id); return f; }
export function discardActive() { S.active = null; S.rest = null; setKv('active', null); setKv('rest', null); emit(); }
/** Drops sets that were never ticked, and exercises left with none. */
export function clean(w) {
  const c = clone(w); if (c.duo?.name && c.entries.some(e => e.mate?.sets?.some(s => s.done))) c.with = c.duo.name; delete c.duo; delete c.prep; delete c.held; delete c.again; delete c.guide; delete c.passed; delete c.open; delete c.last;
  c.entries = c.entries.map(({ goal, why, mate, main, fin, rest, each, rows, ...e }) => ({ ...e, sets: e.sets.filter(s => s.done).map(({ done, at, ...s }) => s) })).filter(e => e.sets.length);
  return c;
}
export const toDraft = w => { const c = clone(w); c.entries.forEach(e => { e.id ||= uid(); e.sets.forEach(s => s.done = true); }); return c; };
export function setRest(r) { S.rest = r; setKv('rest', r); emit(); }
export const topSets = w => w.entries.map(e => ({ e, x: ex(e.ex), n: working(e).length }));

/* Lists that save themselves: own foods, saved meals, training plans */
const keep = n => x => { const i = S[n].findIndex(y => y.id === x.id); if (i < 0) S[n].push(x); else S[n][i] = x; emit(); return bg(write(s => s(n).put(clone(x)))); };
const drop = n => id => { S[n] = S[n].filter(x => x.id !== id); emit(); bg(write(s => s(n).delete(id))); };
export const saveFood = keep('foods'), deleteFood = drop('foods'), saveMeal = keep('meals'), deleteMeal = drop('meals'), deletePlan = drop('plans');
/** One lifting plan and one running plan at a time; starting another of the same kind rests the first. An event plan covers both, so it rests everything else, unless it was built with runs alone: that one leaves a lifting plan be. */
const runsOnly = p => p.kind === 'event' && !!p.opts?.mix && !/lift/.test(p.opts.mix);
export const clashes = (p, q) => q.on && q.id !== p.id && (q.kind === p.kind || (q.kind === 'event' || p.kind === 'event') && !(runsOnly(p) && !q.kind || runsOnly(q) && !p.kind));
export function savePlan(p) { if (p.on) S.plans.filter(q => clashes(p, q)).forEach(q => { q.on = false; bg(write(s => s('plans').put(clone(q)))); }); return keep('plans')(p); }
export const activePlan = () => S.plans.find(p => p.on && !p.kind), activeRun = () => S.plans.find(p => p.on && p.kind === 'run'), activeEvent = () => S.plans.find(p => p.on && p.kind === 'event');
/** A guided run under way. Kept on the phone, so it carries on if the app is closed and opened again. */
export function setRun(r) { S.run = r; setKv('run', r); emit(); }
/** A run or ride being recorded with GPS. Its points are written apart from it, sixty to a page, so saving one more never means writing them all. */
export function setGps(g) { S.gps = g; setKv('gps', g); emit(); }
const page = n => `gps:${n}`, SIZE = 60;
/** Writes the pages holding points from number `from` on. */
export function keepPoints(pts, from) { const a = Math.floor(from / SIZE), b = Math.floor((pts.length - 1) / SIZE); if (b < a) return; return bg(write(s => { for (let i = a; i <= b; i++) s('kv').put(pts.slice(i * SIZE, (i + 1) * SIZE), page(i)); })); }
export async function readPoints() { const out = []; for (let i = 0; ; i++) { const l = await kv(page(i)); if (!l?.length) return out; out.push(...l); if (l.length < SIZE) return out; } }
export function dropPoints() { return bg(write(s => s('kv').delete(IDBKeyRange.bound('gps:', 'gps:\uffff')))); }
/** A session of stations timed step by step, or a race. */
export function setRace(r) { S.race = r; setKv('race', r); emit(); }
/** A follow-along class under way. */
export function setCls(r) { S.cls = r; setKv('cls', r); emit(); }
export function saveEat(e) { S.eat = e; setKv('eat', e); emit(); }
export function saveMeasures(l) { S.measures = l.sort((a, b) => a.date < b.date ? -1 : 1); setKv('measures', S.measures); emit(); }

/** Saves what a watch recorded, all or nothing. Gives back a way to undo it. */
export async function applyWatch(p) {
  const ate = p.diary || [], before = ate.map(d => S.diary[d.date] || { date: d.date, items: [] });
  const plates = async l => { if (!l.length) return; await write(s => l.forEach(d => d.items.length ? s('diary').put(clone(d)) : s('diary').delete(d.date))); l.forEach(d => { if (d.items.length) S.diary[d.date] = d; else delete S.diary[d.date]; }); emit(true); };
  const was = p.days.map(d => S.days[d.date] || d.date), kg = S.bodyweight, ids = new Set(p.workouts.map(w => w.id)), old = S.workouts.filter(w => ids.has(w.id));
  const save = async (days, gone, bw, add, drop) => { await write(s => { days.forEach(d => s('days').put(clone(d))); gone.forEach(d => s('days').delete(d)); add.forEach(w => s('workouts').put(clone(w))); drop.forEach(id => s('workouts').delete(id)); if (bw) s('kv').put(clone(bw), 'bodyweight'); }); days.forEach(d => S.days[d.date] = d); gone.forEach(d => delete S.days[d]); if (bw) S.bodyweight = bw; const off = new Set(drop); const back = new Set(add.map(w => w.id)); S.workouts = [...S.workouts.filter(w => !off.has(w.id) && !back.has(w.id)), ...add]; sortW(); emit(true); };
  await save(p.days, p.gone || [], p.bodyweight, p.workouts, p.drop || []); await plates(ate);
  return async () => { await plates(before); await save(was.filter(d => typeof d === 'object'), was.filter(d => typeof d === 'string'), p.bodyweight && kg, old, [...ids].filter(id => !old.some(w => w.id === id))); };
}
/* Days: what was eaten, and how the day went */
export const eaten = date => S.diary[date]?.items || [];
export function setEaten(date, items) { const d = { ...S.diary[date], date, items }; if (items.length) S.diary[date] = d; else delete S.diary[date]; emit(); return bg(write(s => items.length ? s('diary').put(clone(d)) : s('diary').delete(date))); }
export const logFood = (date, ...items) => setEaten(date, [...eaten(date), ...items.map(({ from, ...i }) => ({ id: uid(), ...i }))]);
export const dayLog = date => S.days[date] || { date };
export function setDay(date, o) { const d = { ...dayLog(date), ...o, date }; for (const k in d) if (d[k] == null || d[k] === '') delete d[k]; S.days[date] = d; emit(); return bg(write(s => s('days').put(clone(d)))); }
