// Two people, one phone, taking turns. The other person's sets are kept apart from the log and handed over at the end.
/** Sets for the other person: what they did last time, or the same number of blank ones. mine: this phone's owner's sets. */
export function mateSets(mate, id, mine = []) {
  const last = mate?.log?.[id]?.sets, n = Math.max(1, mine.filter(s => !s.warm).length || last?.length || 3);
  return Array.from({ length: n }, (_, i) => { const p = last?.[i] || last?.at(-1), m = mine.filter(s => !s.warm)[i] || mine.at(-1) || { r: 10 }; return { w: p?.w || 0, r: p ? p.r || 0 : m.r || 0, ...((p?.d || m.d) && { d: p?.d || 0 }), ...((p?.t || m.t) && { t: p?.t || m.t }), done: false }; });
}
/** Gives every exercise a list for the other person. Says whether anything was added. */
export function ensure(w, mate) { let n = 0; if (w?.duo) for (const e of w.entries) if (!e.mate) { e.mate = { sets: mateSets(mate, e.ex, e.sets), known: !!mate?.log?.[e.ex] }; n++; } return n > 0; }
const open = l => l.findIndex(s => !s.done), count = l => l.filter(s => s.done && !s.warm).length;
/** Whose turn it is, and for which set. Whoever has done fewer sets goes, warm-ups first, and ties go to whoever starts. */
export function whose(w) {
  for (const e of w.entries) {
    const a = open(e.sets), b = open(e.mate?.sets || []); if (a < 0 && b < 0) continue;
    if (a >= 0 && b < 0) return { who: 'me', e, i: a }; if (b >= 0 && a < 0) return { who: 'mate', e, i: b };
    if (e.sets[a].warm) return { who: 'me', e, i: a }; const x = count(e.sets), y = count(e.mate.sets), who = x < y ? 'me' : y < x ? 'mate' : w.duo.first || 'me'; return { who, e, i: who === 'me' ? a : b };
  }
  return null;
}
/** Seconds of rest someone still needs before their next set. */
export const restLeft = (w, who, rest, now) => { const t = w.duo.last?.[who]; return t ? Math.max(0, Math.ceil(rest - (now - t) / 1000)) : 0; };
/** Splits a finished session: the other person's workout, or null if they ticked nothing. */
export function theirs(w, id, now) {
  const entries = w.entries.map(e => ({ ex: e.ex, sets: (e.mate?.sets || []).filter(s => s.done).map(({ done, left, at, ...s }) => ({ ...s, ...(left != null && { left }) })) })).filter(e => e.sets.length);
  return entries.length ? { id, date: w.date, start: w.start, end: now, name: w.name || '', entries } : null;
}
/** The person trained with, by name. Someone new starts with no weights; sessions still to be sent are never dropped. */
export const mateFor = (mate, name) => mate?.name === name ? mate : { rest: null, log: {}, out: mate?.out || [], name };
/** What is remembered about them: their last sets of each exercise, and sessions not yet sent. */
export function remember(mate, t) { const log = { ...(mate.log || {}) }; for (const e of t.entries) { const sets = e.sets.filter(s => !s.warm); if (sets.length) log[e.ex] = { date: t.date, sets: sets.map(({ w, r, d, t }) => ({ w, r, ...(d && { d }), ...(t && { t }) })) }; } return { ...mate, log, out: [...(mate.out || []), { ...t, who: mate.name }].slice(-20) }; }
/** This person's own latest sets, to give to someone they train with. */
export const numbers = (index, now, days = 180) => [...index].map(([ex, l]) => { const s = l.filter(q => q.sets.length).at(-1); return s && (Date.parse(now) - Date.parse(s.date)) / 864e5 <= days ? { ex, date: s.date, sets: s.sets.slice(0, 10).map(({ w, r, d, t }) => ({ w: w || 0, r: r || 0, ...(d && { d }), ...(t && { t }) })) } : null; }).filter(Boolean).slice(0, 150);
