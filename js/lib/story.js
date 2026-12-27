// Everything on record as one line of months: four measures moving together, and the moments worth stopping for.
import { months, milestones, shift } from './insights.js';
import { kindOf } from './stats.js';
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
/** How strong the main lifts were each month, as a share of each one's best. Uses the best of the last three months, so a week of light work does not look like a loss. */
export function strength(index, exMap, ms) {
  const lifts = [...index].map(([id, ss]) => ({ x: exMap.get(id), ss })).filter(o => o.x && kindOf(o.x, o.ss) === 'weight' && o.ss.filter(s => s.e1rm).length >= 8).sort((a, b) => b.ss.length - a.ss.length).slice(0, 5); if (!lifts.length) return ms.map(() => null);
  const per = lifts.map(({ ss }) => { const by = new Map(); let top = 0; for (const s of ss) if (s.e1rm) { const m = s.date.slice(0, 7); by.set(m, Math.max(by.get(m) || 0, s.e1rm)); top = Math.max(top, s.e1rm); } return { by, top }; });
  return ms.map(m => { const l = per.map(p => { const v = Math.max(...[0, 1, 2].map(i => p.by.get(shift(m, -i)) || 0)); return v ? v / p.top * 100 : null; }).filter(v => v != null); return l.length ? Math.round(mean(l)) : null; });
}
export function timeline(S, exMap, index, now) {
  const by = new Map(), put = (d, k, v) => { if (!(v > 0) || d > now) return; const m = d.slice(0, 7), o = by.get(m) || by.set(m, {}).get(m); (o[k] ||= []).push(v); };
  for (const d of Object.values(S.days)) { put(d.date, 'sleep', d.sleep); put(d.date, 'steps', d.steps); } for (const b of S.bodyweight) put(b.date, 'kg', b.v); for (const w of S.workouts) put(w.date, 'days', 1);
  const all = [...by.keys()].sort(); if (all.length < 3) return null; const ms = []; for (let m = all[0]; m <= now.slice(0, 7); m = shift(m, 1)) ms.push(m);
  const avg = k => ms.map(m => mean(by.get(m)?.[k] || [])), lanes = [['kg', 'Weight'], ['sleep', 'Sleep'], ['steps', 'Steps']].map(([k, name]) => ({ k, name, v: avg(k) })); lanes.push({ k: 'str', name: 'Strength', v: strength(index, exMap, ms) });
  const at = new Map(), note = (m, title, sub, rank) => { const o = at.get(m); if (ms.includes(m) && (!o || o.rank < rank)) at.set(m, { title, sub, rank }); };
  const T = months(S.workouts, exMap, now), busy = T.reduce((a, m) => m.days > (a?.days || 0) ? m : a, null), heavy = T.reduce((a, m) => m.vol > (a?.vol || 0) ? m : a, null);
  if (S.workouts.length) { note(T[0].m, 'Your first workout', 'Where the training log begins', 9); if (busy?.days >= 4) note(busy.m, 'Your busiest month', `${busy.days} training days`, 8); if (heavy?.vol && heavy.m !== busy?.m) note(heavy.m, 'The most you lifted in a month', `${Math.round(heavy.vol / 1000).toLocaleString('en-GB')} tonnes`, 6); }
  for (const g of milestones(S.workouts, exMap, index).got) if (g.kind === 'lift') { if (+g.title.split(' ')[0] >= 60) note(g.date.slice(0, 7), g.title, 'For the first time', 5 + parseFloat(g.title) / 1000); } else if (g.kind === 'days' && /^(100|250|500|1,000|1,500|2,000) /.test(g.title)) note(g.date.slice(0, 7), g.title, 'And counting', 7);
  const top = (k, title, say, need) => { let b = -1; ms.forEach((m, i) => { const l = by.get(m)?.[k]; if (l?.length >= need && (b < 0 || mean(l) > mean(by.get(ms[b])[k]))) b = i; }); if (b >= 0 && ms.length > 5) note(ms[b], title, say(mean(by.get(ms[b])[k])), 7); };
  top('steps', 'Your most active month', v => `${Math.round(v).toLocaleString('en-GB')} steps a day`, 20); top('sleep', 'Your best month of sleep', v => `${Math.floor(v)} h ${Math.round(v % 1 * 60)} min a night`, 20);
  // No more than sixteen stops, the biggest first, so it stays a story.
  const keep = new Map([...at].sort((a, b) => b[1].rank - a[1].rank).slice(0, 16));
  return { ms, lanes: lanes.filter(l => l.v.filter(v => v != null).length >= 3), at: keep };
}
/** A lift against bodyweight, month by month: [{m, kg, v}]. Bodyweight comes from the nearest reading within six weeks. */
export function against(ss, bw, days) {
  const best = new Map(); for (const s of ss) if (s.e1rm) { const m = s.date.slice(0, 7), o = best.get(m); if (!o || s.e1rm > o.v) best.set(m, { m, v: s.e1rm, date: s.date }); }
  return [...best.values()].map(o => { let hit = null, d = 43; for (const b of bw) { const n = Math.abs(days(b.date, o.date)); if (n < d) { d = n; hit = b; } } return hit && { ...o, kg: hit.v }; }).filter(Boolean);
}
/** What the total weight lifted comes to, in things. [key, one, many, tonnes] */
export const THINGS = [['car', 'small car', 'small cars', 1.3], ['bus', 'double-decker bus', 'double-decker buses', 12.5], ['jet', 'jumbo jet', 'jumbo jets', 180]];
export function piles(workouts, exMap, now) { let sum = 0; const y = new Map(); for (const m of months(workouts, exMap, now)) { sum += m.vol; y.set(m.m.slice(0, 4), sum); } return { total: sum / 1000, years: [...y].map(([k, v]) => ({ y: k, t: v / 1000 })) }; }
export const count = (t, k) => Math.floor(t / THINGS.find(x => x[0] === k)[3]);
