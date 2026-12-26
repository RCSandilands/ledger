// Pure data work: importing, exporting, backing up. No browser APIs, so it is all testable in Node.
import { makeExercise, exerciseId, CATEGORIES } from './muscles.js';

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\ufeff/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0]);
}
const round = (n, p = 2) => Math.round(n * 10 ** p) / 10 ** p;
const seconds = t => t ? t.split(':').reduce((a, b) => a * 60 + (+b || 0), 0) : 0;

/** FitNotes CSV text -> { exercises: [{name, category}], days: Map(date -> entries) } */
export function readFitNotes(text) {
  const [head, ...rows] = parseCsv(text);
  const col = Object.fromEntries((head || []).map((h, i) => [h.trim().toLowerCase(), i]));
  for (const need of ['date', 'exercise', 'category', 'reps'])
    if (!(need in col)) throw new Error('This file is not a FitNotes export. In FitNotes, open Settings and export your workout data as a spreadsheet, then choose that file.');
  const get = (r, k) => (col[k] === undefined ? '' : (r[col[k]] ?? '').trim());
  const exercises = new Map(), days = new Map(); let sets = 0, skipped = 0;
  for (const r of rows) {
    const date = get(r, 'date'), name = get(r, 'exercise');
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !name) { skipped++; continue; }
    const id = exerciseId(name);
    if (!exercises.has(id)) exercises.set(id, { id, name, category: get(r, 'category') });
    const unit = (get(r, 'weight unit') || get(r, 'unit')).toLowerCase();
    let w = parseFloat(get(r, 'weight')) || 0; if (unit.startsWith('lb')) w *= 0.45359237;
    const set = { w: round(w), r: parseInt(get(r, 'reps')) || 0 };
    let d = parseFloat(get(r, 'distance')) || 0; const du = get(r, 'distance unit').toLowerCase();
    if (d) { if (du.startsWith('mi')) d *= 1.609344; else if (du === 'm') d /= 1000; set.d = round(d, 3); }
    const t = seconds(get(r, 'time')); if (t) set.t = t;
    if (!days.has(date)) days.set(date, []);
    const day = days.get(date);
    let e = day.find(x => x.ex === id); if (!e) day.push(e = { ex: id, sets: [] });
    e.sets.push(set); sets++;
  }
  return { exercises: [...exercises.values()], days, sets, skipped };
}

/**
 * Merge a parsed export into existing data. Days logged or edited in Ledger are never touched;
 * days that came from an earlier import and were not edited are refreshed.
 */
export function mergeImport(parsed, exercises, workouts) {
  const byName = new Map();
  for (const e of exercises) { byName.set(e.id, e); byName.set(exerciseId(e.name), e); for (const a of e.aliases || []) byName.set(a, e); }
  const newEx = [], alias = {};
  for (const x of parsed.exercises) {
    let e = byName.get(x.id);
    if (!e) {
      e = makeExercise(x.name, CATEGORIES.includes(x.category) ? x.category : x.category || 'Other');
      newEx.push(e); byName.set(x.id, e);
    }
    alias[x.id] = e.id;
  }
  const byDate = new Map();
  for (const w of workouts) { if (w.watch) continue; if (!byDate.has(w.date)) byDate.set(w.date, []); byDate.get(w.date).push(w); }
  const put = []; let added = 0, refreshed = 0, kept = 0;
  for (const [date, entries] of parsed.days) {
    const ex = byDate.get(date) || [], old = ex.find(w => w.src === 'fitnotes');
    if (ex.length && !old) { kept++; continue; }
    const merged = [];
    for (const e of entries) {
      const id = alias[e.ex], m = merged.find(x => x.ex === id);
      if (m) m.sets.push(...e.sets); else merged.push({ ex: id, sets: [...e.sets] });
    }
    const w = { id: old ? old.id : `fn-${date}`, date, start: null, end: null, note: '', src: 'fitnotes', entries: merged };
    if (old) { if (JSON.stringify(old.entries) !== JSON.stringify(merged)) { refreshed++; put.push(w); } }
    else { added++; put.push(w); }
  }
  return { exercises: newEx, workouts: put, added, refreshed, kept };
}

