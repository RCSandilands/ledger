// The running coach: what this week holds, what to say about the next run, how the last one went against what was asked, and when paces should change.
// Everything here is worked out from what was logged. Pure, so it can be tested.
import { addDays, daysBetween, weekStart, clock } from './dates.js';
import { owns } from './plan.js';
import { weekOf } from './week.js';
import { runParted, pacesFor } from './widget.js';
import { mine, shape, sumOf, expected, efforts } from './runs.js';
import * as E from './events.js';
import { ready, loads } from './ready.js';
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0), pace = (s, m) => s / m * 1000, r5 = v => Math.round(v / 5) * 5;
const isRun = w => w.entries?.length > 0 && w.entries.every(e => /^running/.test(e.ex));
/** Roughly how far a session goes, in km: its own distances, or its minutes at the paces it asks for. */
export const lengthOf = segs => sum(segs, x => x.m > 0 ? x.m : x.s * 1000 / (x.p ? (x.p[0] + x.p[1]) / 2 : { W: 660, E: 430, R: 420, S: 370, F: 330 }[x.k] || 430)) / 1000;
export const minsOf = segs => Math.round(sum(segs, x => x.s) / 60);

/** This week's running, day by day: { days: [{ date, done, due, missed }], km, all, n, of }. all is in km, and counts what is done and what is still planned. */
export function weekRuns(S, now) {
  const from = weekStart(now), week = weekOf(S, from, now), days = week.map(d => ({ date: d.date, done: S.workouts.filter(w => w.date === d.date && isRun(w)).map(w => ({ id: w.id, name: w.name, km: sumOf([w]).km, secs: sumOf([w]).secs })), due: d.date < now ? [] : d.due.map(x => runParted(S, now, x)).filter(x => x && x.sort === 'run').map(x => ({ ...x, km: lengthOf(x.segs) })), missed: 0 }));
  for (const p of S.plans.filter(x => x.on && x.kind === 'event')) { const g = E.standingOf(p, S.workouts, now); for (const a of g.all) if (a.date >= from && a.date < now && !g.done.has(`${a.w}-${a.d}`) && !g.skip.has(`${a.w}-${a.d}`) && E.sess(p, a.w, a.d).kind === 'run') { const d = days[daysBetween(from, a.date)]; if (!d.done.length) d.missed++; } }
  const km = sum(days, d => sum(d.done, x => x.km)), n = sum(days, d => d.done.length); return { days, km, all: km + sum(days, d => sum(d.due, x => x.km)), n, of: n + sum(days, d => d.due.length + d.missed) };
}
/** The next planned run in the coming fortnight, with its day, or null. */
export function nextRun(S, now) { for (const from of [now, addDays(now, 7)]) for (const d of weekOf(S, from, now)) for (const x of d.due) { const r = runParted(S, now, x); if (r?.sort === 'run') return { date: d.date, slot: x.slot, ...r }; } return null; }

const HARD = x => x.k === 'F' || x.k === 'S';
/** What the coach says about the next run, in a sentence or two. */
export function says(S, now, next) {
  const list = mine(S.workouts), ran = S.workouts.find(w => w.date === now && isRun(w)), last = list[0], gap = last ? daysBetween(last.date, now) : null, r = ready(S.days, loads(S.workouts), now, S.workouts.at(-1)?.date), tired = r.is === 'easy';
  if (ran) return next ? 'That is today’s run done. Eat, drink, and let it sink in.' : 'Today’s run is done. Rest is where it pays off.';
  if (!next) return gap == null ? 'Start with something short and slow. You should be able to talk all the way round.' : gap > 13 ? `It has been ${gap} days. Start with an easy one, and leave your watch pace out of it.` : 'No plan at the moment. Pick a run below, or have a plan built for you.';
  const hard = sum(next.segs.filter(HARD), x => x.s) > 240, today = next.date === now;
  if (today && hard && tired) return 'More than one sign says you are tired today. Move this one to tomorrow, or run it all at your easy pace.';
  if (gap > 13) return `It has been ${gap} days since your last run. Treat the first one back as easy, whatever the plan says.`;
  if (today && !hard) return 'Slow enough to talk. If you are breathing hard, you are going too fast for today.';
  if (today) { const f = next.segs.filter(x => x.k === 'F'), s = next.segs.filter(x => x.k === 'S'), l = f.length ? f : s, p = l[0].p; return `${l.length > 1 ? `${l.length} ${f.length ? 'fast' : 'steady'} parts` : `One long ${f.length ? 'fast' : 'steady'} part`}${p ? `, at ${clock(p[0])} to ${clock(p[1])} a kilometre` : ''}. ${l.length > 1 ? 'Make the last one look like the first.' : 'Start a touch slower than you think.'}`; }
  if (last && gap === 0) return 'Rest up before the next one.';
  const week = weekRuns(S, now); const left = sum(week.days, d => d.due.length); return left ? `No run today. ${left === 1 ? 'One' : left} to come this week.` : 'No run today. Rest is part of the plan.';
}

