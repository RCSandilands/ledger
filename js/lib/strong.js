// The strength days inside a race plan, written out week by week: which lifts, how heavy, and what the circuit at the end is.
// Two versions of each session take turns, and the exercises change from phase to phase.
import { options, spares, canDo, estimate } from './plan.js';
import { canLadder } from './blocks.js';
import { fitItems } from './fit.js';

/* Main lifts through each phase, one entry a week. A list of reps climbs in weight; [sets, reps] stays the same throughout. */
const MAIN = {
  base: [[10, 8, 8, 6], [10, 8, 6, 6], [8, 8, 6, 6], [8, 6, 6, 6]], build: [[5, 5], [8, 6, 5, 5], [5, 5], [6, 5, 4, 4]], peak: [[6, 5, 4, 4], [5, 4, 4, 3], [5, 4, 3, 3]], taper: [[3, 5]],
  new: { base: [[3, 10], [3, 10], [3, 12]], build: [[4, 8], [4, 8], [4, 10]], peak: [[4, 6], [4, 6], [4, 8]], taper: [[2, 8]] },
};
/** The other lifts: sets, and the reps to aim between. */
const SIDE = { base: [[3, 10, 12], [3, 10, 12], [3, 12, 15]], build: [[3, 8, 10], [4, 8, 10], [4, 8, 10]], peak: [[3, 6, 8], [3, 6, 8], [3, 8, 10]], taper: [[2, 8, 10]] };
const REST = { base: 120, build: 150, peak: 150, taper: 120 };
const at = (l, i) => l[i < l.length ? i : l.length - 1 - (i - l.length) % Math.min(2, l.length)];
/* Slots: the main lift | one on its own | a superset | another superset. */
const PLAN = {
  lower: ['squat | lunge | hinge2 thrust', 'hinge | lunge | squat2 hams'], upper: ['press | ohp row2 | push pullsled', 'ohp | pull2 press2 | row2 core'], full: ['hinge | press2 row2 | lunge core', 'squat | ohp pull2 | hams core2'],
  legs: ['squat | lunge | hinge2 calves | core', 'hinge | lunge | thrust calves | core2'], body: ['squat2 | press row | hams core', 'hinge | ohp pull | lunge core2'],
};
/* Circuits. A number is a Hyrox station at that share of its race distance; run is in km. */
const LOOP = {
  lower: [[['run', .4], [7, .2], ['burpee', 8], [6, .3]], [[4, .3], [6, .3], ['run', .3], [3, .25]]],
  upper: [[[0, .3], ['plank', 0, 40], [4, .3], [5, .2]], [[4, .25], ['mountain climber', 24], [0, .25], [5, .25]]],
  full: [[['run', .4], [1, .5], [7, .25], [5, .3]], [[0, .4], [3, .3], [4, .4], [6, .4]]],
};
/* The short extra session. */
const CORE = [[['dead bug', 12], ['side plank', 0, 25], ['glute bridge', 15], ['thread the needle', 10], ['hip flexor stretch', 0, 30]], [['bird dog', 12], ['hollow hold', 0, 20], ['cobra', 8], ['open book', 10], ['figure four stretch', 0, 30]]];
const GROW = { base: [.6, .7, .8, .9], build: [1, 1, 1.15, 1.15], peak: [1, 1.15, 1.15], taper: [.75] }, ROUNDS = { base: [3, 3, 3, 4], build: [3, 4, 4, 4], peak: [4, 4, 4], taper: [2] };
const SPARE = [['stationary bike', { d: .5 }], ['mountain climber', { lo: 24, hi: 24 }], ['bodyweight squat', { lo: 20, hi: 20 }], ['skipping rope', { secs: 45 }], ['jumping jack', { secs: 40 }]];

/** weeks: [{ ph, i, kind }], one for each week: its phase, how far into it, and which session it is (or null). turn: how many of that kind came before.
 *  Gives items that each know which weeks they belong to, with that week's sets and reps. */
