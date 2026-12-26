// Reads the whole log and finds what is worth showing. Pure functions, so they can be tested.
import { addDays, toDay, daysBetween, weekStart, fMonth, fMonthShort, fDayMonth } from './dates.js';
import { workoutVolume, setCount, muscleSets, e1rm, records, kindOf, thousands, tonnes, kg1, working, many } from './stats.js';
import { MUSCLES, MAIN_MUSCLES } from './muscles.js';
import { totals, veg } from './food.js';
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const dayOf = d => (toDay(d) + 3) % 7;
export const monthDays = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
export const shift = (m, n) => { const t = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
/** Every month from the first workout to now, empty ones included. */
export function months(workouts, exMap, now) {
  if (!workouts.length) return [];
  const by = new Map(), first = workouts.reduce((a, w) => w.date < a ? w.date : a, now).slice(0, 7), end = now.slice(0, 7);
  for (let m = first; m <= end; m = shift(m, 1)) by.set(m, { m, days: new Set(), sets: 0, vol: 0, list: [] });
  for (const w of workouts) { const r = by.get(w.date.slice(0, 7)); if (r) { r.days.add(w.date); r.sets += setCount(w); r.vol += workoutVolume(w, exMap); r.list.push(w); } }
  return [...by.values()].map(r => ({ ...r, days: r.days.size }));
}
/** Running total by day of the month. `upto` cuts the current month off at today. */
export function running(month, metric, exMap, upto) {
  const n = upto || monthDays(month.m), out = Array(n).fill(0), seen = new Set();
  for (const w of month.list) { const d = +w.date.slice(8) - 1; if (d >= n) continue; out[d] += metric === 'sets' ? setCount(w) : metric === 'vol' ? workoutVolume(w, exMap) : seen.has(w.date) ? 0 : 1; seen.add(w.date); }
  for (let i = 1; i < n; i++) out[i] += out[i - 1]; return out;
}
export function weekdays(workouts, from) { const n = Array(7).fill(0), seen = new Set(); for (const w of workouts) if (w.date >= from && !seen.has(w.date)) { seen.add(w.date); n[dayOf(w.date)]++; } return n; }
export function longestStreak(workouts, from = '0', to = '9') {
  const wk = [...new Set(workouts.filter(w => w.date >= from && w.date <= to).map(w => weekStart(w.date)))].sort(); let best = 0, run = 0, end = null;
  wk.forEach((w, i) => { run = i && daysBetween(wk[i - 1], w) === 7 ? run + 1 : 1; if (run > best) { best = run; end = w; } }); return { weeks: best, end };
}
/** Times the best estimated max moved up, past the first five sessions of a lift. */
export function prs(index, exMap, from, to) {
  const out = [];
  for (const [id, ss] of index) { const x = exMap.get(id); if (!x || kindOf(x, ss) !== 'weight') continue; let best = 0; ss.forEach((s, i) => { if (s.e1rm > best + .01) { if (i >= 5 && s.date >= from && s.date <= to) out.push({ x, date: s.date, v: s.e1rm, was: best }); best = s.e1rm; } }); }
  return out.sort((a, b) => a.date < b.date ? 1 : -1);
}
const BUS = 12500;
export const heavy = kg => kg >= BUS * 2 ? `About the weight of ${thousands(kg / BUS)} double-decker buses.` : kg >= 1500 ? `About the weight of ${thousands(kg / 1300)} small cars.` : '';
const BIG = [['barbell squat', 'squat'], ['flat barbell bench press', 'bench press'], ['deadlift', 'deadlift'], ['overhead press', 'overhead press']];
export function milestones(workouts, exMap, index) {
  const W = [...workouts].sort((a, b) => a.date < b.date ? -1 : 1), got = [], next = [], days = [...new Set(W.map(w => w.date))];
  const steps = [1, 10, 25, 50, 100, 250, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000]; for (const s of steps) if (days.length >= s) got.push({ kind: 'days', title: s === 1 ? 'First workout' : `${thousands(s)} training days`, date: days[s - 1] }); else { next.push({ title: `${thousands(s)} training days`, v: days.length, of: s, left: `${thousands(s - days.length)} to go` }); break; }
  let sum = 0, i = 0; const T = [1e4, 5e4, 1e5, 25e4, 5e5, 1e6, 25e5, 5e6, 75e5, 1e7, 125e5, 15e6, 2e7, 25e6, 3e7];
  for (const w of W) { sum += workoutVolume(w, exMap); while (sum >= T[i]) got.push({ kind: 'vol', title: `${thousands(T[i++] / 1000)} tonnes lifted`, date: w.date, sub: heavy(T[i - 1]) }); }
  if (T[i]) next.push({ title: `${thousands(T[i] / 1000)} tonnes lifted`, v: sum, of: T[i], left: `${tonnes(T[i] - sum)} to go` });
  for (const [id, name] of BIG) { const ss = index.get(id); if (!ss?.length) continue; let top = 0; for (const s of ss) for (let k = Math.max(40, Math.floor(top / 20) * 20 + 20); k <= s.top; k += 20) { got.push({ kind: 'lift', title: `${k} kg ${name}`, date: s.date, wid: s.wid }); top = k; } top = Math.max(...ss.map(s => s.top)); const k = Math.max(40, Math.floor(top / 20) * 20 + 20); next.push({ title: `${k} kg ${name}`, v: top, of: k, left: `${kg1(k - top)} kg to go`, ex: id }); }
  return { got: got.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0), next: next.sort((a, b) => b.v / b.of - a.v / a.of) };
}
/** Straight line through the best of each week over the last 26 weeks. Says nothing unless there are 6 weeks to go on. */
export function forecast(sessions, goal, now) {
  const from = addDays(now, -182), wk = new Map(); for (const s of sessions) if (s.date >= from && s.e1rm > 0) { const k = weekStart(s.date); wk.set(k, Math.max(wk.get(k) || 0, s.e1rm)); }
  const p = [...wk].map(([d, v]) => [toDay(d) - toDay(now), v]), cur = Math.max(0, ...sessions.filter(s => s.date >= addDays(now, -90)).map(s => s.e1rm)); if (cur >= goal) return { cur, done: true };
  if (p.length < 6) return { cur, need: 6 - p.length }; const mx = mean(p.map(a => a[0])), my = mean(p.map(a => a[1])), slope = p.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / p.reduce((a, [x]) => a + (x - mx) ** 2, 0) || 0;
  const days = slope > 0 ? Math.max(7, (goal - cur) / slope) : null; return { cur, perMonth: slope * 30.4, date: days && days < 550 ? addDays(now, Math.round(days)) : null };
}
/** Short findings, each with the figure that backs it. Only ones with enough data behind them. */
export function stories(S, exMap, index, now) {
  const W = S.workouts, out = []; if (W.length < 5) return out; const ms = months(W, exMap, now), cur = ms.at(-1), d = +now.slice(8), last = ms.at(-2);
  const r90 = W.filter(w => w.date > addDays(now, -90)), p90 = W.filter(w => w.date > addDays(now, -180) && w.date <= addDays(now, -90)), dn = l => new Set(l.map(w => w.date)).size;
  if (dn(p90) >= 5) { const a = dn(r90), b = dn(p90), c = Math.round((a / b - 1) * 100); out.push({ big: `${a}`, unit: 'training days', title: Math.abs(c) < 10 ? 'Steady over the last three months' : c > 0 ? `${c}% more training than the three months before` : `${-c}% less training than the three months before`, sub: `${many(b, 'day')} in the three months before.`, spark: ms.slice(-12).map(m => m.days), go: 'progress/calendar' }); }
  const rec = prs(index, exMap, addDays(now, -90), now); if (rec.length) { const x = rec[0]; out.push({ big: kg1(x.v), unit: 'kg estimated max', title: `${x.x.name} is at an all-time best`, sub: `${kg1(x.v - x.was)} kg up on the old best, on ${fDayMonth(x.date)}.`, spark: index.get(x.x.id).slice(-24).map(s => s.e1rm).filter(Boolean), go: 'exercise/' + encodeURIComponent(x.x.id) }); }
  const near = [...index].map(([id, ss]) => ({ x: exMap.get(id), ss })).filter(r => r.x && r.ss.length >= 15 && kindOf(r.x, r.ss) === 'weight').map(({ x, ss }) => { const b = records(ss).e1rm, c = Math.max(0, ...ss.filter(s => s.date > addDays(now, -60)).map(s => s.e1rm)); return { x, ss, b, c, k: b ? c / b.v : 0 }; }).filter(r => r.k >= .9 && r.k < 1).sort((a, b) => b.k - a.k)[0];
  if (near) out.push({ big: `${kg1(near.b.v - near.c)}`, unit: 'kg away', title: `${near.x.name} is close to its best`, sub: `${kg1(near.c)} kg lately, against ${kg1(near.b.v)} kg in ${fMonth(near.b.date)}.`, spark: near.ss.slice(-24).map(s => s.e1rm).filter(Boolean), go: 'exercise/' + encodeURIComponent(near.x.id) });
  const wd = weekdays(W, addDays(now, -365)), tot = wd.reduce((a, b) => a + b, 0); if (tot >= 20) { const i = wd.indexOf(Math.max(...wd)); out.push({ big: `${Math.round(wd[i] / tot * 100)}%`, unit: 'of your sessions', title: `${DAYS[i]} is your day`, sub: `${wd[i]} of ${tot} training days in the last year.`, bars: wd, on: i, go: 'progress/calendar' }); }
  const mset = muscleSets(W, exMap, addDays(now, -83), now), list = MAIN_MUSCLES.map(k => [k, mset[k] || 0]).sort((a, b) => b[1] - a[1]); if (list[0][1] >= 20) { const lo = list.at(-1); out.push({ big: kg1(lo[1]), unit: 'sets in 12 weeks', title: `${MUSCLES[lo[0]]} gets the least work`, sub: `${MUSCLES[list[0][0]]} had ${kg1(list[0][1])} in the same time.`, bars: list.map(l => l[1]), on: list.length - 1, go: 'progress/muscles/' + lo[0] }); }
  const same = ms.filter(m => m.m.slice(5) === cur.m.slice(5) && m !== cur && m.days).at(-1); if (same) out.push({ big: `${same.days}`, unit: 'training days', title: `This month in ${same.m.slice(0, 4)}`, sub: `${many(same.sets, 'set')} and ${tonnes(same.vol)} lifted. This month so far: ${cur.days} ${cur.days === 1 ? 'day' : 'days'}.`, spark: ms.filter(m => m.m.slice(5) === cur.m.slice(5)).map(m => m.days), go: 'progress/calendar' });
  return out;
}
/** Everything for the look back at one month. m is '2026-11'. */
export function monthStory(S, exMap, index, m) {
  const a = `${m}-01`, len = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(), b = `${m}-${len}`, back = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 2, 1)).toISOString().slice(0, 7), W = S.workouts.filter(w => w.date.startsWith(m)), P = S.workouts.filter(w => w.date.startsWith(back)), days = l => new Set(l.map(w => w.date)), vol = l => l.reduce((t, w) => t + workoutVolume(w, exMap), 0);
  const on = days(W), first = dayOf(a), log = Object.entries(S.days).filter(([d]) => d.startsWith(m)).map(([, v]) => v), g = k => log.map(l => l[k]).filter(v => v > 0), food = Object.entries(S.diary).filter(([d, v]) => d.startsWith(m) && v.items?.length).map(([, v]) => totals(v.items)[6]);
  const lifts = [...index].map(([id, ss]) => ({ x: exMap.get(id), n: ss.filter(s => s.date.startsWith(m)).length, now: Math.max(0, ...ss.filter(s => s.date.startsWith(m)).map(s => s.e1rm || 0)), was: Math.max(0, ...ss.filter(s => s.date.startsWith(back)).map(s => s.e1rm || 0)) })).filter(l => l.x && l.n);
  return { m, back, len, first, on: Array.from({ length: len }, (_, i) => on.has(`${m}-${String(i + 1).padStart(2, '0')}`)), days: on.size, prevDays: days(P).size, sessions: W.length, sets: W.reduce((t, w) => t + setCount(w), 0), vol: vol(W), prevVol: vol(P), km: W.reduce((t, w) => t + w.entries.reduce((u, e) => u + e.sets.reduce((v, s) => v + (s.d || 0), 0), 0), 0), muscles: muscleSets(W, exMap, a, b), prs: prs(index, exMap, a, b), top: lifts.sort((p, q) => q.n - p.n).slice(0, 4), gains: lifts.filter(l => l.was && l.now > l.was).map(l => ({ x: l.x, from: l.was, to: l.now, up: l.now - l.was })).sort((p, q) => q.up / q.from - p.up / p.from).slice(0, 3), sleep: g('sleep').length >= 5 ? mean(g('sleep')) : null, steps: g('steps').reduce((t, v) => t + v, 0), food: food.length >= 5 ? { days: food.length, prot: mean(food) } : null };
}
/** Everything for the look back at one year. */
export function yearStory(S, exMap, index, y) {
  const a = `${y}-01-01`, b = `${y}-12-31`, inY = d => d >= a && d <= b, W = S.workouts.filter(w => inY(w.date)), prev = S.workouts.filter(w => w.date.startsWith(String(y - 1))), days = l => new Set(l.map(w => w.date)).size, vol = l => l.reduce((t, w) => t + workoutVolume(w, exMap), 0);
  const month = Array(12).fill(0); new Set(W.map(w => w.date)).forEach(d => month[+d.slice(5, 7) - 1]++);
  const lifts = [...index].map(([id, ss]) => { const x = exMap.get(id), l = ss.filter(s => inY(s.date)); return { x, l, best: Math.max(0, ...l.map(s => s.e1rm)), sets: l.reduce((t, s) => t + s.sets.length, 0) }; }).filter(r => r.x && r.l.length);
  const gains = lifts.filter(r => r.l.length >= 6 && r.best).map(r => { const w = r.l.filter(s => s.e1rm), n = Math.max(2, Math.ceil(w.length / 4)), s = Math.max(...w.slice(0, n).map(q => q.e1rm)), e = Math.max(...w.slice(n).map(q => q.e1rm), 0); return { x: r.x, from: s, to: e, up: e - s, pts: w.map(q => ({ date: q.date, v: q.e1rm })) }; }).filter(r => r.up > 0).sort((p, q) => q.up / q.from - p.up / p.from);
  const food = Object.entries(S.diary).filter(([d, v]) => inY(d) && v.items?.length).map(([, v]) => ({ n: totals(v.items), v: veg(v.items) })), log = Object.entries(S.days).filter(([d]) => inY(d)).map(([, v]) => v), g = k => log.map(l => l[k]).filter(v => v > 0);
  return { y, days: days(W), prevDays: days(prev), sessions: W.length, sets: W.reduce((t, w) => t + setCount(w), 0), reps: W.reduce((t, w) => t + w.entries.reduce((u, e) => u + e.sets.reduce((v, s) => v + (s.r || 0), 0), 0), 0), vol: vol(W), prevVol: vol(prev), month, streak: longestStreak(W).weeks, weekday: weekdays(W, a), muscles: muscleSets(W, exMap, a, b), top: lifts.sort((p, q) => q.l.length - p.l.length).slice(0, 5).map(r => ({ x: r.x, n: r.l.length, sets: r.sets, best: r.best })), gains: gains.slice(0, 3), prs: prs(index, exMap, a, b), kinds: lifts.length, food: food.length ? { days: food.length, prot: mean(food.map(f => f.n[6])), veg: mean(food.map(f => f.v)) } : null, sleep: g('sleep').length >= 5 ? mean(g('sleep')) : null, steps: g('steps').reduce((t, v) => t + v, 0), water: g('water').reduce((t, v) => t + v, 0) };
}
/** Diary days in a period, oldest first, with their totals. */
export function foodDays(diary, now, n) {
  return Array.from({ length: n }, (_, i) => { const date = addDays(now, i - n + 1), items = diary[date]?.items || []; return { date, items, n: items.length ? totals(items) : null, veg: items.length ? veg(items) : null }; });
}
/** Which foods gave the most of one nutrient. k is its place in the nutrient list. */
export function sources(days, k) {
  const m = new Map(); let all = 0; for (const d of days) for (const i of d.items) { const v = (i.f.per[k] || 0) * i.g / 100, key = i.f.name + '|' + (i.f.brand || ''), o = m.get(key) || { name: i.f.name, brand: i.f.brand, v: 0, n: 0 }; o.v += v; o.n++; m.set(key, o); all += v; }
  return { all, list: [...m.values()].filter(o => o.v > 0).sort((a, b) => b.v - a.v) };
}
export const CAUSES = [['sleep', 'Sleep'], ['steps', 'Steps'], ['water', 'Water'], ['train', 'Training'], ['prot', 'Protein']];
export const EFFECTS = [['mood', 'Mood'], ['sleep', 'Sleep that night'], ['steps', 'Steps'], ['lift', 'Weight lifted']];
/** Splits days by one habit and averages another measure in each half. Needs 5 days a side. */
export function pattern(S, exMap, cause, effect, now, n = 120) {
  const p = S.profile, A = [], B = [], w = new Map(); for (const x of S.workouts) w.set(x.date, (w.get(x.date) || 0) + workoutVolume(x, exMap));
  const cut = { sleep: Math.max(6, p.sleep - 1), steps: p.steps, water: p.water, prot: p.target ? p.target.prot * .9 : 100 }[cause];
  for (let i = 0; i < n; i++) { const d = addDays(now, -i), l = S.days[d] || {}, items = S.diary[d]?.items, c = cause === 'train' ? (w.has(d) ? 1 : 0) : cause === 'prot' ? (items?.length ? totals(items)[6] : null) : l[cause] || null, e = effect === 'lift' ? w.get(d) || null : effect === 'sleep' ? S.days[addDays(d, 1)]?.sleep || null : l[effect] || null; if (c == null || e == null) continue; (cause === 'train' ? c : c >= cut) ? A.push(e) : B.push(e); }
  return { cut, a: { n: A.length, v: mean(A) }, b: { n: B.length, v: mean(B) }, ok: A.length >= 5 && B.length >= 5 };
}
