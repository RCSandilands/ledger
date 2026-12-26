// How a session is laid out: a warm-up, a main lift, exercises done in pairs, and a circuit to finish.
// The warm-up is worked out when a session is opened and never stored in a plan. Everything else is made of ordinary plan items: `pair` joins one to the next.
import { moveFor } from './moves.js';
import { noLoad } from './muscles.js';
import { canDo, spares, typeOf } from './plan.js';

export const SAY = {
  warm: ['Warm-up', 'Easy movement to get your joints and muscles ready.'], main: ['Main lift', 'The one that matters most today. Take your full rest between sets.'],
  single: ['On its own', 'Finish every set before you move on.'], super: ['Superset', 'One set of each, back to back, then rest.'], circuit: ['Circuit', 'Go through every move, rest, then go round again.'],
};
/** Items or workout entries as blocks: { kind, l: [...], at } where at is the place of the first one. */
export function blocksOf(items, main = (i, n) => n === 0 && (i.main || typeOf(i.slot) === 1 && !i.mins)) {
  const out = []; for (let n = 0; n < items.length;) { let e = n; while (items[e].pair && items[e + 1]) e++; const l = items.slice(n, e + 1); out.push({ kind: l.length > 2 ? 'circuit' : l.length > 1 ? 'super' : main(l[0], n) ? 'main' : 'single', l, at: n }); n = e + 1; } return out;
}
/** Blocks as they are shown: exercises done on their own, one after another, share a heading. */
export function bandsOf(items, main) { const out = []; for (const b of blocksOf(items, main)) { const p = out.at(-1); if (b.kind === 'single' && p?.kind === 'single' && !!p.l[0].mins === !!b.l[0].mins) p.l.push(...b.l); else out.push({ ...b, l: [...b.l] }); } return out; }
/** The heading and the one-line explanation above a block. */
export function sayBlock(b, rounds) { if (b.kind === 'single' && b.l[0].mins) return ['Cardio', 'Steady enough to hold a conversation.']; if (b.kind === 'single' && b.l.length > 1) return ['One at a time', 'Finish every set of one before you start the next.']; const [t, s] = SAY[b.kind]; return [b.kind === 'circuit' && rounds > 1 ? `Circuit, ${rounds} rounds` : t, s]; }

/* ---------- laying a session out ---------- */
/** Reps that come down as the weight goes up, by number of sets. */
export const LADDER = { 3: [10, 8, 6], 4: [10, 8, 8, 6], 5: [12, 10, 8, 8, 6] };
export const canLadder = x => !!x && !noLoad(x) && x.equip !== 'band' && x.category !== 'Cardio';
export const ladder = it => { const reps = LADDER[Math.max(3, Math.min(5, it.sets))]; return { ...it, sets: reps.length, reps, lo: Math.min(...reps), hi: Math.max(...reps) }; };
const LOW = new Set(['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors']), get0 = ctx => ctx.get || (m => id => m.get(id))(new Map(ctx.exercises.map(x => [x.id, x])));
/** Whether a session is mostly legs, mostly upper body, or both. */
export function halfOf(items, get) { let lo = 0, up = 0; for (const i of items) { const x = get(i.ex); if (!x || i.fin || x.category === 'Cardio') continue; x.muscles.p.some(m => LOW.has(m)) ? lo++ : /abs|obliques/.test(x.muscles.p[0]) ? 0 : up++; } return lo && up ? lo >= up * 2 ? 'lower' : up >= lo * 2 ? 'upper' : 'whole' : lo ? 'lower' : 'upper'; }
const ENGINE = [['rowing machine', { d: .25 }], ['ski machine', { d: .25 }], ['running (treadmill)', { d: .25 }], ['stationary bike', { d: .5 }], ['running (outdoor)', { d: .2 }], ['skipping rope', { secs: 45 }], ['jumping jack', { secs: 40 }]];
const WORK = { lower: [['kettlebell swing', 15], ['bodyweight squat', 20], ['burpee', 8], ['step up', 16], ['mountain climber', 30], ['glute bridge', 20]], upper: [['push ups', 12], ['farmers walk', 0, 40], ['plank', 0, 40], ['burpee', 8], ['band row', 15], ['mountain climber', 30], ['sit up', 15]], whole: [['burpee', 8], ['kettlebell swing', 15], ['farmers walk', 0, 40], ['push ups', 12], ['bodyweight squat', 20], ['mountain climber', 30]] };

