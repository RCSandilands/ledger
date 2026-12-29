// Readings someone took by hand on their watch with Ledger: a body scan, blood oxygen, skin temperature or an ECG trace.
import { addDays } from './dates.js';
import { RANGE } from './watch.js';
const SCAN = ['fat', 'smm', 'bw', 'bmr', 'lean'], SPOT = { spo2: [60, 100, 0], skint: [15, 42, 1] };
export const KEPT = 20;
const fits = (v, lo, hi, n) => Number.isFinite(v) && v >= lo && v <= hi ? +v.toFixed(n) : null;
/** Sorts what the watch sent: { scans: [{date, at, kg, v}], spots: [{date, at, k, v}], ecg: [{date, at, v, uv, hz}] }. Anything odd is left out. */
export function measured(list, now) {
  const scans = [], spots = [], ecg = []; for (const x of Array.isArray(list) ? list : []) {
    const date = String(x?.date || ''), at = +x?.at; if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > now || date < addDays(now, -14) || !(at > 0)) continue;
    if (x.k === 'read' && x.v && typeof x.v === 'object') {
      const v = {}; for (const k of SCAN) { const r = RANGE[k], n = fits(x.v[k], ...r); if (n) v[k] = n; } const kg = fits(x.v.kg, 25, 400, 1); if (Object.keys(v).length) scans.push({ date, at, v, ...(kg && { kg }) });
      for (const k in SPOT) { const n = fits(x.v[k], ...SPOT[k]); if (n) spots.push({ date, at, k, v: n }); }
    } else if (x.k === 'ecg' && typeof x.v === 'string' && x.v.length <= 12e3 && x.v.length >= 400 && /^[A-Za-z0-9+/]+=*$/.test(x.v) && x.uv > 0 && x.uv < 100 && x.hz >= 50 && x.hz <= 500) ecg.push({ date, at, v: x.v, uv: x.uv, hz: x.hz });
  }
  return { scans, spots, ecg };
}
/** A trace as millivolts. */
export function volts(e) { let s = ''; try { s = atob(e.v); } catch { return []; } const o = new Array(s.length); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); o[i] = (c > 127 ? c - 256 : c) * e.uv / 1000; } return o; }
/** Everything taken by hand, newest first. */
export const taken = days => Object.values(days).flatMap(d => [...(d.spot || []).map(x => ({ ...x, date: d.date })), ...(d.ecg || []).map(x => ({ ...x, k: 'ecg', date: d.date }))]).sort((a, b) => b.at - a.at);
/** The days that change so that only the newest traces stay, as each is thousands of figures long. */
export function trim(days, most = KEPT) { const l = taken(days).filter(x => x.k === 'ecg').slice(most); return [...new Set(l.map(x => x.date))].map(date => { const gone = new Set(l.filter(x => x.date === date).map(x => x.at)), ecg = days[date].ecg.filter(x => !gone.has(x.at)); return [date, ecg.length ? ecg : null]; }); }
/** What Samsung Health has noticed in the last month and has not been put away: [{k, date}]. */
export function notices(days, now, seen = '') { return [['irr', 1], ['apnea', 2]].flatMap(([k, n]) => { const d = Object.values(days).filter(d => d[k] === n && d.date <= now && d.date > addDays(now, -30) && d.date > seen).map(d => d.date).sort().at(-1); return d ? [{ k, date: d }] : []; }); }
