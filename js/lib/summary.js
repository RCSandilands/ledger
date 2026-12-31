// Everything on one page: training, moving, sleep, food, body and heart over a week, a month, a year or all of it. Pure, so it can be tested.
import { addDays, daysBetween } from './dates.js';
import { lines, range } from './totals.js';
import { workoutVolume } from './stats.js';
import { all as heatAll } from './heat.js';
import { all as every } from './years.js';
/** [key, area, name, how a stretch is added up]. 'last' is where a measure stands at the end of it. */
export const ROWS = [
  ['n', 'train', 'Sessions', 'sum'], ['secs', 'train', 'Time training', 'sum'], ['lifted', 'train', 'Weight lifted', 'sum'], ['run', 'train', 'Running', 'sum'], ['bike', 'train', 'Cycling', 'sum'], ['walk', 'train', 'Walks and hikes', 'sum'], ['swim', 'train', 'Swimming', 'sum'],
  ['steps', 'move', 'Steps a day', 'mean'], ['act', 'move', 'Active energy a day', 'mean'], ['floors', 'move', 'Floors a day', 'mean'],
  ['sleep', 'sleep', 'Sleep a night', 'mean'], ['sls', 'sleep', 'Samsung sleep score', 'mean'], ['skin', 'sleep', 'Skin temperature asleep', 'mean'],
  ['kcal', 'food', 'Energy eaten a day', 'mean'], ['prot', 'food', 'Protein a day', 'mean'], ['water', 'food', 'Water a day', 'mean'],
  ['kg', 'body', 'Weight', 'last'], ['fat', 'body', 'Body fat', 'last'], ['smm', 'body', 'Skeletal muscle', 'last'], ['lean', 'body', 'Lean mass', 'last'],
  ['rhr', 'heart', 'Resting heart rate', 'mean'], ['nhr', 'heart', 'Heart rate asleep', 'mean'], ['hrv', 'heart', 'Heart rate variability', 'mean'], ['vo2', 'heart', 'VO2 max', 'last'], ['spo2', 'heart', 'Blood oxygen', 'mean'], ['br', 'heart', 'Breathing rate', 'mean'], ['bb', 'heart', 'Body Battery', 'mean'], ['str', 'heart', 'Stress', 'mean'], ['sys', 'heart', 'Blood pressure, higher', 'mean'], ['dia', 'heart', 'Blood pressure, lower', 'mean'],
  ['mood', 'mind', 'Mood', 'mean'], ['heat', 'mind', 'Sauna, steam and cold', 'sum'],
];
export const HOW = Object.fromEntries(ROWS.map(r => [r[0], r[3]]));
const FAR = ['run', 'bike', 'walk', 'swim'];
/** Every measure as a dated list, oldest first, with nothing after today. */
export function lists(S, exMap, now) {
  const o = Object.fromEntries(ROWS.map(r => [r[0], []])), at = (k, date, v) => v > 0 && date <= now && o[k].push({ date, v }), ws = new Map(S.workouts.map(w => [w.id, w]));
  for (const l of lines(S.workouts).reverse()) { at('n', l.date, 1); at('secs', l.date, l.secs); at('lifted', l.date, workoutVolume(ws.get(l.id), exMap)); if (FAR.includes(l.k)) at(l.k, l.date, l.km); }
  for (const x of heatAll(S.days).reverse()) at('heat', x.date, 1);
  for (const [k, area] of ROWS) if (area !== 'train' && k !== 'heat') o[k] = every(S, k, now);
  if (o.smm.length) o.lean = []; for (const k in o) o[k].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); return o;
}
export const firstOf = o => Object.values(o).reduce((a, l) => l.length && l[0].date < a ? l[0].date : a, '9');
const yearAgo = d => { const y = +d.slice(0, 4) - 1, r = d.slice(4); return y + (r === '-02-29' ? '-02-28' : r); };
/**
 * The stretch being looked at and the one it is set against. A month or year still under way is set against the same number of days.
 * by: week (the last seven days), month, year or all. n: how many back.
 */