/* ---------- after a run ---------- */
/** Each timed part of a run against the pace it was meant to be: went is 1 for too quick, -1 for too slow, 0 for right, and null where there was nothing to hold to. An easy part can never be too slow. */
export function partsOf(w, P) {
  const bike = /cycl|bike/.test(w.entries?.[0]?.ex || ''), free = /hill|\btest\b/i.test(w.name || ''); return (w.run?.parts || []).map(x => { const p = bike ? null : (free && x.k === 'F' ? null : x.p || P?.[x.k]), v = x.m > 50 && x.s >= 15 ? pace(x.s, x.m) : 0; return { ...x, v, ...(p && { p }), went: !p || !v ? null : v < p[0] * .98 ? 1 : x.k !== 'E' && x.k !== 'R' && v > p[1] * 1.02 ? -1 : 0 }; });
}
const nice = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`, secsOf = v => `${Math.round(v)} seconds a kilometre`;
/** How a run went against what it was for: { title, text, next, on, of, parts, sort }, or null when it was not that sort of run. sort: good, quick, slow or mixed. */
export function review(w, S) {
  if (!isRun(w)) return null; const t5 = shape(mine(S.workouts.filter(x => x.id !== w.id)), w.date, w.date)?.t5, P = t5 ? Object.fromEntries(Object.entries(E.pacesFrom(t5)).map(([k, l]) => [k, l.map(Math.round)])) : null, q = S.plans?.find(p => owns(p, w)), km = sumOf([w]).km, secs = sumOf([w]).secs, R0 = w.run?.race;
  if (R0) { const [far, to] = R0, got = efforts(w).find(e => !e.part && e.km >= far * .985), took = got && Math.round(got.secs / got.km * far); if (took) { const d = took - to; return { sort: d <= 0 ? 'good' : 'slow', on: null, of: null, parts: [], title: d <= 0 ? `${clock(to)} beaten by ${clock(-d)}` : d < to * .01 ? `So close: ${clock(d)} over` : `${clock(d)} over ${clock(to)}`, text: `About ${clock(took)} for ${+far.toFixed(1)} km, at ${clock(took / far)} a kilometre.`, next: d <= 0 ? 'Take the next two days easy. You have earned a new target.' : `You needed ${clock(to / far)} a kilometre. Steady running at that pace, in parts, is how to get there.` }; } }
  const parts = partsOf(w, P), hard = parts.filter(x => HARD(x) && x.went != null), easy = parts.filter(x => x.k === 'E' && x.went != null);
  // A test is meant to be as quick as it can be, so there is no such thing as too quick.
  const smooth = parts.some(HARD) && parts.filter(HARD).every(x => x.s < 45); // Pick-ups: half a minute is too short to hold to a pace.
  const all = /\btest\b/i.test(w.name || '') && parts.filter(x => x.k === 'F' && x.m > 900).sort((a, b) => b.m - a.m)[0];
  if (all) { const five = Math.round(all.v * 5 * Math.pow(5000 / all.m, .06)), d = t5 ? Math.round(t5 - five) : 0; return { sort: 'good', on: null, of: null, parts, title: `${clock(five)} for 5 km`, text: d > 5 ? `That is ${clock(d)} quicker than your recent runs pointed to.` : d < -20 ? 'A bit slower than your recent runs pointed to. Heat, wind, hills and a busy week all do that.' : 'Right about where your recent runs said you were.', next: 'Your paces can be set from this. Take the next two days easy.' }; }
  if (hard.length && !smooth) {
    const on = hard.filter(x => x.went === 0).length, of = hard.length, up = hard.filter(x => x.went > 0).length, down = of - on - up, same = hard.every(x => x.k === hard[0].k) && of > 2, half = Math.floor(of / 2), fade = same ? sum(hard.slice(-half), x => x.v) / half - sum(hard.slice(0, half), x => x.v) / half : 0, word = hard.every(x => x.k === 'F') ? 'fast' : hard.every(x => x.k === 'S') ? 'steady' : 'hard', hot = easy.filter(x => x.went > 0).length > easy.length / 2 && easy.length > 1, gap = x => x.went > 0 ? x.p[0] - x.v : x.v - x.p[1], off = sum(hard.filter(x => x.went), gap) / (up + down || 1);
    const sort = on >= of * .75 ? 'good' : up > down * 2 ? 'quick' : down > up * 2 ? 'slow' : 'mixed', title = of === 1 ? on ? `Your ${word} part was on pace` : up ? `Your ${word} part was too quick` : `Your ${word} part was slower than planned` : on === of ? `All ${of} ${word} parts on pace` : on ? `${on} of ${of} ${word} parts on pace` : up === of ? `All ${of} ${word} parts too quick` : down === of ? `All ${of} ${word} parts slower than planned` : `None of the ${of} ${word} parts on pace`;
    const text = sort === 'good' ? same && Math.abs(fade) < 5 ? 'Your last ones were as quick as your first. That is how it should look.' : 'You ran what was asked. That is what makes the next one possible.' : sort === 'quick' ? `You were about ${secsOf(off)} quicker than asked. It feels good, and it costs you later in the week.` : sort === 'slow' ? `You were about ${secsOf(off)} off the pace. Heat, hills, wind and tired legs all count, and one day on its own means little.` : 'Some were quick and some were slow. An even effort does more good than a few fast ones.';
    return { sort, on, of, parts, title, text, next: fade > 8 ? `You slowed by ${secsOf(fade)} from the first ones to the last. Start the first two a little easier next time.` : hot ? 'Your easy parts were quick too. Jog them slowly, or walk, so the fast parts can be fast.' : sort === 'quick' ? of > 1 ? 'Hold back on the first one next time, and let the last be your quickest.' : 'Start a touch slower next time, and finish it at the pace you were given.' : sort === 'slow' ? 'If the next two feel the same, Ledger can ease your paces.' : 'Keep tomorrow easy, or rest.' };
  }
  // A whole run that was meant to be easy.
  let asked = easy.length > 0 && (smooth || parts.every(x => x.k === 'E')); if (!asked && q?.kind === 'event' && w.plan.d < q.keys.length) { const s = E.sess(q, w.plan.w, w.plan.d); asked = s.kind === 'run' && (s.segs || []).every(x => x.k === 'E'); }
  const band = easy[0]?.p || P?.E; if (!asked || !band || !(km > 1)) return null; const only = smooth && easy.filter(x => x.v), v = only ? sum(only, x => x.s) / sum(only, x => x.m) * 1000 : secs / km, quick = v < band[0] * .945;
  return { sort: quick ? 'quick' : 'good', on: null, of: null, parts, title: quick ? 'Quick for an easy run' : 'A proper easy run', text: quick ? `${only ? 'Between the quick bits you' : 'You'} averaged ${clock(v)} a kilometre. Your easy pace is ${clock(band[0])} to ${clock(band[1])}.` : `${clock(v)} a kilometre is right where easy running should be.`, next: quick ? 'Going slower will not lose you anything. It is what leaves you fresh for the quick days.' : 'This is what builds your base. Keep doing exactly this.' };
}

/* ---------- paces that move with you ---------- */
/** When a plan's paces no longer fit: { t5, was, dir, n, why }, or null. It takes two sessions that agree, or one run that is quicker than the plan thinks possible. */
export function newPaces(S, p, now) {
  const was = p?.opts?.t5; if (!p?.on || p.kind !== 'event' || !was) return null; const since = [p.opts.t5at || p.start, addDays(now, -28)].sort().at(-1), P = E.pacesFrom(was);
  const best = shape(mine(S.workouts).filter(w => w.date > since), now); if (best && best.t5 < was * .975) return { t5: Math.max(780, r5(Math.max(best.t5, was * .92))), was, dir: 1, n: 1, why: `${+best.km.toFixed(1)} km in ${clock(best.secs)} points to a quicker 5 km than your plan is set to.` };
  const l = S.workouts.filter(w => owns(p, w) && w.date > since && !/hill|\btest\b/i.test(w.name || '')).map(w => { const h = (w.run?.parts || []).filter(x => HARD(x) && x.m > 50 && x.s >= 30), t = sum(h, x => x.s); return t >= 360 ? { w, v: sum(h, x => pace(x.s, x.m) / ((P[x.k][0] + P[x.k][1]) / 2) * x.s) / t } : null; }).filter(Boolean).slice(0, 3); if (l.length < 2) return null;
  const v = sum(l, x => x.v) / l.length, two = l.slice(0, 2), n = l.length, hurt = two.some(x => x.w.felt >= 5);
  if (v < .97 && two.every(x => x.v < .98) && !hurt) return { t5: r5(was * Math.max(.96, (1 + v) / 2)), was, dir: 1, n, why: `Your last ${nice(n, 'hard session')} were quicker than asked, and you held it.` };
  if (v > 1.03 && two.every(x => x.v > 1.02)) return { t5: r5(was * Math.min(1.05, (1 + v) / 2)), was, dir: -1, n, why: `Your last ${nice(n, 'hard session')} came in slower than asked. Easier paces will do you more good than chasing these.` };
  return null;
}
/** Where expected times are going: each distance now, and how much that has moved in six weeks. Minus is quicker. */
export function trend(S, now) {
  const l = mine(S.workouts), a = expected(l, now); if (!a) return null; const then = addDays(now, -42), b = expected(l.filter(w => w.date <= then), then), old = b && b.from.days === 90 ? b : null;
  return { from: a.from, rows: a.rows.filter(r => r.km >= 5).map(r => { const o = old?.rows.find(x => x.km === r.km); return { ...r, d: o ? r.secs - o.secs : null }; }) };
}

/* ---------- a voice on the phone ---------- */
/** Whether to say something about pace now. st is what it gave back last time. Easy parts are only ever told to slow down. It speaks less often if nothing changes, and says so once when it has. Gives { st, say }. */
export function nudge(st, x, v, secsIn, now) {
  const s = st && st.k === x ? st : { k: x, off: 0, since: 0, last: -1e9, n: 0 }; if (!x?.p || !(v > 0) || secsIn < 25) return { st: s, say: null };
  const o = v < x.p[0] * .97 ? 1 : v > x.p[1] * 1.03 && x.k !== 'E' ? -1 : 0; if (o !== s.off) return { st: { ...s, off: o, since: now }, say: null }; if (!o && s.n && now - s.since > 8000) return { st: { ...s, n: 0 }, say: 'That is it. Hold that.' };
  if (!o || now - s.since < 10000 || now - s.last < [45000, 45000, 90000, 180000][Math.min(3, s.n)]) return { st: s, say: null }; const at = spoken(r5((x.p[0] + x.p[1]) / 2));
  return { st: { ...s, last: now, n: s.n + 1 }, say: s.n ? o > 0 ? 'Still a bit quick.' : 'Still a bit slow.' : o > 0 ? x.k === 'E' ? 'Slow down a little. This part is easy.' : `Ease off a little. Aim for ${at} a kilometre.` : `Pick it up a little. Aim for ${at} a kilometre.` };
}
export const spoken = s => { const m = Math.floor(s / 60), q = Math.round(s % 60); return q ? `${m} ${q < 10 ? `oh ${q}` : q}` : `${m} minutes`; };
/** The parts of a run guided on the phone, as it passes each: how long it really took, and how far GPS says it was. real leaves out anything skipped. */
export function passed(r, was, i, real, d) {
  const l = [...(r.ran || [])], at = l.reduce((a, x) => a + x.s, 0), from = r.ranAt || 0; for (let j = was; j < i; j++) { const x = r.segs[j], one = i - was === 1; l.push({ k: x.k, s: one ? Math.max(0, Math.round(real - at)) : Math.round(x.s), m: one && d != null ? Math.max(0, Math.round(d - from)) : 0, ...(x.p && { p: x.p }), ...(x.m ? { of: x.m } : { for: x.s }) }); } return { ...r, ran: l, ...(d != null && { ranAt: d }) };
}
export { pacesFor };
