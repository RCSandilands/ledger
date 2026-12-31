// Training plans: builds a few weeks of sessions, then sets each session's weights from what has really been lifted.
import { moveFor } from './moves.js';
import { e1rm, working, kindOf } from './stats.js';
import { STEP, BAR, noLoad } from './muscles.js';
import { addDays, daysBetween } from './dates.js';

export const AIMS = [['muscle', 'Build muscle', 'Moderate weights, more sets'], ['strength', 'Get stronger', 'Heavier weights, fewer reps, longer rests'], ['lean', 'Lose fat, keep muscle', 'Lift to hold on to muscle, with some cardio'], ['fit', 'General fitness', 'A balanced mix of lifting and cardio']];
export const KIT = [['barbell', 'Barbell and rack'], ['dumbbell', 'Dumbbells'], ['bench', 'Bench'], ['machines', 'Cables and machines'], ['bar', 'Pull-up bar'], ['kettlebell', 'Kettlebells'], ['bands', 'Resistance bands'], ['cardio', 'Cardio machines']];
export const LEVELS = [['new', 'New to it'], ['some', 'Some experience'], ['lots', 'Experienced']];
export const FOCUS = [['chest', 'Chest'], ['upperback', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['glutes', 'Glutes'], ['quads', 'Quads'], ['abs', 'Abs']];
// Each slot lists movements in order of preference. Type: 1 main lift, 2 assistance, 3 small muscle
const SLOT = {
  squat: [1, 'squat frontsquat smithsquat hacksquat legpress goblet splitsquat bandsquat airsquat sitstand'], squat2: [2, 'legpress hacksquat frontsquat goblet smithsquat bulgarian sumosquat bandsquat airsquat'], lunge: [2, 'bulgarian lunge splitsquat stepup barlunge smithlunge kblunge sidelunge'],
  hinge: [1, 'deadlift trapbar rdl sumodeadlift dbrdl dbdeadlift kbdeadlift bandrdl swing bridge'], hinge2: [2, 'rdl dbrdl goodmorning backext bandrdl swing bridge'], thrust: [2, 'hipthrust bridge kickback swing bandwalk'], hams: [3, 'lyingcurl seatedcurl nordic dbrdl bandrdl bridge'], quads: [3, 'legext lunge wallsit airsquat'], calves: [3, 'calfstand calfseat calfpress'],
  press: [1, 'bench dbbench smithbench chestpress bandpress pushup'], press2: [2, 'dbincline incline smithincline chestpress dbbench dip bandpress pushup'], fly: [3, 'crossover pecdeck fly lowfly inclinefly pushup'],
  ohp: [1, 'ohp seatedohp dbpress machinepress standpress smithohp arnold kbpress bandohp pushup'], side: [3, 'lateral cablelateral machinelateral seatedlateral bandlateral'], rear: [3, 'facepull rearfly reversedeck bandface bandapart'],
  row: [1, 'row cablerow dbrow tbar chestrow machinerow smithrow bandrow invertedrow'], row2: [2, 'dbrow cablerow machinerow chestrow tbar bandrow invertedrow'], pull: [1, 'pullup pulldown chinup assistpullup pulldownclose pulldownunder bandpulldown pullover'], pull2: [2, 'pulldown pulldownclose chinup straightarm pulldownunder bandpulldown pullover'],
  bi: [3, 'curl dbcurl cablecurl hammer machinecurl bandcurl'], bi2: [3, 'hammer inclinecurl preacher ropehammer dbpreacher concentration dbcurl bandcurl'], tri: [3, 'ropepushdown pushdown skull overheadext dbskull closebench bandpushdown benchdip'], tri2: [3, 'overheadext ropeoverhead skull trikick closebench bandpushdown benchdip dbskull'],
  core: [3, 'hangknee cablecrunch legraise wheel reversecrunch deadbug crunch'], core2: [3, 'cablecrunch crunch twist wheel pallof reversecrunch situp bandpallof kbwindmill birddog'], cardio: [4, 'rowerg bike run elliptical stairs walk skip jack'],
  power: [2, 'kbclean kbsnatch swing'], swing: [2, 'swing kbclean kbdeadlift'], cleanpress: [1, 'kbpress standpress dbpress'], bells: [3, 'kbwindmill kbhalo twist deadbug'], rise: [2, 'sitstand goblet stepup airsquat'], apart: [3, 'bandapart bandface facepull'], walk: [3, 'bandwalk clam sidelunge'], halo: [3, 'kbhalo'],
};
const DAYS = {
  a: ['Full body A', 'squat press row hinge2 side core bi'], b: ['Full body B', 'hinge ohp pull lunge tri core2 rear'], c: ['Full body C', 'squat2 press2 row2 thrust bi2 side core'],
  ua: ['Upper body A', 'press row ohp pull2 bi tri side'], la: ['Lower body A', 'squat hinge2 lunge hams calves core quads'], ub: ['Upper body B', 'ohp pull press2 row2 rear bi2 tri2'], lb: ['Lower body B', 'hinge squat2 thrust quads calves core2 hams'],
  push: ['Push', 'press ohp press2 side tri fly tri2'], pull: ['Pull', 'pull row rear row2 bi bi2 pull2'], legs: ['Legs', 'squat hinge2 squat2 hams calves core quads'],
  push2: ['Push B', 'ohp press2 press side fly tri2 tri'], pull2: ['Pull B', 'row pull2 rear hinge2 bi2 bi row2'], legs2: ['Legs B', 'hinge lunge thrust quads hams calves core2'],
};
export const typeOf = slot => SLOT[slot]?.[0] || 0;
export const splitFor = (days, level) => ({ 1: ['a'], 2: ['a', 'b'], 3: level === 'lots' ? ['push', 'pull', 'legs'] : ['a', 'b', 'c'], 4: ['ua', 'la', 'ub', 'lb'], 5: ['ua', 'la', 'push', 'pull', 'legs2'], 6: ['push', 'pull', 'legs', 'push2', 'pull2', 'legs2'] })[days];
export const WEEKDAYS = { 1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
// sets, low reps, high reps, rest in seconds
const DOSE = {
  muscle: { 1: [4, 6, 10, 150], 2: [3, 8, 12, 105], 3: [3, 10, 15, 75] }, strength: { 1: [5, 3, 5, 210], 2: [3, 6, 8, 150], 3: [3, 8, 12, 90] },
  lean: { 1: [3, 5, 8, 150], 2: [3, 8, 12, 90], 3: [2, 12, 15, 60] }, fit: { 1: [3, 8, 12, 105], 2: [3, 10, 12, 75], 3: [2, 12, 15, 60] },
};
const BENCHY = new Set('bench closebench incline decline dbbench dbincline dbdecline fly inclinefly dbpress seatedohp arnold bulgarian hipthrust inclinecurl concentration skull dbskull benchdip preacher dbpreacher chestrow pullover seatedlateral'.split(' '));
const NEEDS_BAR = new Set('pullup chinup hangknee hangleg invertedrow'.split(' ')), NEEDS_GYM = new Set('dip assistpullup backext wheel pallof nordic'.split(' '));
export function canDo(x, kit) {
  const m = moveFor(x), K = k => kit.includes(k);
  if (x.category === 'Cardio') return ['run', 'walk', 'skip', 'jack', 'burpee'].includes(m) && !/treadmill|incline/i.test(x.name) ? true : K('cardio');
  if (BENCHY.has(m) && !K('bench') && x.equip !== 'machine') return false;
  if (NEEDS_BAR.has(m)) return K('bar') || K('machines'); if (NEEDS_GYM.has(m)) return K('machines');
  return x.equip === 'bodyweight' || K({ barbell: 'barbell', ez: 'barbell', dumbbell: 'dumbbell', kettlebell: 'kettlebell', band: 'bands', machine: 'machines', cable: 'machines' }[x.equip]);
}
/** Movements that load a sore spot most. Going easy on it leaves these out and takes the next choice down. */
export const EASY = [['knees', 'Knees'], ['shoulders', 'Shoulders'], ['back', 'Lower back']];
const AVOIDS = { knees: 'lunge splitsquat bulgarian barlunge smithlunge sidelunge stepup legext jumpsquat boxjump frontsquat hacksquat wallsit skip jack burpee kblunge', shoulders: 'dip benchdip uprow ohp seatedohp smithohp standpress skull fly inclinefly pullover bench bandohp kbpress kbsnatch kbwindmill kbhalo', back: 'deadlift sumodeadlift rackpull goodmorning rdl row tbar squat frontsquat backext swing kbdeadlift situp bandrdl kbclean kbsnatch kbpress kbwindmill' };
export const spares = (x, easyOn = []) => !easyOn.some(k => AVOIDS[k].split(' ').includes(moveFor(x)));
export const STYLES = [['', 'Choose for me', 'Whatever suits your number of days'], ['full', 'Full body', 'Everything, every session'], ['ul', 'Upper and lower', 'Alternate the two halves'], ['ppl', 'Push, pull, legs', 'Pressing, pulling and leg days'], ['parts', 'One area a day', 'Chest, back, legs, shoulders, arms']];
const PARTS = [['Chest', 'press press2 fly tri core'], ['Back', 'pull row row2 rear bi'], ['Legs', 'squat hinge2 lunge hams calves quads'], ['Shoulders', 'ohp side rear press2 core2'], ['Arms', 'bi tri bi2 tri2 core'], ['Glutes and hamstrings', 'thrust hinge lunge hams core']];
export function styleSplit(style, days) {
  const cycle = l => Array.from({ length: days }, (_, i) => l[i % l.length]);
  return style === 'full' ? cycle(['a', 'b', 'c']) : style === 'ul' ? cycle(['ua', 'la', 'ub', 'lb']) : style === 'ppl' ? cycle(['push', 'pull', 'legs', 'push2', 'pull2', 'legs2']) : style === 'parts' ? PARTS.slice(0, days) : null;
}
const ODD = /one.?arm|single.?(arm|leg)|deficit|paused|21s|box squat|squeeze|assisted|zercher|cross body|weighted/i;
/** How often an exercise was done in the last eighteen months. Asked for every slot of every session, so counted once. */
const counts = new WeakMap();
function often(index, now, id) { let c = counts.get(index); if (!c || c.now !== now) counts.set(index, c = { now, m: new Map() }); const l = index.get(id); if (!l) return 0; const was = c.m.get(id); if (was && was.l === l && was.k === l.length) return was.n; const from = addDays(now, -540), n = l.filter(s => s.date >= from).length; c.m.set(id, { l, k: l.length, n }); return n; }
/** Exercises for a slot, best first: movements people do most, then ones this person already trains. */
export function options(slot, { exercises, index, kit, level = 'some', now, used = new Map(), easyOn = [], must = [], never = [] }) {
  const order = SLOT[slot]?.[1].split(' '); if (!order) return [];
  return exercises.map(x => {
    const at = order.indexOf(moveFor(x)); if (at < 0 || never.includes(x.id) || !canDo(x, kit) || !spares(x, easyOn) || (level === 'new' && /nordic|pullup|chinup|skull/.test(order[at]) && order.length > at + 1)) return null;
    const n = often(index, now, x.id);
    return { x, s: (must.includes(x.id) && !used.get(x.id) ? 40 : 0) + (n ? 2.2 + Math.log2(n + 1) * .9 : 0) - at * 1.05 - (!n && !x.lib ? 1 : 0) - (/sprint/i.test(x.name) ? 2 : 0) - (ODD.test(x.name) && !n ? 3 : ODD.test(x.name) ? .8 : 0) - (used.get(x.id) || 0) * (/band|kettlebell/.test(x.equip) ? .9 : SLOT[slot][0] === 1 ? 3 : 5) - (/cycling \(outdoor/i.test(x.name) ? 2 : 0) - (noLoad(x) && kit.length > 2 && !/pull|chin|core/.test(slot) ? 3 : 0) };
  }).filter(Boolean).sort((a, b) => b.s - a.s).map(o => o.x);
}
export const slotOf = x => { const m = moveFor(x); return Object.keys(SLOT).find(k => SLOT[k][1].split(' ').includes(m)); };
export function itemFor(x, slot, aim, level = 'some', dose = DOSE[aim]) {
  const type = SLOT[slot]?.[0] || 3; if (type === 4 || x.category === 'Cardio') return { ex: x.id, slot, sets: 1, mins: aim === 'lean' ? 15 : 12 };
  let [sets, lo, hi, rest] = dose[type]; if (level === 'new') { sets = Math.min(3, sets); if (type === 1) { lo = Math.max(5, lo); hi = Math.max(8, hi); } } if (level === 'lots' && type === 2) sets++;
  if (noLoad(x) && (type !== 1 || lo < 6 && !NEEDS_BAR.has(moveFor(x)))) { lo = Math.max(8, lo); hi = Math.max(15, hi); }
  return { ex: x.id, slot, sets, lo, hi, rest };
}
export function build(o, ctx) {
  const { aim, days, level, mins, weeks, kit, focus = [], easyOn = [], must = [], never = [] } = o, used = new Map(), room = { 30: 4, 45: 5, 60: 6, 75: 7 }[mins], move = o.cardio ?? (aim === 'lean' || aim === 'fit');
  const out = (o.split || styleSplit(o.style, days) || splitFor(days, level)).map(k => {
    const [name, list] = Array.isArray(k) ? k : DAYS[k], taken = new Set(), items = [];
    // Work down the list, passing over anything the kit rules out, until the session is full.
    for (const slot of [...list.split(' '), 'core', 'lunge', 'thrust', ...(move ? ['cardio'] : [])]) {
      if (slot !== 'cardio' && items.length >= room - (move ? 1 : 0)) continue;
      const x = options(slot, { ...ctx, kit, level, used, easyOn, must, never }).find(x => !taken.has(moveFor(x)) && !taken.has(x.id)); if (!x) continue;
      taken.add(x.id).add(moveFor(x)); used.set(x.id, (used.get(x.id) || 0) + 1); const it = itemFor(x, slot, aim, level, o.dose);
      if (it.sets > 1 && focus.some(f => (f === 'arms' ? ['biceps', 'triceps'] : [f]).some(m => x.muscles.p.includes(m)))) it.sets++;
      items.push(it);
    }
    for (let i = items.length - 1; estimate({ items }) > mins + 5 && items.length > 3 && i > 1; i--) if (!items[i].mins) { if (items[i].sets > 3) items[i].sets--; else items.splice(i, 1); }
    // Still long: take single sets off whichever exercise has most, never below two.
    while (estimate({ items }) > mins + 5) { const big = items.filter(i => i.sets > 2).sort((a, b) => b.sets - a.sets)[0]; if (!big) break; big.sets--; }
    return { name, items };
  });
  if (o.lay) out.forEach((d, n) => { d.items = o.lay(d.items, { aim, level, kit, easyOn, never, n }, ctx); });
  return { days: out, weeks, aim, level, kit, mins, focus, ...(easyOn.length && { easyOn }), ...(never.length && { never }) };
}
/** Sets a week for each muscle, the way the rest of the app counts them. */
export function planSets(p, exMap, w = 0) { const m = {}; for (const d of p.days) for (const it of d.items) { const x = exMap.get(it.ex); if (!x || it.mins || x.category === 'Cardio' || !inWeek(it, w)) continue; for (const k of x.muscles.p) m[k] = (m[k] || 0) + itemAt(it, w).sets; for (const k of x.muscles.s) m[k] = (m[k] || 0) + itemAt(it, w).sets / 2; } return m; }
/** Seconds one set takes. */
export const setSecs = i => i.d ? i.d * 300 : i.secs || 40;
export const estimate = d => Math.round(d.items.reduce((a, i) => a + (i.mins || i.sets * (setSecs(i) + (i.pair ? 15 : i.rest || 90)) / 60) + (i.fin ? .3 : 1), 3) / 5) * 5;

/** Sets for the week it is: fewer in an easier one, unless someone chose the number themselves. */
export const setsIn = (it, easy) => easy && !it.own && !it.mins && !it.wk && !it.role ? Math.max(Math.min(2, it.sets), Math.ceil(it.sets * .6)) : it.sets;
/** Minutes a session takes in a given week. */
export const minsIn = (p, w, items) => estimate({ items: items.map(i => ({ ...i, sets: setsIn(i, easyWeek(p, w)) })) });
/** Easier weeks come every fourth week, or at the end of a shorter plan. */
export const easyWeek = (p, w) => p.calm?.includes(w) ? true : p.easy ? p.easy.includes(w) || w >= p.weeks - 1 : p.weeks >= 4 && ((w + 1) % 4 === 0 || w + 1 === p.weeks && p.weeks % 4 > 1);
export const inReserve = (p, w) => easyWeek(p, w) ? 4 : Math.max(1, (p.level === 'new' ? 3 : 3 - (w % 4)));
export const weekNote = (p, w) => easyWeek(p, w) ? 'Easier week. Fewer sets and lighter weights, so you recover.' : `Stop each set when you could do about ${inReserve(p, w)} more.`;

const roundTo = (v, s) => Math.round(v / s) * s, down = (v, s) => Math.floor(v / s + 1e-9) * s;
/** The sets to aim for today, and why. sessions: this exercise's history, oldest first, each with wid, date, sets.
 *  mine: this plan's finished workouts, as a Map from workout to week. */
export function prescribe(x, it, p, w, sessions = [], mine = new Map(), now) {
  const part = i => it.ph ? (q => q?.g ?? it.ph.indexOf(q))(phaseAt(it, i)) : 0, here = part(w); if (it.ph) { mine = new Map([...mine].filter(([, i]) => part(i) === here)); it = itemAt(it, w); }
  const raw = sessions; sessions = sessions.filter(s => s.sets.length && (it.mins || s.sets.some(q => q.r > 0)));
  if (it.wk) { const v = weekly(it, w); return { sets: v ? Array.from({ length: v[0] }, () => ({ w: 0, r: v[1] })) : [], why: v?.[2] || '' }; }
  if (it.mins) return { sets: [{ w: 0, r: 0, t: it.mins * 60, d: 0 }], why: '' };
  const easy = easyWeek(p, w), n = setsIn(it, easy);
  // Circuits go by distance, time or a set number of reps. The weight is whatever was used last.
  if (it.fin || it.d || it.secs) { const top = it.w ?? (raw.filter(s => s.sets.length && s.top > 0).at(-1)?.top || 0); return { sets: Array.from({ length: n }, () => ({ w: noLoad(x) ? 0 : top, r: it.d || it.secs ? 0 : it.lo, ...(it.d && { d: it.d }), ...(it.secs && { t: it.secs }) })), why: '' }; }
  const step = STEP[x.equip] || 2.5, big = /barbell|machine/.test(x.equip) && /squat|hinge|thrust/.test(it.slot || '') ? step * 2 : step, all = (wt, r) => Array.from({ length: n }, () => ({ w: wt, r }));
  const bw = noLoad(x) && !sessions.some(s => s.top > 0), last = sessions.at(-1), ours = sessions.filter(s => mine.has(s.wid) && !easyWeek(p, mine.get(s.wid))).at(-1), gap = last ? daysBetween(last.date, now) : 0;
  if (it.reps && !bw && x.equip !== 'band') return climb(it, { p, w, easy, n, step, big, ours: gap <= 28 ? ours : null, last, gap, sessions, now, mine, x });
  const lift = (v, note) => ({ sets: all(Math.max(0, easy ? roundTo(v * .9, step) : v), it.lo), why: easy ? 'About 10% lighter than usual.' : note });
  // A fresh start someone agreed to holds until the lift has been done once since. Sets from before it no longer set the weight.
  const rs = p.reset?.[x.id]; if (rs && !bw && !(ours && ours.date >= rs.at)) return lift(Math.max(BAR[x.equip] || 0, roundTo(rs.w, step)), rs.why);
  if (!last) return { sets: all(0, it.lo), why: bw ? x.equip === 'band' ? 'First time. Pick a band that leaves you a few reps spare.' : 'First time. Do as many clean reps as you can, leaving a few spare.' : 'First time. Pick a weight you could lift about 3 more times.' };
  if (bw) { const best = Math.max(...(ours || last).sets.map(s => s.r)); return { sets: all(0, easy ? Math.max(3, Math.round(best * .7)) : x.equip === 'band' && best >= 20 ? 12 : Math.max(3, Math.min(best + (ours ? 1 : 0), 30))), why: x.equip === 'band' && best >= 20 && !easy ? 'You can do 20 now, so move to a thicker band and start again from 12.' : ours && !easy ? 'One more rep than last time.' : '' }; }
  if (ours && gap <= 28) {
    const top = ours.top, S = ours.sets.filter(s => s.w >= top * .95), reps = S.map(s => s.r), low = Math.min(...reps), full = S.length >= Math.min(it.sets, 3), said = S.map(s => s.left).filter(v => v != null), room = said.length === S.length ? Math.min(...said) : -1;
    if (full && low >= it.hi) return lift(top + big, `Up from ${top} kg. You hit the top of the range last time.`);
    if (full && low >= it.lo && room > inReserve(p, mine.get(ours.wid))) return lift(top + step, `Up from ${top} kg. You had ${room > 3 ? '4 or more' : room} left on every set.`);
    if (reps.reduce((a, b) => a + b, 0) / reps.length < it.lo - 1) return lift(roundTo(Math.max(step, top * .95), step), `Down from ${top} kg, so you can reach ${it.lo} reps.`);
    if (said.at(-1) === 0 && !easy) return { ...lift(top, `Same weight and reps as last time, as your last set took everything.`), sets: all(top, Math.min(it.hi, Math.max(it.lo, low))) };
    return { ...lift(top, `Same weight as last time. Beat ${low} ${low === 1 ? 'rep' : 'reps'} on every set.`), sets: all(easy ? roundTo(top * .9, step) : top, easy ? it.lo : Math.min(it.hi, Math.max(it.lo, low + 1))) };
  }
  const recent = sessions.filter(s => daysBetween(s.date, now) <= 75), pool = recent.length ? recent : sessions.filter(s => daysBetween(s.date, now) <= 400), best = Math.max(0, ...(pool.length ? pool : [last]).map(s => s.e1rm));
  if (!best) { const top = last.top; return lift(gap > 60 ? roundTo(top * .85, step) : top, gap > 60 ? 'Lighter than before, as it has been a while.' : 'The weight you used last time.'); }
  const mid = Math.round((it.lo + it.hi) / 2), v = best * (recent.length ? 1 : .85) / (1 + (mid + inReserve(p, w)) / 30), wt = Math.max(BAR[x.equip] || 0, down(recent.length || !last.top ? v : Math.min(v, last.top * .9), step)); // after a long break, at least a tenth lighter than last time
  return { sets: all(easy ? roundTo(wt * .9, step) : wt, mid), why: easy ? 'About 10% lighter than usual.' : recent.length ? `Worked out from your best recent set.` : `Set lighter, as you last did this ${Math.round(gap / 30)} months ago.` };
}
/** Reps that come down set by set while the weight goes up. The last set is the one that has to grow; the rest are worked out from it. */
function climb(it, { p, w, easy, n, step, big, ours, last, gap, sessions, now, mine, x }) {
  const reps = easy ? it.reps.slice(0, n) : it.reps, low = Math.min(...it.reps), res = inReserve(p, w), part = r => 1 / (1 + (r + (easy ? 2 : res)) / 30), least = BAR[x.equip] || 0;
  const from = (top, why) => { const T = easy ? top * .9 : top; let hold = 0; return { sets: reps.map(r => { const v = Math.max(least, Math.min(top, roundTo(T * part(r) / part(low), step))); hold = Math.max(hold, v); return { w: hold, r }; }), why: easy ? 'An easier week, so the heaviest set is left out.' : why }; };
  const rs = p.reset?.[x.id]; if (rs && !(ours && ours.date >= rs.at)) return from(roundTo(rs.w, step), rs.why);
  if (!last) return { sets: reps.map(r => ({ w: 0, r })), why: 'First time. Start light, and add a little each set as the reps come down.' };
  if (ours) {
    const top = ours.top, S = ours.sets, met = S.length >= it.reps.length && it.reps.every((r, i) => S[i].r >= r), short = it.reps.reduce((a, r, i) => a + Math.max(0, r - (S[i]?.r ?? r)), 0);
    if (met && S.at(-1).left !== 0) return from(top + (S.at(-1).left >= 4 ? big * 2 : big), `Up from ${top} kg on your last set. You got every rep last time.`);
    if (met) return from(top, 'Same weights as last time, as your last set took everything.');
    if (short > it.reps.length) return from(roundTo(Math.max(step, top * .95), step), `A little lighter than ${top} kg, so you can get every rep.`);
    return from(top, 'Same weights as last time. Get every rep and they go up.');
  }
  const recent = sessions.filter(s => daysBetween(s.date, now) <= 75), pool = recent.length ? recent : sessions.filter(s => daysBetween(s.date, now) <= 400), best = Math.max(0, ...(pool.length ? pool : [last]).map(s => s.e1rm));
  if (!best) return from(roundTo(last.top * (gap > 60 ? .85 : 1), step), gap > 60 ? 'Lighter than before, as it has been a while.' : 'Built up to the weight you used last time.');
  return from(Math.max(least, down(recent.length || !last.top ? best * part(low) : Math.min(best * .85 * part(low), last.top * .9), step)), recent.length ? 'Worked out from your best recent set.' : `Set lighter, as you last did this ${Math.round(gap / 30)} months ago.`);
}
/** Some exercises follow a set course, week by week, and sit out the weeks they are not needed. */
export const weekly = (it, w) => it.wk[Math.min(w, it.wk.length - 1)];
/** In a phased programme an exercise has a range of weeks for each phase it appears in, with that phase's sets and reps. */
export const phaseAt = (it, w) => { const last = Math.max(...it.ph.map(q => q.to)); return it.ph.find(q => w >= q.from && w <= q.to) || (w > last && last === it.end ? it.ph.find(q => q.to === last) : null); };
export const itemAt = (it, w) => { if (it.ph) { const { from, to, ...q } = phaseAt(it, w) || it.ph[0]; return { ...it, ...q }; } const v = it.wk && weekly(it, w); return v ? { ...it, sets: v[0], lo: v[1], hi: v[1] } : it; };
export const inWeek = (it, w) => it.ph ? !!phaseAt(it, w) : !it.wk || !!weekly(it, w);
export const phaseOf = (p, w) => p.phases?.find(q => w >= q.from && w <= q.to) || null;
const key = (w, d) => `${w}-${d}`;
/** Whether a workout ticks off a session of this plan. After going back to an earlier week, what was done there before no longer does. */
export const owns = (p, w) => w.plan?.id === p.id && !p.redo?.some(r => w.plan.w >= r.w && (w.start || Date.parse(w.date)) < r.at);
/** Where someone is in a plan: sessions done or skipped, and the next one. */
export function progress(p, workouts) {
  const done = new Map(workouts.filter(w => owns(p, w)).map(w => [key(w.plan.w, w.plan.d), w])), skip = new Set(p.skip || []); let next = null, passed = 0;
  for (let w = 0; w < p.weeks; w++) for (let d = 0; d < p.days.length; d++) { const k = key(w, d); if (done.has(k) || skip.has(k)) passed++; else next ||= { w, d }; }
  return { done, skip, next, total: p.weeks * p.days.length, passed, count: done.size };
}
/** A session's name. In a numbered plan it counts up: Lower body 1, Lower body 2. */
export const nameAt = (p, w, d) => { const x = p.days[d], n = x?.names?.[w]; if (n) return p.num ? `${n} ${x.names.slice(0, w + 1).filter(m => m === n).length}` : n; return !x ? '' : p.num && x.items.length ? `${x.name} ${w + 1}` : x.name; };
/** The date the next session falls on, from the weekdays chosen (0 is Monday). */
export function dueDate(p, workouts, now) {
  const trained = workouts.some(w => w.date === now && w.plan?.id === p.id), wd = d => (Math.floor(new Date(d + 'T00:00:00Z') / 864e5) + 3) % 7;
  for (let i = trained ? 1 : 0; i < 120; i++) { const d = addDays(now, i); if ((p.on7?.length ? p.on7 : [0, 2, 4]).includes(wd(d)) && !(p.life || []).some(l => l.rest && d >= l.from && d <= l.to)) return d; } return now;
}
export const targetText = it => it.mins ? `${it.mins} minutes` : it.d ? `${it.sets} × ${it.d < 1 ? `${Math.round(it.d * 1000)} m` : `${it.d} km`}` : it.secs ? `${it.sets} × ${it.secs} seconds` : it.reps ? it.reps.join(', ') : `${it.sets} × ${it.lo === it.hi ? it.lo : `${it.lo} to ${it.hi}`}`;