/** A short circuit to finish on: two bits of cardio with an exercise after each. n shifts the choice so sessions differ. */
export function circuit(half, { rounds = 3, n = 0, taken = [], kit = [], easyOn = [], never = [] }, ctx) {
  const get = get0(ctx), used = new Set(taken), moves = new Set(taken.map(id => get(id)).filter(Boolean).map(moveFor)), ok = id => { const x = get(id); return x && !used.has(id) && !moves.has(moveFor(x)) && !never.includes(id) && canDo(x, kit) && spares(x, easyOn); };
  const turn = (l, k) => l.map((_, i) => l[(i + k) % l.length]), eng = ENGINE.filter(e => ok(e[0])), gym = kit.includes('cardio') ? eng.filter(e => /machine|treadmill|bike/.test(e[0])) : eng.filter(e => !/machine|treadmill|bike/.test(e[0])), E = turn(gym.length > 1 ? gym : eng, n).slice(0, 2), used2 = new Set(E.map(e => e[0])), W = turn(WORK[half].filter(w => ok(w[0]) && !used2.has(w[0])), n).slice(0, 2), out = [];
  const item = (ex, o) => ({ ex, slot: 'fin', sets: rounds, lo: 1, hi: 1, rest: 60, ...o, fin: true });
  for (let i = 0; i < 2; i++) { if (E[i]) out.push(item(E[i][0], E[i][1])); if (W[i]) out.push(item(W[i][0], W[i][1] ? { lo: W[i][1], hi: W[i][1] } : { secs: W[i][2] })); }
  return out.length > 2 ? out.map((x, i) => i < out.length - 1 ? { ...x, pair: true } : x) : [];
}
/** Turns a plain list into blocks: the first lift alone, the rest in pairs that do not get in each other's way, and a circuit in place of steady cardio. */
export function arrange(items, { aim = 'fit', level = 'some', kit = [], easyOn, never, finish, n = 0, rounds } = {}, ctx) {
  if (items.some(i => i.role || i.wk || i.ph || i.fin)) return items;
  const get = get0(ctx), bare = items.map(({ pair, ...i }) => i), lifts = bare.filter(i => !i.mins), cardio = bare.filter(i => i.mins), out = []; if (lifts.length < 2) return items;
  const left = [...lifts], alone = i => out.push(level !== 'new' && aim !== 'strength' && typeOf(i.slot) === 1 && !out.length && canLadder(get(i.ex)) ? ladder(i) : i); alone(left.shift());
  const p = i => get(i.ex)?.muscles.p || [], clash = (a, b) => p(a).some(m => p(b).includes(m)), bar = i => get(i.ex)?.equip === 'barbell';
  while (left.length) {
    const a = left.shift(); if (aim === 'strength' && typeOf(a.slot) === 1) { out.push(a); continue; }
    let j = left.findIndex(b => !clash(a, b) && !(bar(a) && bar(b)) && !(aim === 'strength' && typeOf(b.slot) === 1)); if (j < 0) j = left.findIndex(b => !(bar(a) && bar(b)) && !(aim === 'strength' && typeOf(b.slot) === 1)); if (j < 0) { out.push(a); continue; }
    const [b] = left.splice(j, 1), sets = Math.max(a.sets, b.sets), rest = Math.max(60, Math.min(90, b.rest || 75)); out.push({ ...a, sets, rest, pair: true }, { ...b, sets, rest });
  }
  const want = finish ?? cardio.length > 0, c = want ? circuit(halfOf(lifts, get), { rounds: rounds || (level === 'new' ? 2 : 3), n, taken: lifts.map(i => i.ex), kit, easyOn, never }, ctx) : [];
  return [...out, ...(c.length ? c : cardio)];
}

