// Two people on the same plan, each with their own phone. Each keeps their own log; what passes between them is a short list of what is done.
import { STATIONS, isDouble, makeEvent, refit, agenda, sess, fitsFor } from './events.js';
import { daysBetween, weekStart } from './dates.js';
import { owns } from './plan.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), median = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
export const newPair = (name, id, seat = 'a') => ({ id, name: name.trim().slice(0, 30), seat, split: {}, splitAt: 0, theirs: null });
/** Sessions best done together. In doubles that is the station work; otherwise the long one. */
export const joint = (p, w, d) => { const k = p.keys?.[d]; return p.kind === 'event' ? k === 'mix' || k === 'long' || k === 'brick' : true; };

/* ---------- who does what in doubles ---------- */
/** When to swap. Short turns keep both of you fresh. */
export const SWAP = { ski: 'Swap every 250 m', push: 'Swap at each turn', pull: 'Swap after each length', jump: 'Swap every 10 to 20 m', row: 'Swap once or twice', carry: 'Swap at 100 m', bag: 'Swap every 25 m', ball: 'Swap every 10 to 20 reps' };
/** Seconds each station takes this person at full distance, from sessions they did alone. */
export function rates(workouts, now) {
  const got = {}; for (const w of workouts) { if (w.with || daysBetween(w.date, now) > 180 || daysBetween(w.date, now) < 0) continue; for (const e of w.entries) { const s = STATIONS.find(x => x.ex === e.ex); if (!s) continue; for (const q of e.sets) { const part = s.d ? (q.d || 0) / s.d : (q.r || 0) / s.r; if (q.t > 0 && part >= .2 && part <= 1.5) { const v = q.t / part; if (v > s.avg * .35 && v < s.avg * 3) (got[s.k] ||= []).push(v); } } } }
  return Object.fromEntries(Object.entries(got).map(([k, l]) => [k, Math.round(median(l.slice(0, 5)))]));
}
/** My share of a station, 0 to 100. Whoever is quicker at it does more, within reason. */
export function suggest(k, mine, theirs) { const a = mine?.[k], b = theirs?.[k]; if (!a || !b) return 50; return clamp(Math.round(b / (a + b) * 100 / 5) * 5, 30, 70); }
/** What was agreed is kept from the first person's side, so both phones read the same numbers. */
export const myShare = (pair, k) => { const v = pair.split?.[k]; return v == null ? null : pair.seat === 'a' ? v : 100 - v; };
export const setShare = (pair, k, v, at) => ({ ...pair, split: { ...pair.split, [k]: pair.seat === 'a' ? v : 100 - v }, splitAt: at });
/** Half each until something is agreed, so both phones always say the same. */
export const shareOf = (pair, k) => myShare(pair, k) ?? 50;
/** A station's distance or reps cut in two, in amounts you can count. */
export function cut(step, share) {
  const f = (all, by) => { const a = Math.round(all * share / 100 / by) * by; return [a, all - a]; }; if (step.r) { const [a, b] = f(step.r, step.r >= 50 ? 5 : 1); return { r: [a, b] }; }
  if (step.d) { const m = Math.round(step.d * 1000), by = m >= 500 ? 50 : m >= 100 ? 10 : 5, [a, b] = f(m, by); return { d: [a / 1000, b / 1000] }; } return null;
}
/** Steps for a shared session: runs stay whole, stations are divided. */
export const shareSteps = (steps, pair) => steps.map(s => { if (s.run || s.gap || !STATIONS.some(q => q.k === s.k)) return s; const c = cut(s, shareOf(pair, s.k)); return c ? { ...s, part: c, swap: SWAP[s.k] } : s; });
/** What goes in this person's log for a step they shared. */
export const myPart = (s, t) => !s.part ? { s, t } : { s: { ...s, ...(s.part.d ? { d: s.part.d[0] } : { r: s.part.r[0] }), part: undefined }, t: t * (s.part.d ? s.part.d[0] / s.d : s.part.r[0] / s.r) };
export const shareText = (s, name, dist) => { const p = s.part, f = p.d ? dist : v => `${v} reps`, [a, b] = p.d || p.r; return !a ? `All ${name}` : !b ? 'All you' : `You ${f(a)}, ${name} ${f(b)}`; };