export function toFitNotesCsv(workouts, exMap) {
  const q = s => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  const out = ['Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time'];
  for (const w of [...workouts].sort((a, b) => a.date < b.date ? -1 : 1)) for (const e of w.entries) for (const s of e.sets) {
    const x = exMap.get(e.ex) || { name: e.ex, category: '' }, cardio = s.d || s.t;
    const t = s.t ? `${Math.floor(s.t / 3600)}:${String(Math.floor(s.t / 60) % 60).padStart(2, '0')}:${String(s.t % 60).padStart(2, '0')}` : '';
    out.push([w.date, q(x.name), q(x.category), cardio ? '' : (s.w || 0).toFixed(1).replace(/\.0$/, '.0'), cardio ? '' : 'kgs', cardio ? '' : s.r, s.d || '', s.d ? 'km' : '', t].join(','));
  }
  return out.join('\n') + '\n';
}

export const BACKUP_VERSION = 2;
export const makeBackup = s => JSON.stringify({ app: 'ledger', kind: 'backup', version: BACKUP_VERSION, saved: new Date().toISOString(), profile: s.profile, exercises: s.exercises, routines: s.routines, workouts: s.workouts, bodyweight: s.bodyweight, foods: s.foods, meals: s.meals, plans: s.plans, diary: Object.values(s.diary || {}), days: Object.values(s.days || {}), measures: s.measures, eat: s.eat });
export function readBackup(text) {
  let b; try { b = JSON.parse(text); } catch { throw new Error('That backup could not be read. Part of it may be missing. Choose a Ledger backup file ending in .json, or copy the whole text again.'); }
  if (b.app !== 'ledger' || b.kind !== 'backup') throw new Error('That is not a Ledger backup. Choose a file named ledger-backup.');
  if (b.version > BACKUP_VERSION) throw new Error('This backup came from a newer version of Ledger. Refresh the app, then try again.');
  for (const k of ['exercises', 'routines', 'workouts', 'bodyweight']) if (!Array.isArray(b[k])) throw new Error('This backup is incomplete, so nothing was changed.');
  // Backups from the first version hold training only.
  for (const k of ['foods', 'meals', 'plans', 'diary', 'days', 'measures']) if (!Array.isArray(b[k])) b[k] = [];
  b.eat ||= null; return b;
}
export const makeRoutineFile = (r, exMap) => JSON.stringify({ app: 'ledger', kind: 'routine', version: 1, name: r.name, exercises: r.items.map(i => ({ name: exMap.get(i.ex)?.name || i.ex, category: exMap.get(i.ex)?.category || '', sets: i.sets, reps: i.reps })) });
export function readRoutineFile(text, exercises) {
  let b; try { b = JSON.parse(text); } catch { b = null; }
  if (b?.app !== 'ledger' || b.kind !== 'routine' || !Array.isArray(b.exercises)) throw new Error('That is not a Ledger routine. Ask for the file sent with Share routine.');
  const byName = new Map(); for (const e of exercises) { byName.set(e.id, e); byName.set(exerciseId(e.name), e); (e.aliases || []).forEach(a => byName.set(a, e)); }
  const added = [];
  const items = b.exercises.filter(x => typeof x.name === 'string' && x.name.trim()).map(x => {
    let e = byName.get(exerciseId(x.name)); if (!e) { e = makeExercise(x.name.trim(), CATEGORIES.includes(x.category) ? x.category : 'Other'); added.push(e); byName.set(e.id, e); }
    return { ex: e.id, sets: Math.min(20, Math.max(1, +x.sets || 3)), reps: Math.min(100, Math.max(1, +x.reps || 10)) };
  });
  return { name: String(b.name || 'Shared routine').slice(0, 60), items, added };
}
/** Move every use of one exercise onto another. Returns only the records that changed. */
export function mergeExercises(fromId, toId, workouts, routines) {
  const W = workouts.filter(w => w.entries.some(e => e.ex === fromId)).map(w => {
    const entries = [];
    for (const e of w.entries) {
      const id = e.ex === fromId ? toId : e.ex, m = entries.find(x => x.ex === id);
      if (m) { m.sets = [...m.sets, ...e.sets]; if (e.note) m.note = [m.note, e.note].filter(Boolean).join('\n'); } else entries.push({ ...e, ex: id, sets: [...e.sets] });
    }
    return { ...w, entries };
  });
  const R = routines.filter(r => r.items.some(i => i.ex === fromId)).map(r => ({ ...r, items: r.items.map(i => i.ex === fromId ? { ...i, ex: toId } : i) }));
  return { workouts: W, routines: R };
}
