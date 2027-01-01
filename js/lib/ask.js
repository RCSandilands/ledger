// Answers questions about the log: "how did I sleep last month?", "when did I last squat?", "how far did I run in March?"
// Works by finding a measure, a stretch of time and what is wanted of it. Nothing leaves the phone.
import { all as readings, KINDS } from './years.js';
import { period, before, MONTHS } from './when.js';
import { findLift } from './tell.js';
import { addDays, weekStart, daysBetween, toDay } from './dates.js';
import { workoutVolume, setCount, e1rm, working } from './stats.js';
const WORDS = [['sleep', /\b(?:sleep|slept|sleeping|asleep|nights?)\b/], ['steps', /\bsteps?\b/], ['rhr', /\b(?:resting (?:heart rate|pulse|hr)|heart rate|pulse|rhr)\b/], ['hrv', /\b(?:hrv|variability)\b/], ['vo2', /\bvo2(?: ?max)?\b/], ['fat', /\bbody ?fat\b/], ['prot', /\bprotein\b/], ['kcal', /\b(?:calories|kcal|energy|kilojoules)\b|\bdid i eat\b/], ['water', /\b(?:water|drink|drank)\b/], ['mood', /\b(?:mood|feel|felt|feeling)\b/], ['kg', /\b(?:weigh|weighed|body ?weight|my weight|weight)\b/]];
const GO = [['run', /\b(?:run|ran|running|runs)\b/, /^running|treadmill|sprint/i, 'run'], ['ride', /\b(?:cycle|cycled|cycling|ride|rode|rides|bike|biked)\b/, /cycling|bike|spin/i, 'ride'], ['swim', /\b(?:swim|swam|swimming|swims)\b/, /swim/i, 'swim'], ['walk', /\b(?:walk|walked|walking|walks|hike|hiked)\b/, /walk|hik/i, 'walk']];
const CATS = [[['Chest'], /\bchest\b/, 'chest'], [['Back'], /\bback\b/, 'back'], [['Legs'], /\b(?:legs?|lower body|glutes?|quads?|hamstrings?|calves)\b/, 'legs'], [['Shoulders'], /\bshoulders?\b/, 'shoulders'], [['Biceps', 'Triceps'], /\barms?\b|\bbiceps?\b|\btriceps?\b/, 'arms'], [['Abs'], /\b(?:abs|core|stomach)\b/, 'abs']];
/** Distances people race over, for "fastest 5k". */
const OVER = [[/\b5 ?k(?:m)?\b/, 5, '5 km'], [/\b10 ?k(?:m)?\b/, 10, '10 km'], [/\bhalf(?: marathon)?\b/, 21.0975, 'half marathon'], [/\bmarathon\b/, 42.195, 'marathon'], [/\bmile\b/, 1.609344, 'mile'], [/\bpark ?run\b/, 5, 'parkrun']];
const LIFTED = /\b(?:lift|lifted|volume|tonnage)\b/, TRAIN = /\b(?:train|trained|training|work ?outs?|worked out|sessions?|gym|exercised?|sets)\b/;
const ONE = ['kg', 'fat', 'vo2'], PAST = /\b(?:did|was|were|weighed|has|have|change|changed|changing|trend|over)\b/;
const HOW = /^(?:how|what|whats|when|which|where|did|do|have|am|is|was|show|compare|average|avg|mean|total|best|most|highest|longest|biggest|heaviest|lowest|least|shortest|lightest|fastest|last|my)\b/;
const MOST = /\b(?:best|most|highest|longest|biggest|heaviest|maximum|max|record|pb|pr|furthest|farthest|1rm)\b/, LEAST = /\b(?:worst|least|lowest|shortest|lightest|minimum|min|fewest)\b/;
/** Reads a question. Null when it is not one this can answer, so search carries on as usual. */
export function read(text, { now, list, times }) {
  const s = text.toLowerCase().replace(/[’`']/g, '').replace(/[?!.]+\s*$/, '').replace(/(\d),(\d{3})/g, '$1$2').replace(/\s+/g, ' ').trim(); if (s.split(' ').length < 2) return null;
  const halves = s.split(/\b(?:vs|versus|compared (?:to|with)|against|than)\b/), p = period(halves[0], now), p2 = halves[1] ? period(halves[1], now) : null; if (!HOW.test(s) && !p && !MOST.test(s)) return null;
  if (/\bshould\b/.test(s)) return null;
  const last = /^(?:my |the )?last (?:run|ride|swim|walk|work ?out|session)\b|\bwhen (?:did|was|have)\b|\blast time\b|\bhow long since\b/.test(s) && !/\b(?:best|most|highest|heaviest|longest|lowest|least)\b/.test(s), weekday = /\b(?:which|what) (?:day|weekday|days)\b/.test(s) && !/\b(?:my|the) (?:best|worst)\b/.test(s), often = /\bhow (?:many times|often|many (?:runs|rides|swims|walks|work ?outs|sessions|days|nights|sets))\b/.test(s);
  const m = s.match(/\b(over|above|more than|at least|under|below|less than|fewer than) (\d+(?:\.\d+)?)(k)?\b/), limit = m ? { over: /over|above|more|least/.test(m[1]), v: +m[2] * (m[3] ? 1000 : 1), eq: m[1] === 'at least' } : null;
  const op = last ? 'last' : weekday ? 'weekday' : often ? 'count' : LEAST.test(s) ? 'min' : MOST.test(s) ? 'max' : /\b(?:total|altogether|in all)\b/.test(s) ? 'sum' : /\b(?:average|avg|mean|usual|usually|typical|typically)\b/.test(s) ? 'mean' : null, base = { p, p2, op, limit };
  const day = WORDS.find(([, re]) => re.test(s)), move = GO.find(([, re]) => re.test(s)), words = s.replace(p?.text || '\0', ' ').replace(p2?.text || '\0', ' ').replace(/\b(?:how|what|whats|is|was|are|when|which|did|do|does|have|has|i|my|me|the|a|an|on|in|for|of|to|been|much|many|times|often|long|since|last|time|heavy|heaviest|best|most|highest|biggest|max|maximum|record|pb|pr|1rm|one|rep|show|can|could|lift|lifted|ever|personal|average|weight|total|done|go|vs|versus|compared|with|than|against|strong|am|at|days?|sets?|reps?|train|trained|training)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const over = OVER.find(([re]) => re.test(s)); if (over && /\b(?:fastest|best|quickest|pb|record)\b/.test(s)) return { ...base, op: 'min', k: 'run', is: 'go', fast: over[1], name: `Fastest ${over[2]}` };
  if (move && !(day && ['steps', 'rhr'].includes(day[0]))) return { ...base, k: move[0], is: 'go', far: !/\b(?:long|time|hours|minutes)\b/.test(s) || /\blongest\b/.test(s) };
  const cat = CATS.find(([, re]) => re.test(s)); if (cat && TRAIN.test(s)) return { ...base, is: 'cat', k: cat[0], name: cat[2] };
  const x = words.length > 2 && !/\bweigh(?:ed)?\b/.test(s) ? findLift(words, list, times) : null; if (x && x.category !== 'Cardio' && !(day && day[0] !== 'kg')) return { ...base, is: 'lift', ex: x.id, name: x.name };
  // How much someone weighs is their last reading, not an average of the month.
  if (day && !(day[0] === 'kg' && LIFTED.test(s))) return { ...base, k: day[0], is: 'day', ...(!op && !limit && !p && !p2 && ONE.includes(day[0]) && !PAST.test(s) && { op: 'latest' }) };
  if (LIFTED.test(s)) return { ...base, k: 'vol', is: 'train' }; if (TRAIN.test(s)) return { ...base, k: /\bsets\b/.test(s) ? 'sets' : /\b(?:how long|hours|minutes|time)\b/.test(s) && !last ? 'mins' : 'days', is: 'train' }; return null;
}
const isGo = (k, x) => x && GO.find(g => g[0] === k)[2].test(x.name);
/** Every reading behind a question, as [{ date, v, wid }], oldest first. */
export function rowsOf(q, S, exMap, now) {
  const W = [...S.workouts].filter(w => w.date <= now).sort((a, b) => a.date < b.date ? -1 : 1);
  if (q.is === 'day') return readings(S, q.k, now);
  if (q.is === 'lift') return W.flatMap(w => { const l = w.entries.filter(e => e.ex === q.ex).flatMap(working); if (!l.length) return []; const w8 = Math.max(0, ...l.map(s => s.w || 0)), top = l.filter(s => (s.w || 0) === w8).sort((a, b) => (b.r || 0) - (a.r || 0))[0]; return [{ date: w.date, v: w8 || Math.max(0, ...l.map(s => s.r || 0)), reps: !w8, set: top, est: Math.max(0, ...l.map(e1rm)), wid: w.id }]; });
  if (q.is === 'go') return W.flatMap(w => { const l = w.entries.filter(e => isGo(q.k, exMap.get(e.ex))).flatMap(e => e.sets); if (!l.length) return []; const d = l.reduce((a, s) => a + (s.d || 0), 0), t = l.reduce((a, s) => a + (s.t || 0), 0); if (q.fast) return d >= q.fast * .98 && t ? [{ date: w.date, v: t * q.fast / d, d, t, wid: w.id }] : []; return [{ date: w.date, v: q.far ? d : t / 60, d, t, wid: w.id }]; });
  if (q.k === 'days' || q.is === 'cat') { const W2 = q.is === 'cat' ? W.filter(w => w.entries.some(e => q.k.includes(exMap.get(e.ex)?.category))) : W; const seen = new Map(); for (const w of W2) seen.has(w.date) || seen.set(w.date, { date: w.date, v: 1, wid: w.id }); return [...seen.values()]; }
  return W.map(w => ({ date: w.date, wid: w.id, v: q.k === 'vol' ? workoutVolume(w, exMap) : q.k === 'sets' ? setCount(w) : w.start && w.end ? (w.end - w.start) / 6e4 : 0 })).filter(r => r.v > 0);
}
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null, within = (l, p) => l.filter(r => (!p.from || r.date >= p.from) && r.date <= p.to);
/** Totals or averages for each day, week, month or year of a stretch, for a small chart. */
export function buckets(l, from, to, how) {
  const n = daysBetween(from, to) + 1, by = n <= 31 ? 'day' : n <= 200 ? 'week' : n <= 1200 ? 'month' : 'year', key = d => by === 'day' ? d : by === 'week' ? weekStart(d) : by === 'month' ? d.slice(0, 7) + '-01' : d.slice(0, 4) + '-01-01', m = new Map();
  for (let d = key(from); d <= to;) { m.set(d, []); d = by === 'day' ? addDays(d, 1) : by === 'week' ? addDays(d, 7) : by === 'month' ? key(addDays(d, 32)) : `${+d.slice(0, 4) + 1}-01-01`; }
  for (const r of l) m.get(key(r.date))?.push(r.v); return { by, rows: [...m].map(([from, v]) => ({ from, v: !v.length ? 0 : how === 'sum' ? v.reduce((a, b) => a + b, 0) : how === 'max' ? Math.max(...v) : mean(v), n: v.length })) };
}
/** The answer: a figure, what it is of, and what it sits beside. */
export function answer(q, S, exMap, now) {
  const rows = rowsOf(q, S, exMap, now), adds = q.is === 'go' || q.is === 'train' || q.is === 'cat', name = q.is === 'day' ? KINDS.find(k => k[0] === q.k)[1] : q.name; if (!rows.length) return { q, name, none: true };
  let op = q.op, p = q.p; if (q.limit && q.is === 'day') op = 'count'; op ||= q.is === 'lift' ? 'max' : adds ? 'sum' : 'mean'; if (op === 'sum' && !adds && q.k !== 'steps' && q.k !== 'water') op = 'mean'; if (op === 'mean' && adds && !p) p = null; if (op === 'mean' && (q.is === 'cat' || q.is === 'train' && q.k === 'days')) op = 'sum';
  if (op === 'last') { const l = p ? within(rows, p) : rows, r = l.at(-1); return r ? { q, name, op, p, date: r.date, row: r, n: l.length, ago: daysBetween(r.date, now) } : { q, name, none: true, p }; }
  if (op === 'latest') { const r = rows.at(-1), near = rows.filter(x => x.date > addDays(r.date, -30)); return { q, name, op, v: r.v, row: r, date: r.date, ago: daysBetween(r.date, now), n: near.length, mean: near.length > 2 ? mean(near.map(x => x.v)) : null, line: near.length > 3 ? near : null }; }
  p ||= op === 'max' || op === 'min' || op === 'weekday' || (q.is === 'lift') ? { from: null, to: now, name: 'ever' } : { from: addDays(now, -29), to: now, name: 'in the last 30 days' };
  const one = s => { const all = within(rows, s), l = q.limit && q.is === 'day' ? all.filter(r => q.limit.over ? q.limit.eq ? r.v >= q.limit.v : r.v > q.limit.v : r.v < q.limit.v) : all; if (!l.length) return op === 'count' ? { v: 0, n: 0, of: all.length } : null; if (op === 'count') return { v: q.k === 'sets' ? l.reduce((a, r) => a + r.v, 0) : l.length, n: l.length, of: all.length }; if (op === 'max' || op === 'min') { const r = l.reduce((a, r) => (op === 'max' ? r.v > a.v || (r.v === a.v && (r.set?.r || 0) > (a.set?.r || 0)) : r.v < a.v) ? r : a); return { v: r.v, n: l.length, row: r }; } return { v: op === 'sum' ? l.reduce((a, r) => a + r.v, 0) : mean(l.map(r => r.v)), n: l.length }; };
  if (op === 'weekday') { const v = Array(7).fill(0).map(() => []); for (const r of within(rows, p)) v[(toDay(r.date) + 3) % 7].push(r.v); const w = v.map(l => adds ? q.k === 'days' || q.is === 'cat' ? l.length : l.reduce((a, b) => a + b, 0) : mean(l) || 0), low = LEAST.test(q.text || ''), at = w.indexOf(Math.max(...w)); return { q, name, op, p, week: w, at, v: w[at], low }; }
  const a = one(p); if (!a) return { q, name, none: true, p, latest: rows.at(-1) }; const other = q.p2 || (op !== 'max' && op !== 'min' ? before(p) : null), b = other && (!other.from || q.p2 || rows[0].date <= other.from) ? one(other) : null;
  const l = within(rows, p), from = p.from && p.from > rows[0].date ? p.from : p.from && daysBetween(p.from, p.to) <= 31 ? p.from : rows[0].date, how = op === 'count' ? 'sum' : adds ? op === 'max' || op === 'min' ? 'max' : 'sum' : q.is === 'lift' ? 'max' : 'mean';
  const chart = daysBetween(from, p.to) >= 2 ? buckets(op === 'count' && q.k !== 'sets' ? l.filter(r => !q.limit || (q.limit.over ? q.limit.eq ? r.v >= q.limit.v : r.v > q.limit.v : r.v < q.limit.v)).map(r => ({ ...r, v: 1 })) : l, from, p.to, how) : null;
  return { q, name, op, p, ...a, was: b ? { ...b, p: other } : null, chart: chart && chart.rows.filter(r => r.n).length > 1 ? chart : null };
}

const TIMES = n => n === 2 ? 'twice' : `${n} times`, HALF = n => `${n} and a half times`;
/** How one figure sits beside another, in the words someone would use: "nearly 4 times as much as", "12% less than". */
export function beside(v, was, many = false) {
  if (!(was > 0) || !(v >= 0)) return null; const r = v / was, as = many ? 'as many as' : 'as much as', d = Math.abs(r - 1) * 100; if (d < .5) return ['About the same', 'as'];
  if (r >= 1.85) { const n = Math.round(r), x = r - n; return [r >= 20 ? `About ${n} times` : Math.abs(x) <= .05 ? `${x === 0 ? '' : 'About '}${TIMES(n)}`.replace(/^t/, 'T') : x > .35 ? `About ${HALF(n)}` : x < -.35 ? `About ${HALF(n - 1)}` : `${x < 0 ? 'Nearly' : 'More than'} ${TIMES(n)}`, as]; }
  if (r === 0) return null; if (r <= .54) return [r < .1 ? 'A small part' : r < .22 ? 'Less than a quarter' : r < .28 ? 'About a quarter' : r < .3 ? 'More than a quarter' : r < .37 ? 'About a third' : r < .46 ? 'Less than half' : 'About half', r < .1 ? 'of' : as];
  return [`${d < 10 ? Math.round(d * 10) / 10 : Math.round(d)}%`, r > 1 ? 'more than' : many ? 'fewer than' : 'less than'];
}
const DAYQ = { sleep: 'do I sleep most', steps: 'do I walk the most steps', water: 'do I drink the most water', mood: 'is my mood best', prot: 'do I eat the most protein', kcal: 'do I eat the most calories', rhr: 'is my resting heart rate highest' }, GOQ = { run: 'run', ride: 'cycle', swim: 'swim', walk: 'walk' };
/** What someone might ask next, as [[what the button says, the question it asks]]. Each is a question the box itself understands. */
export function next(text, a, now) {
  const { q, p } = a, out = [], clean = text.trim().replace(/[?!.]+$/, ''), low = clean.toLowerCase(), had = q.p?.text, i = had ? low.indexOf(had) : -1, y = now.slice(0, 4), yr = now.slice(5) < '01-15' ? 'last year' : 'this year', mo = now.slice(8) < '04' ? 'last month' : 'this month', big = s => s[0].toUpperCase() + s.slice(1);
  const at = when => `${(i < 0 ? clean : clean.slice(0, i) + clean.slice(i + had.length)).replace(/\s+/g, ' ').trim()} ${when}?`, month = d => `${MONTHS[+d.slice(5, 7) - 1].replace(/^./, c => c.toUpperCase())} ${d.slice(0, 4)}`;
  if (a.op === 'latest') { out.push(['Last month', `What was my average ${a.name.toLowerCase()} last month?`], [big(yr), `What was my average ${a.name.toLowerCase()} ${yr}?`]); return out; }
  if (q.is === 'lift') { if (a.op === 'last') out.push(['My best', `What is my best ${q.name.toLowerCase()}?`]); else out.push(['When I last did it', `When did I last do ${q.name.toLowerCase()}?`]); if (a.op !== 'last' && !q.p2) { if (p?.name !== yr) out.push([big(yr), at(yr)]); if (p?.from) out.push(['Of all time', at('ever')]); } return out; }
  if (a.op === 'last') { if (q.is === 'go') out.push([big(mo), `How far did I ${GOQ[q.k]} ${mo}?`], [big(yr), `How far did I ${GOQ[q.k]} ${yr}?`]); return out; }
  if (a.op !== 'weekday' && !q.p2 && !q.fast) {
    const b = a.was?.v ? before(p) : null, t = q.p?.text || '';
    if (b && /-01-01$/.test(p.from) && !/last \d|months?|weeks?/.test(t) && p.to > `${p.from.slice(0, 4)}-01-31`) out.push(['The year before', at(`in ${b.from.slice(0, 4)}`)]);
    else if (b && /-01$/.test(p.from) && p.to.slice(0, 7) === p.from.slice(0, 7) && !/days?|weeks?/.test(t) && t !== 'today') out.push(['The month before', at(`in ${month(b.from)}`)]);
    else if (b && /week/.test(t) && !/weeks/.test(t)) out.push(['The week before', at(`in the week of ${+b.from.slice(8)} ${month(b.from)}`)]);
    else if (!t && !a.none) out.push(['Last month', at('last month')]);
    if (p?.name !== yr && p?.name !== `in ${yr === 'this year' ? y : y - 1}`) out.push([big(yr), at(yr)]); if (p?.from) out.push(['All time', at(q.is === 'day' ? 'overall' : 'in total')]);
  }
  if (a.op !== 'weekday' && !q.fast && !a.none) { const w = q.is === 'day' ? DAYQ[q.k] : q.is === 'go' ? `do I ${GOQ[q.k]} most` : q.is === 'cat' ? `do I train ${q.name} most` : q.k === 'vol' ? 'do I lift most' : q.k === 'days' ? 'do I train most' : null; if (w) out.push(['By day of the week', `Which day ${w}?`]); }
  return out.slice(0, 4);
}