/* ---------- warming up ---------- */
const PULSE = [['stationary bike', { t: 90 }], ['rowing machine', { t: 60 }], ['ski machine', { t: 60 }], ['elliptical trainer', { t: 90 }], ['jumping jack', { t: 45 }], ['walking', { t: 120 }]];
const LOOSE = {
  lower: [['bodyweight split squat', { r: 8, side: 'leg' }], ['deep squat hold', { t: 30 }], ['glute bridge', { r: 12 }], ['downward dog', { r: 8 }], ['cat cow', { r: 8 }], ['hip flexor stretch', { t: 20, side: 'side' }], ['sit to stand', { r: 10 }]],
  upper: [['thread the needle', { r: 6, side: 'side' }], ['wall slide', { r: 10 }], ['push ups', { r: 6 }], ['band pull apart', { r: 12 }], ['open book', { r: 6, side: 'side' }], ['stick pass through', { r: 8 }], ['cat cow', { r: 8 }], ['doorway chest stretch', { t: 20 }]],
};
LOOSE.whole = [LOOSE.lower[0], LOOSE.upper[0], LOOSE.lower[2], LOOSE.upper[1], LOOSE.lower[1], LOOSE.upper[2], LOOSE.lower[4]];
/** Four easy things to do first, chosen for what the session trains. Never counted as sets. */
export function warmFor(items, { kit = [], easyOn = [], n = 0 } = {}, ctx) {
  const get = get0(ctx), done = new Set(items.map(i => i.ex)), ok = ([id]) => { const x = get(id); return x && !done.has(id) && canDo(x, kit) && spares(x, easyOn); }, half = halfOf(items, get);
  if (!items.some(i => { const x = get(i.ex); return x && x.category !== 'Cardio' && x.category !== 'Mobility'; })) return [];
  const pulse = PULSE.filter(ok), l = LOOSE[half].filter(ok), k = l.length ? n % l.length : 0, first = kit.includes('cardio') ? pulse[n % Math.max(1, pulse.filter(p => !/jack|walking/.test(p[0])).length)] : pulse.find(p => /jack|walking/.test(p[0]));
  return [first, ...Array.from({ length: Math.min(3, l.length) }, (_, i) => l[(k + i) % l.length])].filter(Boolean).map(([ex, o], i) => ({ ex, sets: i ? 2 : 1, ...o }));
}
export const warmMins = l => l.length ? Math.max(3, Math.round(l.reduce((a, i) => a + i.sets * ((i.t || i.r * 3) * (i.side ? 2 : 1) + 8), 0) / 60)) : 0;
const span = t => t < 60 ? `${t} seconds` : t % 60 ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : `${t / 60} ${t === 60 ? 'minute' : 'minutes'}`;
export const warmText = i => `${i.sets > 1 ? `${i.sets} sets of ` : ''}${i.t ? span(i.t) : `${i.r} reps`}${i.side ? ` on each ${i.side}` : ''}`;

/* ---------- in words ---------- */
/** "4 sets of 10, 8, 8 and 6 reps", "3 rounds of 250 m". */
export function doseText(it, round = false) {
  const unit = round ? 'round' : 'set', n = `${it.sets} ${unit}${it.sets === 1 ? '' : 's'}`;
  if (it.mins) return `${it.mins} minutes`; if (it.d) return `${n} of ${it.d < 1 ? `${Math.round(it.d * 1000)} m` : `${it.d} km`}`; if (it.secs) return `${n} of ${span(it.secs)}`;
  return `${n} of ${it.reps ? `${it.reps.slice(0, -1).join(', ')} and ${it.reps.at(-1)}` : it.lo === it.hi ? it.lo : `${it.lo} to ${it.hi}`} reps`;
}
const AREA = { chest: 'chest', upperback: 'back', shoulders: 'shoulders', quads: 'legs', hamstrings: 'legs', glutes: 'glutes', biceps: 'arms', triceps: 'arms', abs: 'core', obliques: 'core', lowerback: 'back', calves: 'calves' };
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
/** One or two sentences on what a session is for. */
export function purpose(items, get) {
  const B = blocksOf(items), first = B[0]?.kind === 'main' ? get(B[0].l[0].ex) : null, areas = l => [...new Set(l.flatMap(i => get(i.ex)?.muscles.p || []).map(m => AREA[m]).filter(Boolean))].slice(0, 3), pairs = B.filter(b => b.kind === 'super').flatMap(b => b.l), ones = B.filter(b => b.kind === 'single').flatMap(b => b.l).filter(i => !i.mins), end = B.at(-1)?.kind === 'circuit' ? B.at(-1) : null, steady = items.find(i => i.mins), out = [];
  if (first) out.push(`${first.name[0]}${first.name.slice(1).toLowerCase()} comes first, while you are fresh.`);
  const a = areas(pairs), b = areas(ones); if (a.length) out.push(`${first ? 'Then pairs' : 'Pairs'} for your ${list(a)}, with little standing about.`); else if (b.length) out.push(`${first ? 'Then work' : 'Work'} for your ${list(b)}, one exercise at a time.`);
  if (end) out.push(`A circuit${end.l.some(i => i.d) ? ' that gets you breathing hard' : ''} finishes it off.`); else if (steady && items.length > 1) out.push('Steady cardio finishes it off.');
  return out.join(' ');
}
/** One session written out for each phase, folded into items that know which weeks they belong to. */
export function layer(byPhase, spans, end) {
  const out = [], long = Math.max(...byPhase.map(l => l.length));
  for (let j = 0; j < long; j++) byPhase.forEach((l, i) => { const it = l[j]; if (!it || !spans[i]) return; const { ex, slot, ...dose } = it, q = { from: spans[i].from, to: spans[i].to, ...dose }, same = out.find(x => x.ex === ex && x.at === j); if (same) same.ph.push(q); else out.push({ ex, slot, at: j, sets: it.sets, lo: it.lo, hi: it.hi, rest: it.rest, ph: [q], end }); });
  return out.map(({ at, ...x }) => x);
}
