// A year of nights as weeks of soft ridges: how much of the week was asleep, and how deeply, at each time of night.
import { addDays, weekStart } from './dates.js';
/** The picture runs from 18:00 to midday in steps of 12 minutes. */
export const FROM = -360, TO = 720, STEP = 12, N = (TO - FROM) / STEP;
const DEPTH = [.12, .62, .5, 1];
export function weeks(days, year, now) {
  const out = []; for (let a = weekStart(`${year}-01-01`); a <= `${year}-12-31` && a <= now; a = addDays(a, 7)) {
    const v = Array(N).fill(0), list = []; for (let i = 0; i < 7; i++) { const date = addDays(a, i), d = days[date], n = d?.night; if (!date.startsWith(String(year)) || date > now || !n) continue; list.push({ date, d });
      const segs = n.sg ? n.sg.map(([k, s, l]) => [DEPTH[k], n.on + s, n.on + s + l]) : [[.6, n.on, n.off]]; for (const [h, s, e] of segs) for (let j = Math.max(0, Math.floor((s - FROM) / STEP)); j < N && FROM + j * STEP < e; j++) { const p = FROM + j * STEP, part = Math.max(0, Math.min(e, p + STEP) - Math.max(s, p)) / STEP; v[j] += h * part; } }
    const m = v.map(x => list.length ? x / list.length : 0), soft = m.map((x, i) => ((m[i - 2] || 0) + 2 * (m[i - 1] || 0) + 3 * x + 2 * (m[i + 1] || 0) + (m[i + 2] || 0)) / 9);
    out.push({ from: a, list, v: soft, hours: list.length ? list.reduce((s, x) => s + x.d.sleep, 0) / list.length : null, on: list.length ? list.reduce((s, x) => s + x.d.night.on, 0) / list.length : null });
  }
  return out;
}
export const nightYears = days => [...new Set(Object.values(days).filter(d => d.night).map(d => d.date.slice(0, 4)))].sort().reverse();