export function strength(weeks, o, ctx, station) {
  const kit = [...new Set([...o.kit, 'cardio'])], by = new Map(ctx.exercises.map(x => [x.id, x])), fresh = o.level === 'new', easy = o.easyOn || [], never = o.never || [], memo = {};
  const choices = slot => memo[slot] ||= options(slot, { ...ctx, kit, level: o.level, easyOn: easy, never }), ok = (id, used) => by.has(id) && !used.has(id) && !never.includes(id) && spares(by.get(id), easy), seen = {};
  // A length or a number of rounds chosen for every strength day. The last weeks are only ever made shorter.
  const suit = (l, ph) => { if (!o.len && !o.rounds) return l; const was = estimate({ items: l }), end = ph === 'taper'; return fitItems(l, { mins: o.len && (!end || o.len < was) ? o.len : 0, rounds: end ? 0 : o.rounds }, { drop: true }).filter(Boolean); };
  const byWeek = weeks.map(({ ph, i, kind }) => {
    if (!kind) return []; const turn = (seen[kind] = (seen[kind] ?? -1) + 1) % 2, used = new Set(), shift = ph === 'build' ? 1 : 0;
    if (kind === 'core') { const l = CORE[turn].filter(([id]) => ok(id, used)); return l.map(([ex, r, secs], j) => ({ ex, slot: 'fin', sets: 2, rest: 30, fin: true, ...(secs ? { lo: 1, hi: 1, secs: secs + (/plank|hold/.test(ex) ? Math.min(i, 3) * 5 : 0) } : { lo: r, hi: r }), ...(j < l.length - 1 && { pair: true }) })); }
    const take = (slot, main) => { const l = choices(slot).filter(x => !used.has(x.id)), x = l[main ? 0 : (shift + (kind === 'full' ? 1 : 0)) % Math.min(3, l.length || 1)]; if (x) used.add(x.id); return x; };
    const st = (k, share, load = 1) => { const s = station(k, o, share, fresh ? .7 : load); if (!ok(s.ex, used)) return null; used.add(s.ex); return { ex: s.ex, slot: 'fin', ...(s.d ? { lo: 1, hi: 1, d: s.d >= .1 ? Math.max(.05, Math.round(s.d * 20) / 20) : Math.max(.01, Math.round(s.d * 200) / 200) } : { lo: s.r, hi: s.r }), ...(s.w && { w: s.w }) }; };
    const [head, ...rest] = PLAN[kind][turn].split(' | '), m = take(head, true), scheme = at(fresh ? MAIN.new[ph] : MAIN[ph], i), [n, lo, hi] = at(SIDE[ph], i), out = [];
    if (m) out.push({ ex: m.id, slot: head, rest: REST[ph], ...(scheme.length > 2 && canLadder(m) ? { sets: scheme.length, reps: scheme, lo: Math.min(...scheme), hi: Math.max(...scheme) } : scheme.length > 2 ? { sets: scheme.length, lo: 8, hi: 12 } : { sets: scheme[0], lo: canLadder(m) ? scheme[1] : Math.max(8, scheme[1]), hi: canLadder(m) ? scheme[1] + (fresh ? 2 : 0) : 15 }) });
    const tie = l => l.map((x, j) => j < l.length - 1 ? { ...x, pair: true } : x);
    for (const g of rest) out.push(...tie(g.split(' ').map(slot => {
      if (slot === 'push') { if (!ok('push ups', used)) return null; used.add('push ups'); return { ex: 'push ups', slot: 'press2', sets: n, lo: 8 + Math.min(i, 3) * 2, hi: 8 + Math.min(i, 3) * 2, rest: 75 }; }
      if (slot === 'pullsled') { const s = st(2, .3); return s && { ...s, sets: n, rest: 75 }; }
      const x = take(slot); return x && { ex: x.id, slot, sets: n, lo: /core|calves/.test(slot) ? 12 : lo, hi: /core|calves/.test(slot) ? 15 : hi, rest: 75 };
    }).filter(Boolean)));
    const loop = LOOP[kind]?.[turn]; if (loop) {
      const k = at(GROW[ph], i), rounds = Math.max(2, at(ROUNDS[ph], i) - (fresh ? 1 : 0) - (kind === 'full' ? 1 : 0)), parts = [];
      for (const [what, v, secs] of loop) {
        let x = null; if (typeof what === 'number') x = st(what, v * k); else if (what === 'run') { const id = o.in ? 'running (treadmill)' : 'running (outdoor)'; if (ok(id, used)) { used.add(id); x = { ex: id, slot: 'fin', lo: 1, hi: 1, d: Math.max(.2, Math.round(v * k * 20) / 20) }; } } else if (ok(what, used) && canDo(by.get(what), kit)) { used.add(what); x = { ex: what, slot: 'fin', ...(secs ? { lo: 1, hi: 1, secs: Math.round((secs + i * 5) / 5) * 5 } : { lo: v, hi: v }) }; }
        if (!x) { const alt = SPARE.find(([id]) => ok(id, used) && canDo(by.get(id), kit)); if (alt) { used.add(alt[0]); x = { ex: alt[0], slot: 'fin', lo: 1, hi: 1, ...alt[1] }; } } if (x) parts.push(x);
      }
      let n = rounds; const with_ = n => [...out, ...tie(parts.map(x => ({ ...x, sets: n, rest: 90, fin: true })))]; while (n > 2 && estimate({ items: with_(n) }) > 70) n--; return suit(with_(n), ph);
    }
    return suit(out, ph);
  });
  const out = [], long = Math.max(0, ...byWeek.map(l => l.length));
  // g ties together the weeks that ask for the same reps, so a lift goes up from the last time it was done that way.
  for (let j = 0; j < long; j++) byWeek.forEach((l, w) => { const it = l[j]; if (!it) return; const { ex, slot, ...dose } = it, q = { from: w, to: w, g: dose.reps ? dose.reps.join() : `${dose.lo}-${dose.hi}`, ...dose }, same = out.find(x => x.ex === ex && x.at === j && x.slot === slot); if (same) same.ph.push(q); else out.push({ ex, slot, at: j, sets: it.sets, lo: it.lo, hi: it.hi, rest: it.rest, ...(it.fin && { fin: true }), ph: [q] }); });
  return out.map(({ at, ...x }) => x);
}
/** Before an item goes or moves: whatever was tied to it, week by week, must not end up tied to a stranger. */
export function loosen(items, j) {
  const it = items[j], off = (a, b) => { if (a?.pair && !b?.pair) delete a.pair; }; if (!it?.ph) return off(items[j - 1], it);
  for (const q of it.ph) for (let k = j - 1; k >= 0; k--) { const z = items[k].ph?.find(z => q.from >= z.from && q.from <= z.to); if (z) { off(z, q); break; } }
}
/** Carries someone's own changes over when a session is laid out again: swaps, things they took out and things they added. */
export function keepMine(was, day) {
  if (!was) return day; const swap = new Map(was.items.filter(i => i.was).map(i => [i.was, i.ex])), cut = new Set(was.cut || []), mine = was.items.filter(i => i.mine); if (!swap.size && !cut.size && !mine.length) return day;
  const kept = (q, old) => { const { from, to, g, sets, rest, pair } = q, { lo, hi, d, secs, w } = old.ph?.[0] || old; return Object.fromEntries(Object.entries({ from, to, g, sets, rest, pair, lo, hi, d, secs, w }).filter(([, v]) => v != null)); };
  const items = structuredClone(day.items).map(i => { const y = swap.get(i.ex); if (!y || day.items.some(q => q.ex === y)) return i; const old = was.items.find(q => q.was === i.ex); return { ...i, ex: y, was: i.ex, ...(i.fin && { ph: i.ph.map(q => kept(q, old)) }) }; });
  for (let j = items.length - 1; j >= 0; j--) if (cut.has(items[j].was || items[j].ex)) { loosen(items, j); items.splice(j, 1); }
  const weeks = [...new Set(items.flatMap(i => (i.ph || []).map(q => q.from)))];
  return { ...day, ...(cut.size && { cut: [...cut] }), items: [...items, ...mine.filter(i => !items.some(q => q.ex === i.ex)).map(i => ({ ...i, ph: weeks.map(w => ({ ...i.ph?.[0], from: w, to: w })) }))] };
}
