// The weekly look at a lifting plan: what the last few weeks say, and a few changes to agree to or pass on. Nothing changes unless someone says yes.
import { addDays, daysBetween, weekStart } from './dates.js';
import { progress, easyWeek, options, itemFor, planSets, estimate } from './plan.js';
import { muscleSets, kg } from './stats.js';
import { MUSCLES, STEP, BAR } from './muscles.js';
import { loads, ready } from './ready.js';
import { moveFor } from './moves.js';
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, uniq = l => [...new Set(l)], low = s => s.split(' ').map(w => /^(EZ|T-?Bar|Romanian|Arnold|Bulgarian|Pendlay|Zercher|Pallof|Copenhagen|Turkish|Nordic|A|B|C|[A-Z]{2,})$/.test(w) ? w : w.toLowerCase()).join(' ');
const DAYNAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`, wd = d => daysBetween(weekStart(d), d);
const name = x => low(x.name).replace(/^flat (barbell )?/, '').replace(/^barbell /, '');
/** A lift that has not moved: the best of the last three sessions is no better than the ones before them. Lighter weeks do not count. */
export function stalled(p, sessions, mine, now) {
  const l = sessions.filter(s => s.e1rm > 0 && daysBetween(s.date, now) <= 70 && !(mine.has(s.wid) && easyWeek(p, mine.get(s.wid)))); if (l.length < 5) return null;
  const late = l.slice(-3), first = l.slice(0, -3), best = Math.max(...first.map(s => s.e1rm)), a = Math.max(...late.map(s => s.e1rm)), since = first.findLast(s => s.e1rm === best);
  if (daysBetween(late.at(-1).date, now) > 14 || a > best * 1.005) return null; const weeks = Math.round(daysBetween(since.date, now) / 7); return weeks >= 3 ? { weeks, top: late.at(-1).top } : null;
}
/** A lift that has gone up over the last six weeks, and by how much. */
export function gained(sessions, now) { const l = sessions.filter(s => s.e1rm > 0 && daysBetween(s.date, now) <= 42); if (l.length < 3) return 0; const by = Math.max(...l.slice(-2).map(s => s.e1rm)) - l[0].e1rm; return by > l[0].e1rm * .02 ? by : 0; }
/** ctx: {S, exMap, index}. Gives {ok, wins, ideas, facts}. */
export function review(p, ctx, now) {
  const { S, exMap, index } = ctx, g = progress(p, S.workouts), mineW = S.workouts.filter(w => w.plan?.id === p.id), mine = new Map(mineW.map(w => [w.id, w.plan.w])), next = g.next, ideas = [], wins = [], quiet = p.coach?.no || {};
  const add = o => { const till = quiet[o.id]; if (!(till && till > now)) ideas.push(o); }, from = addDays(now, -6), week = S.workouts.filter(w => w.date >= from && w.date <= now), begun = p.start && daysBetween(p.start, now);
  const lifts = uniq(p.days.flatMap(d => d.items.filter(i => !i.mins && !i.wk && !i.role).map(i => i.ex))).map(id => exMap.get(id)).filter(Boolean), slots = new Map(p.days.flatMap(d => d.items.map(i => [i.ex, i])));
  // Wins first: people should see what is working.
  for (const x of lifts) { const by = gained(index.get(x.id) || [], now); if (by) wins.push({ x: x.id, by }); } wins.sort((a, b) => b.by - a.by);

  // 1. Stuck lifts. Start lower and build up. If that was tried and it is stuck again, change the exercise.
  const stuck = lifts.map(x => { const r = p.reset?.[x.id]; if (r && daysBetween(r.at, now) < 28) return null; const s = stalled(p, index.get(x.id) || [], mine, now); return s && { x, ...s, again: r && daysBetween(r.at, now) < 100, type: { squat: 1, hinge: 1, press: 1, ohp: 1, row: 1, pull: 1 }[slots.get(x.id).slot] ? 1 : 2 }; }).filter(Boolean).sort((a, b) => a.type - b.type || b.weeks - a.weeks);
  for (const s of stuck.slice(0, 2)) {
    const { x, weeks, top } = s, it = slots.get(x.id), step = STEP[x.equip] || 2.5, w = Math.max(BAR[x.equip] || step, Math.round(top * .9 / step) * step);
    if (s.again && it.slot) { const used = new Set(p.days.flatMap(d => d.items.map(i => moveFor(exMap.get(i.ex) || x)))), y = options(it.slot, { exercises: S.exercises, index, kit: p.kit || [], level: p.level, now, easyOn: p.easyOn }).find(y => y.id !== x.id && !used.has(moveFor(y))); if (y) { add({ id: 'swap:' + x.id, kind: 'swap', ex: x.id, to: y.id, title: `Swap ${name(x)} for ${name(y)}`, why: `It has not moved for ${weeks} weeks, and starting lighter did not free it up. A close relative trains the same muscles in a new way.` }); continue; } }
    if (w < top) add({ id: 'reset:' + x.id, kind: 'reset', ex: x.id, w, title: `Take ${name(x)} back to ${kg(w)} kg`, why: `Your best has been the same for ${weeks} weeks. Dropping about 10% and building back up usually gets a lift moving again.` });
  }

  // 2. Signs of being run down: short sleep, off mornings, or sets that keep taking everything.
  const nights = [], usual = []; for (let i = 0; i < 35; i++) { const v = S.days[addDays(now, -i)]?.sleep; if (v > 0) (i < 7 ? nights : usual).push(v); }
  const load = loads(S.workouts), first = S.workouts.at(-1)?.date; let off = 0; for (let i = 0; i < 7; i++) if (ready(S.days, load, addDays(now, -i), first).is === 'easy') off++;
  const sets = mineW.filter(w => w.date >= addDays(now, -13)).flatMap(w => w.entries.flatMap(e => e.sets.filter(s => !s.warm && s.left != null))), flat = sets.length >= 12 ? sets.filter(s => s.left === 0).length / sets.length : 0, easyish = sets.length >= 12 ? sets.filter(s => s.left >= 4).length / sets.length : 0;
  const short = nights.length >= 4 && usual.length >= 7 && mean(usual) - mean(nights) >= .75, worn = [short && `you slept ${kg(Math.round(mean(nights) * 10) / 10)} hours a night, against your usual ${kg(Math.round(mean(usual) * 10) / 10)}`, off >= 3 && `${off} mornings looked well off your usual`, flat >= .5 && `${Math.round(flat * 100)}% of your sets took everything you had`].filter(Boolean);
  if (next && worn.length && !easyWeek(p, next.w) && !easyWeek(p, Math.max(0, next.w - 1))) add({ id: 'calm', kind: 'calm', w: next.w, title: 'Make this coming week an easier one', why: `This week ${and(worn)}. Fewer sets and lighter weights for a week, then carry on where you were.` });

  // 3. Sessions that keep not happening. A pace that fits beats one that does not.
  const want = p.on7.length, weeks2 = [0, 1].map(k => new Set(mineW.filter(w => w.date > addDays(now, -7 * (k + 1)) && w.date <= addDays(now, -7 * k)).map(w => w.date)).size), away = (p.life || []).some(l => l.rest && l.to >= addDays(now, -14)) || (p.coach?.off || '') >= addDays(now, -14);
  if (next && begun >= 14 && !away && want > 1 && weeks2.every(n => n > 0 ? n <= want - 1 : true) && weeks2[0] + weeks2[1] > 0 && mean(weeks2) <= want * .67) {
    const to = Math.max(1, Math.round(mean(weeks2))), hits = Array(7).fill(0); for (const w of S.workouts) if (w.date > addDays(now, -56)) hits[wd(w.date)]++;
    const on7 = spread(hits, to); add({ id: 'pace', kind: 'pace', on7, title: `Plan for ${to} ${to === 1 ? 'day' : 'days'} a week`, why: `You planned ${want} and trained ${weeks2[1]} then ${weeks2[0]}. Every session still happens in order, on ${and(on7.map(i => DAYNAMES[i]))}, which is when you train most.` });
  } else if (next && begun >= 21 && !away) {
    // Training on other days than the ones chosen, just as often.
    const l = mineW.filter(w => w.date > addDays(now, -28)), hits = Array(7).fill(0); l.forEach(w => hits[wd(w.date)]++); const wrong = l.filter(w => !p.on7.includes(wd(w.date))).length, on7 = hits.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]).slice(0, want).filter(([n]) => n >= 2).map(([, i]) => i).sort((a, b) => a - b);
    if (l.length >= 6 && wrong / l.length >= .6 && on7.length === want) add({ id: 'days', kind: 'pace', on7, title: `Move your training days to ${and(on7.map(i => DAYNAMES[i]))}`, why: 'That is when you have really been training these last four weeks.' });
  }

  // 4. A muscle getting little work, by the plan and by what was done. One small addition at a time.
  if (next && !p.goal && !p.goals && !p.phases && !p.classes && begun >= 7 && !worn.length && !ideas.some(i => i.kind === 'pace')) {
    const plan = planSets(p, exMap, next.w), did = muscleSets(S.workouts, exMap, addDays(now, -27), now), M = ['chest', 'upperback', 'shoulders', 'quads', 'hamstrings', 'glutes', 'biceps', 'triceps', 'calves', 'abs'], sore = p.easyOn || [], need = { new: 5, some: 6, lots: 8 }[p.level] || 6, thin = M.filter(m => (plan[m] || 0) < need && (did[m] || 0) / 4 < need).sort((a, b) => (plan[a] || 0) - (plan[b] || 0))[0];
    if (thin && !(sore.length && ['quads', 'shoulders'].includes(thin))) {
      const has = p.days.flatMap((d, i) => d.items.map((it, n) => ({ it, i, n }))).filter(o => !o.it.wk && !o.it.mins && !o.it.reps && !o.it.fin && o.it.sets < 5 && exMap.get(o.it.ex)?.muscles.p.includes(thin)).sort((a, b) => estimate(p.days[a.i]) - estimate(p.days[b.i]))[0], n = Math.round((plan[thin] || 0) * 2) / 2, why = `${n ? `${MUSCLES[thin]} ${/s$/.test(MUSCLES[thin]) ? 'get' : 'gets'} about ${n} ${n === 1 ? 'set' : 'sets'} a week` : `Nothing in your plan works your ${MUSCLES[thin].toLowerCase()} directly`}. Around ${need} to 12 sets a week is a better range for most people.`;
      if (has) add({ id: 'more:' + thin, kind: 'sets', d: has.i, ex: has.it.ex, title: `Add a set of ${name(exMap.get(has.it.ex))}`, why });
      else { const slot = { chest: 'press2', upperback: 'row2', shoulders: 'side', quads: 'quads', hamstrings: 'hams', glutes: 'thrust', biceps: 'bi', triceps: 'tri', calves: 'calves', abs: 'core' }[thin], y = options(slot, { exercises: S.exercises, index, kit: p.kit || [], level: p.level, now, easyOn: sore })[0], d = p.days.map((x, i) => [estimate(x), i]).filter(([, i]) => p.days[i].items.length).sort((a, b) => a[0] - b[0])[0]?.[1]; if (y && d !== undefined) add({ id: 'more:' + thin, kind: 'add', d, ex: y.id, slot, title: `Add ${name(y)} to ${low(p.days[d].name)}`, why }); }
    }
  }
  // 5. Everything felt light.
  if (next && easyish >= .7 && !worn.length && !stuck.length && !p.goal && !p.phases) { const it = p.days.map((d, i) => ({ d, i, it: d.items.find(x => !x.mins && !x.wk && !x.reps && !x.fin && x.sets < 6) })).filter(o => o.it); if (it.length) add({ id: 'harder', kind: 'harder', title: 'Add a set to the first lift of each session', why: `You had 4 or more reps left on ${Math.round(easyish * 100)}% of your sets, so there is room to do more. Weights go up by themselves as well.` }); }

  const planned = Math.min(want, Math.max(0, begun ?? 0) + 1), n = new Set(mineW.filter(w => w.date >= from).map(w => w.date)).size;
  return { ok: mineW.length >= 2, wins: wins.slice(0, 3), ideas: ideas.slice(0, 4), facts: { n, want: Math.min(want, planned), all: week.length, sleep: nights.length ? mean(nights) : null, usual: usual.length >= 7 ? mean(usual) : null, off }, over: !next };
}
/** `n` weekdays, the ones trained on most, but not back to back when there is a choice. */
export function spread(hits, n) {
  let best = [], bs = -1e9; for (let m = 1; m < 128; m++) { const l = [0, 1, 2, 3, 4, 5, 6].filter(i => m >> i & 1); if (l.length !== n) continue; const top = Math.max(1, ...hits), s = l.reduce((a, i) => a + hits[i] / top, 0) - (n < 5 ? l.filter((d, i) => (l[(i + 1) % n] - d + 7) % 7 === 1).length * .6 : 0); if (s > bs + 1e-9) { bs = s; best = l; } } return best;
}
/** The plan with one change made. The parts it touched are kept, so the change can be taken back. */
export function accept(p, s, exMap, now) {
  const q = JSON.parse(JSON.stringify(p)), was = {}; const keep = k => { was[k] = p[k] === undefined ? null : JSON.parse(JSON.stringify(p[k])); };
  if (s.kind === 'reset') { keep('reset'); q.reset = { ...q.reset, [s.ex]: { at: now, w: s.w, why: 'Taken back about 10%, to build up again.' } }; }
  if (s.kind === 'calm') { keep('calm'); q.calm = [...new Set([...(q.calm || []), s.w])]; }
  if (s.kind === 'pace') { keep('on7'); q.on7 = s.on7; }
  if (['swap', 'sets', 'add', 'harder'].includes(s.kind)) keep('days');
  if (s.kind === 'swap') q.days.forEach(d => d.items.forEach(i => { if (i.ex === s.ex) i.ex = s.to; }));
  if (s.kind === 'sets') q.days[s.d].items.find(i => i.ex === s.ex).sets++;
  if (s.kind === 'add') q.days[s.d].items.push({ ...itemFor(exMap.get(s.ex), s.slot, p.aim, p.level) });
  if (s.kind === 'harder') q.days.forEach(d => { const i = d.items.find(x => !x.mins && !x.wk && !x.reps && !x.fin && x.sets < 6); if (i) i.sets++; });
  q.changes = [...(p.changes || []).map(({ was, ...c }) => c), { date: now, title: s.title, was }].slice(-20); q.coach = { ...p.coach, no: { ...p.coach?.no, [s.id]: addDays(now, 28) } }; return q;
}
export function takeBack(p) { const c = p.changes?.at(-1); if (!c?.was) return p; const q = { ...p, changes: p.changes.slice(0, -1) }; for (const [k, v] of Object.entries(c.was)) if (v === null) delete q[k]; else q[k] = v; return q; }
export const pass = (p, s, now) => ({ ...p, coach: { ...p.coach, no: { ...p.coach?.no, [s.id]: addDays(now, 21) } } });
/** Sunday is the day for it. Missed that? It waits until Tuesday. */
export const coachDay = now => [6, 0, 1].includes(wd(now));
export const due = (p, now) => !!p && !p.kind && !p.classes && coachDay(now) && !(p.coach?.seen >= addDays(now, -((wd(now) + 1) % 7)));