/* ---------- progress ---------- */
/** This person's finished sessions: Map 'w-d' → {date, mins, km, both}. */
export function doneOf(p, workouts) {
  const m = new Map(); for (const w of workouts) { if (!owns(p, w)) continue; const s = w.entries.flatMap(e => e.sets), t = w.start && w.end ? (w.end - w.start) / 6e4 : s.reduce((a, q) => a + (q.t || 0), 0) / 60; m.set(`${w.plan.w}-${w.plan.d}`, { date: w.date, mins: Math.round(clamp(t || 0, 0, 1500)), km: Math.round(s.reduce((a, q) => a + (q.d || 0), 0) * 10) / 10, both: !!w.with }); } return m;
}
export const pack = m => [...m].map(([k, v]) => [...k.split('-'), v.date.slice(2).replace(/-/g, ''), v.mins, Math.round(v.km * 10), v.both ? 1 : 0].join('.')).join(' ');
export function unpack(t) {
  const m = new Map(); for (const x of String(t || '').slice(0, 9000).split(' ')) { const q = x.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2})(\d{2})(\d{2})\.(\d{1,4})\.(\d{1,5})\.([01])$/); if (!q) continue; const date = `20${q[3]}-${q[4]}-${q[5]}`; if (Number.isNaN(Date.parse(date)) || m.size >= 400) continue; m.set(`${+q[1]}-${+q[2]}`, { date, mins: +q[6], km: +q[7] / 10, both: q[8] === '1' }); } return m;
}
/** The newest news from the other phone wins. So does the newest agreement about who does what. */
export function heard(pair, n, now) {
  const old = pair.theirs?.at || 0, q = { ...pair }; if (n.at >= old) q.theirs = { at: n.at, on: now, done: n.done, rates: n.rates || {} }; if ((n.splitAt || 0) > (pair.splitAt || 0)) { q.split = n.split; q.splitAt = n.splitAt; } return q;
}
/** Sessions they logged as done together that are not in this log. */
export const missing = (p, workouts) => { const mine = doneOf(p, workouts), out = []; for (const [k, v] of unpack(p.pair?.theirs?.done)) if (v.both && !mine.has(k)) { const [w, d] = k.split('-').map(Number); if (w < p.weeks && d <= (p.keys || p.days).length) out.push({ w, d, ...v }); } return out; };
/** Everything the joint page shows. */
export function together(p, workouts, now) {
  const me = doneOf(p, workouts), them = unpack(p.pair.theirs?.done), n = p.kind === 'event' ? p.keys.length : p.days.length, ev = p.kind === 'event' ? agenda(p) : null, rows = [];
  for (let w = 0; w < p.weeks; w++) { const slots = ev ? ev.filter(a => a.w === w).map(a => ({ d: a.d, date: a.date })) : Array.from({ length: n }, (_, d) => ({ d })), cells = slots.map(s => { const k = `${w}-${s.d}`, a = me.get(k), b = them.get(k); return { ...s, k, me: !!a, them: !!b, both: !!(a?.both || b?.both) && !!(a || b) }; }); rows.push({ w, cells, me: cells.filter(c => c.me).length, them: cells.filter(c => c.them).length, of: cells.length }); }
  const cur = ev ? clamp(Math.floor(daysBetween(weekStart(p.start), now) / 7), 0, p.weeks - 1) : Math.max(0, ...rows.filter(r => r.me || r.them).map(r => r.w)), sum = m => [...m.values()].reduce((a, v) => ({ n: a.n + 1, km: a.km + v.km, mins: a.mins + v.mins }), { n: 0, km: 0, mins: 0 });
  // Weeks in a row where both did at least half. This week counts once it is there, and does not break the run before that.
  const kept = r => r.of > 0 && r.me >= r.of / 2 && r.them >= r.of / 2; let run = 0, w = cur; if (rows[w] && !kept(rows[w])) w--; for (; w >= 0 && kept(rows[w]); w--) run++;
  const keys = new Set([...me, ...them].filter(([, v]) => v.both).map(([k]) => k));
  return { rows, cur, me: sum(me), them: sum(them), both: keys.size, run };
}
/** The next session worth doing together that neither has done. */
export function nextJoint(p, workouts, now) { if (p.kind !== 'event') return null; const me = doneOf(p, workouts), them = unpack(p.pair.theirs?.done); const a = agenda(p).find(a => a.date >= now && a.d < p.keys.length && joint(p, a.w, a.d) && !me.has(`${a.w}-${a.d}`) && !them.has(`${a.w}-${a.d}`) && !p.skip?.includes(`${a.w}-${a.d}`)); return a ? { ...a, s: sess(p, a.w, a.d) } : null; }
/** Time to say how it is going: something new since the last time, or nothing heard for a week. */
export const overdue = (p, now) => { const t = p.pair?.theirs?.on || p.pair?.since; return !t || daysBetween(t, now) >= 7; };
export const doubles = p => p.prog === 'hyrox' && isDouble(p.opts?.div);
/** The invitation. The same dates and days on both phones; level, kit and starting point stay each person's own. */
export const invite = (p, me) => ({ id: p.pair.id, from: me, seat: p.pair.seat === 'a' ? 'b' : 'a', split: p.pair.split, splitAt: p.pair.splitAt, event: { prog: p.prog, name: p.name, date: p.date, start: p.start, on7: p.on7, goal: p.opts.goal, run: p.opts.run, div: p.opts.div, also: p.opts.also || [] } });
/** Lays the other person's event out on this phone. */
export const joinEvent = (v, mine, ctx) => ({ ...makeEvent({ id: v.event.prog, name: v.event.name, start: v.event.start, date: v.event.date, on7: v.event.on7, goal: v.event.goal, run: v.event.run, div: v.event.div, also: v.event.also, ...mine }, ctx), pair: { ...newPair(v.from, v.id, v.seat), split: v.split, splitAt: v.splitAt } });
/** Moves a plan already joined to new dates or days, keeping what is this person's own. */
export function rejoin(p, v, ctx) { const n = joinEvent(v, { level: p.level, kit: p.kit, last: p.opts.last, gear: p.opts.gear, t5: p.opts.t5, len: p.opts.len, rounds: p.opts.rounds }, ctx), days = refit(p, n), same = p.date === n.date && p.on7.join() === n.on7.join() && p.keys.join() === n.keys.join() && p.start === n.start; return { ...p, name: n.name, date: n.date, start: n.start, weeks: n.weeks, on7: n.on7, also: n.also, keys: n.keys, days, ...(p.fit && { fit: fitsFor(p, n) }), v: n.v, easy: n.easy, skip: same ? p.skip : [], opts: { ...p.opts, goal: n.opts.goal, run: n.opts.run, div: n.opts.div, also: n.opts.also }, ...(!same && { moved: undefined, alt: undefined, slots: undefined }), pair: (v.splitAt || 0) > (p.pair.splitAt || 0) ? { ...p.pair, split: v.split, splitAt: v.splitAt } : p.pair }; }