export function period(by, n, now, first) {
  if (by === 'all') return { by, from: first, to: now, end: now, was: null };
  if (by === 'week') { const end = addDays(now, n * 7), from = addDays(end, -6); return { by, from, to: end, end, was: [addDays(from, -7), addDays(from, -1)] }; }
  const [from, end] = range(by, now, n), to = end > now ? now : end; let was = range(by, now, n - 1); if (to < end) { const b = by === 'year' ? yearAgo(to) : addDays(was[0], daysBetween(from, to)); was = [was[0], b < was[1] ? b : was[1]]; }
  return { by, from, to, end, was, part: to < end };
}
const inside = (l, from, to) => { let a = 0, b = l.length; while (a < b) { const m = a + b >> 1; if (l[m].date < from) a = m + 1; else b = m; } let e = a; while (e < l.length && l[e].date <= to) e++; return l.slice(a, e); };
const add = l => l.reduce((a, x) => a + x.v, 0);
/** One figure for a stretch, or null with nothing in it. */
export function figure(k, l, from, to) { const x = inside(l, from, to); return !x.length ? null : HOW[k] === 'sum' ? add(x) : HOW[k] === 'last' ? x.at(-1).v : add(x) / x.length; }
/** A measure over a period: {v, n, d}. d is the change, and null when there is too little on either side to be fair. */
export function reading(k, l, p) {
  const x = inside(l, p.from, p.to), v = figure(k, l, p.from, p.to); if (v == null) return null; let d = null; const how = HOW[k];
  if (how === 'last') { const b = inside(l, addDays(p.from, -45), addDays(p.from, -1)).at(-1) || x[0]; if (b.date < x.at(-1).date) d = v - b.v; }
  else if (p.was) { const y = inside(l, ...p.was); if (how === 'sum' ? l[0].date <= p.was[1] && l[0].date <= addDays(p.was[0], 6) || y.length : y.length >= 3 && x.length >= 3) d = v - (y.length ? how === 'sum' ? add(y) : add(y) / y.length : 0); }
  return { v, n: x.length, d };
}
/** Whether nearly every session in a stretch came with a time. Many logs from other apps have none, and a total of the few that do says little. */
export function timed(o, from, to) { const n = inside(o.n, from, to).length; return !n || inside(o.secs, from, to).length >= n * .8; }
/** Whether the time spent training can be set against the stretch before. */
export const fair = (o, p) => !!p.was && timed(o, p.from, p.to) && timed(o, ...p.was);
/** The columns of a period: days, months or years. */
export function columns(p) {
  const out = [], years = p.by === 'all' && p.from.slice(0, 4) !== p.to.slice(0, 4);
  if (years) for (let y = +p.from.slice(0, 4); y <= +p.to.slice(0, 4); y++) out.push([`${y}-01-01`, `${y}-12-31`]);
  else if (p.by === 'year' || p.by === 'all') { for (let m = 1; m <= 12; m++) out.push(range('month', `${p.to.slice(0, 4)}-${String(m).padStart(2, '0')}-01`)); }
  else for (let d = p.from; d <= p.end; d = addDays(d, 1)) out.push([d, d]);
  return { unit: years ? 'year' : p.by === 'year' || p.by === 'all' ? 'month' : 'day', cols: out };
}
/** Days put into weeks, counted back from the last one, so a short chart shows a trend and not every wobble. */
export const weekly = cols => { const out = []; for (let i = cols.length; i > 0; i -= 7) { const l = cols.slice(Math.max(0, i - 7), i); if (l.length > 3 || !out.length) out.unshift([l[0][0], l.at(-1)[1]]); } return out; };
export const across = (k, l, cols) => cols.map(([a, b]) => figure(k, l, a, b));
/** The best single days of a period. */
export function bests(o, p) {
  const out = []; for (const k of ['steps', 'sleep', 'run', 'bike', 'lifted']) { const by = new Map(); for (const x of inside(o[k], p.from, p.to)) by.set(x.date, (by.get(x.date) || 0) + x.v); if (by.size < 3) continue; const [date, v] = [...by].reduce((a, b) => b[1] > a[1] ? b : a); out.push({ k, date, v }); } return out;
}
/** What moved most against the stretch before. Food energy and weight are left to their own rows, without comment. */
export function moved(o, p) { const ok = fair(o, p); return ['n', 'secs', 'steps', 'sleep', 'prot', 'rhr', 'hrv', 'run', 'bike'].map(k => ({ k, r: reading(k, o[k], p) })).filter(x => x.r?.d != null && (x.k !== 'secs' || ok)).map(x => ({ k: x.k, v: x.r.v, d: x.r.d, by: Math.abs(x.r.d) / Math.max(1e-9, Math.max(x.r.v, x.r.v - x.r.d)) * (x.k === 'rhr' || x.k === 'sleep' ? 2.5 : 1) })).filter((x, _, l) => x.by >= .1 && !(x.k === 'n' && l.some(y => y.k === 'secs' && y.by >= .1))).sort((a, b) => b.by - a.by).slice(0, 3); }
