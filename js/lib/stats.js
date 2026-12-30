import { toDay, fromDay, daysBetween, addDays, weekStart } from './dates.js';

/** Epley estimate. Above 12 reps the estimate stops meaning much, so it is not given. */
export const e1rm = s => (!s.w || !s.r || s.r > 12) ? 0 : s.r === 1 ? s.w : s.w * (1 + s.r / 30);
export const working = e => e.sets.filter(s => !s.warm);
export const volume = (sets, ex) => sets.reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0) * (ex?.load === 'each' ? 2 : 1);
export const workoutVolume = (w, exMap) => w.entries.reduce((a, e) => a + volume(e.sets, exMap.get(e.ex)), 0);
export const setCount = w => w.entries.reduce((a, e) => a + e.sets.length, 0);

/** exercise id -> sessions in date order */
export function buildIndex(workouts) {
  const ix = new Map();
  for (const w of [...workouts].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start || 0) - (b.start || 0)))
    for (const e of w.entries) {
      const sets = working(e); if (!e.sets.length) continue;
      const s = { wid: w.id, date: w.date, all: e.sets, sets, e1rm: 0, top: 0, reps: 0, vol: 0, dist: 0, time: 0 };
      for (const x of sets) {
        s.e1rm = Math.max(s.e1rm, e1rm(x)); s.top = Math.max(s.top, x.w || 0); s.reps = Math.max(s.reps, x.r || 0);
        s.vol += (x.w || 0) * (x.r || 0); s.dist += x.d || 0; s.time += x.t || 0;
      }
      if (!ix.has(e.ex)) ix.set(e.ex, []); ix.get(e.ex).push(s);
    }
  return ix;
}
/** cardio, reps only, or weighted: decides which numbers are worth showing */
export function kindOf(ex, sessions = []) {
  if (ex.equip === 'cardio' || ex.category === 'Cardio') return 'cardio';
  if (sessions.length) return sessions.some(s => s.top > 0) ? 'weight' : 'reps';
  return ex.equip === 'bodyweight' || ex.equip === 'band' ? 'reps' : 'weight';
}
export function records(sessions) {
  const r = { e1rm: null, weight: null, reps: null, vol: null, dist: null, time: null, repMax: {} };
  const better = (k, v, s, set) => { if (v > 0 && (!r[k] || v > r[k].v)) r[k] = { v, date: s.date, wid: s.wid, set }; };
  for (const s of sessions) {
    better('vol', s.vol, s); 
    for (const x of s.sets) {
      better('e1rm', e1rm(x), s, x); better('reps', x.r, s, x); better('dist', x.d || 0, s, x); better('time', x.t || 0, s, x);
      if (x.w > 0 && (x.r > 0 || x.t || x.d) && (!r.weight || x.w > r.weight.v || (x.w === r.weight.v && x.r > r.weight.set.r))) r.weight = { v: x.w, date: s.date, wid: s.wid, set: x };
      if (x.w > 0) for (let n = 1; n <= Math.min(12, x.r); n++) if (!r.repMax[n] || x.w > r.repMax[n].v) r.repMax[n] = { v: x.w, date: s.date, wid: s.wid, set: x };
    }
  }
  return r;
}
/** What a just-logged set achieved against history plus the earlier sets of this workout. */
export function achievements(sessions, earlier, set, date) {
  if (!sessions.length || set.warm || !set.r) return [];
  const past = sessions.flatMap(s => s.sets), all = [...past, ...earlier.filter(s => !s.warm)], out = [];
  if (!set.w) {
    if (all.every(s => !s.w) && set.r > Math.max(...all.map(s => s.r || 0))) out.push({ kind: 'reps', text: `Most reps: ${set.r}` });
    return out;
  }
  const weighted = all.filter(s => s.w > 0); if (!weighted.length) return [];
  const est = e1rm(set);
  if (set.w > Math.max(...weighted.map(s => s.w))) out.push({ kind: 'weight', text: 'Heaviest ever' });
  if (est && est > Math.max(...weighted.map(e1rm)) + 0.01) out.push({ kind: 'e1rm', text: `Best estimated max: ${Math.round(est * 10) / 10} kg` });
  if (!out.length) {
    const same = weighted.filter(s => s.w >= set.w);
    if (same.length && set.r > Math.max(...same.map(s => s.r))) out.push({ kind: 'reps', text: `Most reps at ${set.w} kg` });
  }
  if (!out.length && est && est > Math.max(0, ...earlier.map(e1rm))) {
    let i = sessions.length - 1; while (i >= 0 && sessions[i].e1rm < est) i--;
    if (i >= 0 && i < sessions.length - 1 && daysBetween(sessions[i].date, date) >= 60) out.push({ kind: 'since', since: sessions[i].date, text: 'Best since' });
  }
  return out;
}
/** Sets per muscle between two dates, inclusive. Main muscles count 1, helpers a half. */
export function muscleSets(workouts, exMap, from, to) {
  const m = {};
  for (const w of workouts) if (w.date >= from && w.date <= to) for (const e of w.entries) {
    const x = exMap.get(e.ex); if (!x || x.category === 'Cardio') continue;
    const n = working(e).length;
    for (const k of x.muscles.p) m[k] = (m[k] || 0) + n;
    for (const k of x.muscles.s) m[k] = (m[k] || 0) + n / 2;
  }
  return m;
}
/** Days since each muscle was a main target, next to the person's own usual gap over the past year. */
export function muscleStatus(workouts, exMap, now) {
  const from = addDays(now, -400), days = {};
  for (const w of workouts) if (w.date <= now) for (const e of w.entries) {
    const x = exMap.get(e.ex); if (!x || x.category === 'Cardio') continue;
    for (const k of x.muscles.p) (days[k] ||= new Set()).add(w.date);
  }
  return Object.entries(days).map(([muscle, set]) => {
    const all = [...set].sort(), last = all.at(-1), d = all.filter(x => x >= from);
    const gaps = d.slice(1).map((x, i) => daysBetween(d[i], x)).filter(g => g <= 28).sort((a, b) => a - b);
    const usual = gaps.length >= 4 ? gaps[gaps.length >> 1] : 7, since = daysBetween(last, now);
    return { muscle, last, since, usual, ratio: since / usual, due: since >= usual };
  }).sort((a, b) => b.ratio - a.ratio);
}
/** Long ranges are unreadable session by session, so keep the best of each month. */
export function thin(points, max = 80, mean = false) {
  if (points.length <= max) return points;
  // The best month suits a lift. Weight or heart rate has no best, so those are averaged.
  if (mean) { const m = new Map(); for (const p of points) { const k = p.date.slice(0, 7), o = m.get(k); if (o) { o.a += p.v; o.n++; } else m.set(k, { p, a: p.v, n: 1 }); } return m.size < 3 ? points : [...m.values()].map(o => ({ ...o.p, v: Math.round(o.a / o.n * 10) / 10 })); }
  const m = new Map(); for (const p of points) { const k = p.date.slice(0, 7), o = m.get(k); if (!o || p.v > o.v) m.set(k, p); }
  return [...m.values()];
}
/** One row per week, oldest first, including empty weeks. */
export function weekly(workouts, exMap, now, weeks, muscle) {
  const start = addDays(weekStart(now), -7 * (weeks - 1)), out = [];
  for (let i = 0; i < weeks; i++) out.push({ week: addDays(start, i * 7), sets: 0, workouts: 0, vol: 0 });
  for (const w of workouts) {
    const i = Math.floor((toDay(w.date) - toDay(start)) / 7); if (i < 0 || i >= weeks) continue;
    out[i].workouts++;
    for (const e of w.entries) {
      const x = exMap.get(e.ex); if (!x || x.category === 'Cardio') continue;
      const share = !muscle ? 1 : x.muscles.p.includes(muscle) ? 1 : x.muscles.s.includes(muscle) ? .5 : 0;
      out[i].sets += working(e).length * share; if (share) out[i].vol += volume(e.sets, x);
    }
  }
  return out;
}
/** Current form (best in 90 days) against the all-time best, for the lifts trained most. */
export function comeback(index, exMap, now, limit = 5) {
  const from = addDays(now, -90), out = [];
  for (const [id, ss] of index) {
    const ex = exMap.get(id); if (!ex || ss.length < 10 || kindOf(ex, ss) !== 'weight') continue;
    const best = records(ss).e1rm; if (!best) continue;
    const recent = ss.filter(s => s.date >= from && s.e1rm > 0); 
    const cur = recent.length ? Math.max(...recent.map(s => s.e1rm)) : 0;
    const year = ss.filter(s => s.date >= addDays(now, -730)).length;
    out.push({ ex, best, cur, pct: cur / best.v, year, last: ss.at(-1).date });
  }
  const BIG = ['overhead press', 'flat barbell bench press', 'deadlift', 'barbell squat'], main = x => (BIG.indexOf(x.ex.id) + 1) * 1000;
  return out.filter(x => x.year).sort((a, b) => (main(b) + b.year) - (main(a) + a.year)).slice(0, limit);
}
export function streakWeeks(workouts, now) {
  const wk = new Set(workouts.map(w => weekStart(w.date))); let s = weekStart(now), n = 0;
  if (!wk.has(s)) s = addDays(s, -7);
  while (wk.has(s)) { n++; s = addDays(s, -7); }
  return n;
}
/** Plates for one side, heaviest first. `left` is what cannot be made up per side. */
export function platesFor(total, bar, plates) {
  let side = Math.round((total - bar) / 2 * 1000) / 1000; const out = [];
  if (side < 0) return { plates: [], left: 0, under: true };
  for (const p of [...plates].sort((a, b) => b - a)) while (side >= p - 1e-6) { out.push(p); side = Math.round((side - p) * 1000) / 1000; }
  return { plates: out, left: side, under: false };
}
export const kg = n => { const r = Math.round(n * 100) / 100; return String(r); };
export const kg1 = n => String(Math.round(n * 10) / 10);
export const thousands = n => Math.round(n).toLocaleString('en-GB');
export const tonnes = n => n >= 10000 ? `${(n / 1000).toLocaleString('en-GB', { maximumFractionDigits: n >= 1e6 ? 0 : 1 })} t` : `${thousands(n)} kg`;
/** A count with its word: 1 set, 2 sets, 1,200 sets, 2.5 sets. */
export const many = (n, w) => `${n < 100 ? kg1(n) : thousands(n)} ${kg1(n) === '1' ? w : w + 's'}`;
/** How many more someone said they could have done after a set, where 4 means four or more. */
export const leftText = s => s.left == null ? '' : s.left === 0 ? 'nothing left' : `${s.left}${s.left > 3 ? ' or more' : ''} left`;
export function setText(s) {
  if (s.d || s.t) return [s.d ? s.d < 1 ? `${Math.round(s.d * 1000)} m` : `${kg(s.d)} km` : s.w && s.r ? many(s.r, 'rep') : '', s.w ? `with ${kg(s.w)} kg` : '', s.t ? `${s.d || s.w ? 'in ' : ''}${Math.floor(s.t / 60)}:${String(s.t % 60).padStart(2, '0')}` : ''].filter(Boolean).join(' ');
  return s.w ? `${kg(s.w)} × ${s.r}` : many(s.r || 0, 'rep');
}
