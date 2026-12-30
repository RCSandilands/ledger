// Saunas, steam rooms and cold water: what was done, the timer that runs one, and the sums. No page here.
import { addDays, weekStart } from './dates.js';
/** id: name, hot or cold, usual minutes a round, the most the timer offers, icon, usual temperature in °C with its range */
export const KINDS = {
  sauna: ['Sauna', 'hot', 12, 30, 'flame', 80, [50, 110]], steam: ['Steam room', 'hot', 10, 30, 'steam', 45, [35, 60]], infra: ['Infrared sauna', 'hot', 20, 45, 'flame', 55, [35, 75]], tub: ['Hot tub', 'hot', 15, 45, 'steam', 38, [30, 42]],
  plunge: ['Cold plunge', 'cold', 2, 15, 'snow', 10, [0, 20]], shower: ['Cold shower', 'cold', 2, 10, 'snow', 15, [0, 25]],
};
export const nameOf = k => KINDS[k]?.[0] || 'Session', isHot = k => KINDS[k]?.[1] === 'hot';
/** The sessions of one day, earliest first. Anything that is not one is left out. */
export const heatOf = d => (Array.isArray(d?.heat) ? d.heat : []).filter(x => x && KINDS[x.k] && x.s > 0).sort((a, b) => (a.at || 0) - (b.at || 0));
export const secsOf = (l, hot) => l.filter(x => hot == null || isHot(x.k) === hot).reduce((a, x) => a + x.s, 0);
/** Seconds as people say them: "12 minutes", "1 minute 30 seconds". */
export function lasted(s) { s = Math.round(s); const m = Math.floor(s / 60), r = s % 60, n = (v, t) => `${v} ${t}${v === 1 ? '' : 's'}`; return m >= 10 || !r ? n(Math.max(1, Math.round(s / 60)), 'minute') : m ? `${n(m, 'minute')} ${n(r, 'second')}` : n(r, 'second'); }

/* The timer. It is worked out from when it began, so it is still right after the phone has slept or Ledger was closed. */
/** o: { k, at: ms it began, secs, rounds, gap: seconds out between rounds }. Gives each part of it, one after another. */
export function parts(o) { const l = []; let t = o.at; for (let i = 1; i <= o.rounds; i++) { l.push({ i, on: true, from: t, to: t += o.secs * 1000 }); if (i < o.rounds && o.gap > 0) l.push({ i, on: false, from: t, to: t += o.gap * 1000 }); } return l; }
export const phase = (o, now) => parts(o).find(p => now < p.to) || null;
/** Moves on to the next part now. What was left of this one is taken off, and what was really done is kept in `did`. */
export function skip(o, now) { const p = phase(o, now); if (!p) return o; const by = p.to - now, n = { ...o, at: o.at - by }; return p.on ? { ...n, less: (o.less || 0) + by } : n; }
/** Seconds spent in it so far, and how many rounds were begun. */
export function done(o, now) { const l = parts(o).filter(p => p.on && p.from < now), ms = l.reduce((a, p) => a + Math.min(now, p.to) - p.from, 0) - (o.less || 0); return { s: Math.max(0, Math.round(ms / 1000)), n: l.length }; }
/** For the lock screen: this part, and the ones to come so that it can go on by itself. */
export function onLock(o, now) {
  const l = o ? parts(o).filter(p => now < p.to) : []; if (!l.length) return null; const name = nameOf(o.k), say = p => ({ hold: p.to, total: Math.round((p.to - p.from) / 1000), what: p.on ? name : 'Time out', say: p.on ? o.rounds > 1 ? `Round ${p.i} of ${o.rounds}` : isHot(o.k) ? 'Come out sooner if you feel unwell' : 'Get out sooner if you feel unwell' : `Round ${p.i + 1} of ${o.rounds} is next` });
  return { to: 'heat', kind: 'heat', start: o.at, held: 0, n: l[0].i - (l[0].on ? 1 : 0), of: o.rounds, t: name, s: 'Finished', done: true, rest: 0, ...say(l[0]), then: l.slice(1).map(say) };
}

/** The last `n` weeks, oldest first: seconds hot and cold, and how many sessions. */
export function weeks(days, now, n = 8) {
  const from = weekStart(now); return Array.from({ length: n }, (_, i) => { const a = addDays(from, (i - n + 1) * 7), l = Array.from({ length: 7 }, (_, d) => heatOf(days[addDays(a, d)])).flat(); return { from: a, hot: secsOf(l, true), cold: secsOf(l, false), n: l.length }; });
}
/** Every session, newest first. */
export const all = days => Object.keys(days).filter(d => heatOf(days[d]).length).sort().reverse().flatMap(date => heatOf(days[date]).reverse().map(x => ({ ...x, date })));
/** The same line wherever a day is summed up. */
export function dayLine(d) { const l = heatOf(d); if (!l.length) return ''; const by = {}; for (const x of l) by[x.k] = (by[x.k] || 0) + x.s; return Object.entries(by).map(([k, s]) => `${nameOf(k)}, ${lasted(s)}`).join('. '); }
