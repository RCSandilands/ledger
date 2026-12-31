// When life gets in the way: time away, illness, a sore spot or a short day. The plan itself is not rewritten, so it goes back to normal by itself.
import { addDays } from './dates.js';
import { noLoad } from './muscles.js';
import { moveFor } from './moves.js';
import { options, canDo, spares, itemFor, itemAt, inWeek, easyWeek } from './plan.js';
/** Each is {kind, from, to, ...}. rest means no sessions fall on those days. */
export const PLACES = [['rest', 'No training', 'Your sessions wait for you'], ['room', 'Just a room', 'Nothing but floor space', []], ['hotel', 'A small gym', 'Dumbbells, a bench and cardio machines', ['dumbbell', 'bench', 'cardio']], ['gym', 'A full gym', 'Carry on as planned, on the days you choose', null]];
export const SPOTS = [['knees', 'Knees', 'a knee'], ['shoulders', 'Shoulders', 'a shoulder'], ['back', 'Lower back', 'your lower back']];
export const liveLife = (p, now, kind) => (p?.life || []).filter(l => l.from <= now && l.to >= now && (!kind || l.kind === kind));
/** A day no session should fall on. */
export const resting = (p, date) => (p?.life || []).some(l => l.rest && date >= l.from && date <= l.to);
export const ill = p => !!p?.life?.some(l => l.kind === 'ill');
/** Stopped today, for whatever reason. */
export const stopped = (p, now) => liveLife(p, now).some(l => l.rest);
/** The plan with one of these added, in place of any of the same kind. */
export const withLife = (p, l) => ({ ...p, life: [...(p.life || []).filter(x => x.kind !== l.kind), l] });
export const without = (p, kind) => ({ ...p, life: (p.life || []).filter(x => x.kind !== kind) });
/** Coming back from being ill. Under a week off: the first two sessions are light. Longer: that whole week is, and weights start lower. */
export function back(p, days, next, now, best) {
  const q = without(p, 'ill'); if (days < 3) return q; const w = next?.w ?? 0, cut = days > 20 ? .8 : days > 9 ? .9 : 0;
  if (days < 7) return { ...q, life: [...(q.life || []), { kind: 'gentle', from: now, to: addDays(now, 6) }] };
  const reset = { ...(p.reset || {}) }; if (cut) for (const d of p.days) for (const it of d.items) { const b = best(it.ex); if (b > 0 && !it.role && !it.mins) reset[it.ex] = { at: now, w: b * cut, why: 'Lighter, as you have been unwell. It builds back up from here.' }; }
  return { ...q, calm: easyWeek(p, w) ? p.calm || [] : [...new Set([...(p.calm || []), w])], reset };
}
/** The exercises for a session on this date, after anything going on is allowed for. Each changed one says what it stands in for. */
export function itemsOn(p, w, d, now, ctx) {
  let l = p.days[d].items.filter(i => inWeek(i, w)); const on = liveLife(p, now), sore = on.find(x => x.kind === 'sore')?.spots || [], away = on.find(x => x.kind === 'away' && x.kit), short = on.find(x => x.kind === 'short'), gentle = on.some(x => x.kind === 'gentle');
  if (!sore.length && !away && !short && !gentle) return { items: l.map(i => itemAt(i, w)), notes: [] };
  const map = ctx.exMap, kit = away ? away.kit : p.kit || ['barbell', 'dumbbell', 'bench', 'machines', 'bar', 'kettlebell', 'cardio'], notes = [], used = new Set(l.map(i => i.ex)), out = [];
  for (const raw of l) {
    const it = itemAt(raw, w), x = map.get(it.ex); if (!x) { out.push(it); continue; }
    if (spares(x, sore) && (!away || canDo(x, kit))) { out.push(it); continue; }
    const y = it.slot && options(it.slot, { ...ctx, kit, level: p.level, now, easyOn: sore }).find(y => !used.has(y.id) && !out.some(o => moveFor(map.get(o.ex)) === moveFor(y)));
    if (!y) { notes.push({ out: x.id }); if (!it.pair && out.at(-1)?.pair) { const { pair, ...q } = out.at(-1); out[out.length - 1] = q; } continue; } used.add(y.id);
    const n = itemFor(y, it.slot, p.aim, p.level), { role, wk, ph, end, reps, ...keep } = it; out.push(n.mins || it.mins || noLoad(y) ? { ...n, ...(it.pair && { pair: true }), ...(it.sets && !n.mins && { sets: Math.min(it.sets, 4) }), stands: x.id } : { ...keep, ex: y.id, lo: it.lo ?? n.lo, hi: it.hi ?? n.hi, stands: x.id }); notes.push({ out: x.id, in: y.id });
  }
  // Little left that can be done here: make it up with whatever can, legs and trunk included.
  const want = Math.min(4, l.length); for (const slot of ['press', 'row', 'squat', 'core', 'thrust', 'lunge', 'core2', 'hinge2']) if (out.length < want) { const y = options(slot, { ...ctx, kit, level: p.level, now, easyOn: sore }).find(y => !used.has(y.id) && !out.some(o => moveFor(map.get(o.ex)) === moveFor(y))); if (y) { used.add(y.id); out.push({ ...itemFor(y, slot, p.aim, p.level), extra: true }); } }
  l = out;
  if (short) l = shorten(l, short.mins);
  return { items: l, notes, gentle, short: short?.mins };
}
/** Fits a session into fewer minutes: the main lifts stay, small ones are paired up, then sets go, then the last exercises. */
export function shorten(items, mins) {
  let l = items.map(({ ph, end, ...i }) => i.mins ? { ...i, mins: Math.min(i.mins, 8) } : i); const time = () => l.reduce((a, i) => a + (i.mins || i.sets * (40 + (i.pair ? 15 : i.rest || 90)) / 60) + 1, 3);
  if (time() > mins) l = l.filter(i => !i.fin); if (time() > mins) l = l.filter(i => !i.mins || l.length < 3); if (l.at(-1)?.pair) { const { pair, ...q } = l.at(-1); l[l.length - 1] = q; }
  if (time() > mins) for (let i = 1; i < l.length - 1; i += 2) if (!l[i].pair && !l[i].mins && !l[i + 1].mins && !l[i].role) { l[i].pair = true; const n = Math.max(l[i].sets, l[i + 1].sets); l[i].sets = l[i + 1].sets = n; l[i + 1].rest = Math.min(l[i + 1].rest || 90, 75); }
  while (time() > mins) {
    const big = l.map((i, n) => [i, n]).filter(([i]) => i.sets > 2 && !i.role).sort((a, b) => b[0].sets - a[0].sets || b[1] - a[1])[0];
    if (big) { big[0].sets--; if (big[0].reps) big[0].reps = big[0].reps.slice(0, -1); const n = big[1], mate = l[n].pair ? l[n + 1] : l[n - 1]?.pair ? l[n - 1] : null; if (mate && mate.sets > 2) mate.sets = big[0].sets; }
    else if (l.length > 2) { l.pop(); if (l.at(-1).pair) delete l.at(-1).pair; } else { const s = l.find(i => i.rest > 90); if (s) s.rest = 90; break; }
  }
  return l;
}
/** What is going on, in a line. */
export function lifeLine(l, fmt) {
  if (l.kind === 'away') return l.rest ? `Away until ${fmt(l.to)}. Your sessions wait until you are back.` : `Away until ${fmt(l.to)}, ${l.kit ? 'with exercises that suit where you are' : 'training as planned'}.`;
  if (l.kind === 'ill') return 'Paused while you are unwell. Nothing is due, and nothing is missed.';
  if (l.kind === 'hold') return l.open ? 'Paused until you carry on. Nothing is due, and nothing is missed.' : `Paused until ${fmt(l.to)}. Nothing is due, and nothing is missed.`;
  if (l.kind === 'gentle' && l.after) return 'Lighter sessions this week, after your break.';
  if (l.kind === 'sore') return `Sparing ${l.spots.map(s => SPOTS.find(x => x[0] === s)[2]).join(' and ')} until ${fmt(l.to)}.`;
  if (l.kind === 'short') return `${l.mins} minutes today, with what matters most first.`;
  return 'Lighter sessions this week, as you were unwell.';
}
