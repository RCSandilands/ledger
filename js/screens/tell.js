// One box for everything: what was typed as things to save, and what it asks as an answer with its figures.
import { html, useState, useEffect, useMemo, Icon, Sec, go, toast } from '../ui/kit.js';
import { S, exMap, index, dayLog, setDay, saveBodyweight, saveWorkout, deleteWorkout, saveProfile, persistActive, emit, eaten, setEaten, logFood, uid, clone } from '../lib/store.js';
import { today, addDays, fFull, fDayMonth, fMonthShort, fWeekday, fLong, clock as mmss } from '../lib/dates.js';
import { tell, eaten as isFood, mealIn, foodWords } from '../lib/tell.js';
import { read, answer } from '../lib/ask.js';
import { weightText, hours, MOODS } from '../lib/well.js';
import { kg, many, tonnes, thousands, setText } from '../lib/stats.js';
import { mealNow, mealName, slim } from '../lib/food.js';
import { DAYS } from '../lib/insights.js';
import { clockOf, span } from '../lib/sleep.js';
import { KINDS } from '../lib/years.js';
import { Bars, LineChart } from '../ui/charts.js';
import { Roll } from '../ui/motion.js';
import { feel } from '../ui/feel.js';
import { own } from './well.js';
import { show, drawn } from './years.js';
import { useWords, Rows } from './kitchen.js';
const times = id => index().get(id)?.length || 0, cap = s => s[0].toUpperCase() + s.slice(1);
export const TRY = [['Bench 80 for 5, 5, 5', 'dumbbell'], ['Slept 7 and a half hours, feeling good', 'moon'], ['Ran 5k in 28 minutes yesterday', 'shoe'], ['2 eggs on toast and a tea', 'food'], ['When did I last squat?', 'history'], ['How far did I run last month?', 'chart'], ['Average sleep this year', 'chart'], ['Which day do I train most?', 'cal']];
/* ---------- saving ---------- */
const sets = l => { const same = l.every(s => s.w === l[0].w), r = l.map(s => s.r), all = same && r.every(x => x === r[0]); return l[0].d || l[0].t && !l[0].r ? setText(l[0]) : all && l.length > 1 ? `${l.length} sets of ${r[0]}${l[0].w != null ? ` at ${kg(l[0].w)} kg` : ''}` : same && l[0].w != null ? `${kg(l[0].w)} kg for ${r.join(', ')}` : l.map(s => s.w != null ? `${kg(s.w)} × ${s.r}` : s.r).join(', ') + (l[0].w == null ? l.length === 1 && l[0].r === 1 ? ' rep' : ' reps' : ''); };
const LOOK = { kg: ['scale', 'Weight', v => weightText(v, S.profile.weightUnit)], sleep: ['moon', 'Sleep', hours], steps: ['shoe', 'Steps', v => v.toLocaleString('en-GB')], water: ['drop', 'Water', v => `${thousands(v)} ml`], mood: ['smile', 'Mood', v => MOODS[v - 1][1]] };
const lookOf = a => a.k === 'lift' ? ['dumbbell', a.name, sets(a.sets)] : a.k === 'go' ? ['shoe', a.name, sets(a.sets)] : [LOOK[a.k][0], LOOK[a.k][1], LOOK[a.k][2](a.v)];
/** Saves what was read. Returns a way to take it all back. */
export function put(acts, date, at) {
  const undo = [], now = today();
  for (const a of acts) {
    if (a.k === 'kg') { const was = S.bodyweight; saveBodyweight([...was.filter(b => b.date !== date), { date, v: a.v }]); undo.push(() => saveBodyweight([...was])); }
    else if (a.k === 'lift' || a.k === 'go') continue;
    else { const d = dayLog(date), was = Object.fromEntries(['sleep', 'rest', 'night', 'from', 'steps', 'water', 'mood'].map(k => [k, d[k] ?? null])); setDay(date, a.k === 'water' ? { water: (d.water || 0) + a.v } : { [a.k]: a.v, ...((a.k === 'sleep' || a.k === 'steps') && own(d, a.k)) }); undo.push(() => setDay(date, was)); }
  }
  const moves = acts.filter(a => a.k === 'lift' || a.k === 'go'); if (moves.length) {
    const entries = () => moves.map(a => ({ id: uid(), ex: a.ex, note: '', sets: a.sets.map(s => ({ ...s })) })), live = S.active && date === now, onlyGo = moves.every(a => a.k === 'go'), same = !onlyGo && S.workouts.find(w => w.date === date && !w.watch && w.src !== 'moved' && !w.cls && !w.plan);
    if (live) { const add = entries().map(e => ({ ...e, sets: e.sets.map(s => ({ ...s, done: true })) })), ids = add.map(e => e.id); S.active.entries.push(...add); persistActive(); undo.push(() => { if (S.active) { S.active.entries = S.active.entries.filter(e => !ids.includes(e.id)); persistActive(); } }); }
    else if (same) { const was = clone(same), w = clone(same); w.entries.push(...entries()); saveWorkout(w); undo.push(() => saveWorkout(was)); }
    else { const long = moves.reduce((t, a) => t + a.sets.reduce((x, s) => x + (s.t || 0), 0), 0), start = at != null ? new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8), 0, at).getTime() : date === now && long ? Date.now() - long * 1000 : null, w = { id: uid(), date, name: '', entries: entries(), ...(start && long && { start, end: start + long * 1000 }) }; saveWorkout(w); saveProfile({ sinceBackup: (S.profile.sinceBackup || 0) + 1 }); undo.push(() => deleteWorkout(w.id)); }
  }
  return () => undo.reverse().forEach(f => f());
}
/** An entry's name carries when it was had, so a time given in words lands in the right place on the day clock. */
const idAt = (date, m) => new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8), 0, m).getTime().toString(36) + Math.random().toString(36).slice(2, 8), mealAt = m => m < 660 ? 'b' : m < 960 ? 'l' : m >= 1020 && m < 1290 ? 'd' : 's';
export function Tell({ text, done }) {
  const now = today(), r = useMemo(() => tell(text, { now, list: S.exercises, times, unit: S.profile.weightUnit }), [text, now]), food = r.rest && (isFood(r.rest) || mealIn(text.toLowerCase())) ? foodWords(r.rest) : '', w = useWords(food), [off, setOff] = useState([]); useEffect(() => setOff([]), [text]);
  const acts = r.acts.filter((_, i) => !off.includes(i)), ok = food ? w.rows.filter(x => x.f) : [], n = acts.length + ok.length; if (!r.acts.length && !(food && w.rows.length)) return null;
  const meal = mealIn(text.toLowerCase()) || (r.clock != null ? mealAt(r.clock) : r.date === now ? mealNow() : 's'), lift = acts.some(a => a.k === 'lift' || a.k === 'go');
  const save = () => { const back = [put(acts, r.date, r.clock)]; if (ok.length) { const was = eaten(r.date); logFood(r.date, ...ok.map(x => ({ meal, f: slim(x.f), g: x.g, ...(r.clock != null && { id: idAt(r.date, r.clock) }) }))); back.push(() => setEaten(r.date, was)); } feel.tap(); toast(n === 1 ? `${acts[0] ? lookOf(acts[0])[1] : ok[0].f.name} saved` : `${n} things saved`, { action: 'Undo', run: () => back.reverse().forEach(f => f()) }); done(); };
  return html`<section class="tell" aria-label="Ready to save"><p class="tell-h">${r.date === now ? 'Save to today' : `Save to ${fLong(r.date)}`}${r.clock != null ? `, ${clockOf(r.clock)}` : ''}</p>
    ${r.acts.map((a, i) => { const [ic, t, v] = lookOf(a); return !off.includes(i) && html`<div class="tell-r" key=${i}><span class="lk"><${Icon} n=${ic} /></span><span class="grow"><b>${t}</b><small>${v}</small></span><button class="iconbtn" aria-label=${`Leave out ${t}`} onClick=${() => setOff([...off, i])}><${Icon} n="x" s="18" /></button></div>`; })}
    ${food && w.rows.length > 0 && html`<${Rows} w=${w} learn />`}${ok.length > 0 && html`<p class="note tell-n">Goes under ${mealName(meal).toLowerCase()}.</p>`}${lift && S.active && r.date === now && html`<p class="note tell-n">Goes into the workout you have open.</p>`}${r.rest && !food && html`<p class="note tell-n">Not sure what to do with “${r.rest}”, so it is left out.</p>`}
    <button class="btn primary" disabled=${!n} onClick=${save}>${n > 1 ? `Save ${n} things` : 'Save'}</button></section>`;
}
/* ---------- answering ---------- */
const far = v => `${v >= 100 ? thousands(v) : Math.round(v * 10) / 10} km`, NOUN = { run: 'run', ride: 'ride', swim: 'swim', walk: 'walk' }, plural = (n, w) => `${thousands(n)} ${n === 1 ? w : w + 's'}`;
const fmt = (q, v, op) => op === 'count' ? q.k === 'sets' ? plural(v, 'set') : q.is === 'go' ? plural(v, NOUN[q.k]) : q.is === 'day' ? plural(v, 'day') : plural(v, 'day') : q.fast ? mmss(v) : q.is === 'day' ? show(q.k, v) : q.is === 'lift' ? `${kg(v)} kg` : q.is === 'go' ? q.far ? far(v) : span(v) : q.k === 'vol' ? tonnes(v) : q.k === 'mins' ? span(v) : q.k === 'sets' ? plural(Math.round(v), 'set') : plural(Math.round(v), 'day');
const what = a => { const { q, op } = a, n = a.name?.toLowerCase(), VOL = { vol: 'lifted', sets: 'done', mins: 'training', days: 'trained' }; if (q.fast) return 'at your best pace over that distance'; if (q.is === 'day' && a.p.from === a.p.to && op !== 'count') return n; if (q.is === 'day') return op === 'count' ? `${q.limit ? `${q.limit.over ? q.limit.eq ? 'at' : 'over' : 'under'} ${show(q.k, q.limit.v)}` : `with ${n} recorded`}` : op === 'max' ? `was your highest ${n}` : op === 'min' ? `was your lowest ${n}` : op === 'sum' ? `of ${n} in all` : `your average ${n}`; if (q.is === 'lift') return op === 'count' ? `with ${a.name}` : op === 'min' ? `was your lightest ${a.name}` : op === 'mean' ? `on average, top set of ${a.name}` : `was your heaviest ${a.name}`; if (q.is === 'go') return op === 'max' ? `was your longest ${NOUN[q.k]}` : op === 'min' ? `was your shortest ${NOUN[q.k]}` : op === 'mean' ? `on average, each ${NOUN[q.k]}` : op === 'count' ? '' : { run: 'run', ride: 'cycled', swim: 'swum', walk: 'walked' }[q.k]; if (q.is === 'cat') return `training ${q.name}`; return op === 'max' ? 'was your most in one workout' : op === 'min' ? 'was your least in one workout' : op === 'mean' ? 'on average, each workout' : VOL[q.k] || ''; };
const linkOf = a => { const { q } = a; return a.row?.wid ? [`workout/${a.row.wid}`, 'Open that workout'] : q.is === 'day' ? a.row ? [`clock/${a.row.date}`, 'See that day'] : [`years/${q.k}`, 'See it over the years'] : q.is === 'lift' ? ['exercise/' + encodeURIComponent(q.ex), `Everything on ${a.name}`] : ['history', 'See your workouts']; };
const ago = n => n === 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : n < 700 ? `${Math.round(n / 30.4)} months ago` : `${Math.floor(n / 365)} years ago`;
export function Answer({ text }) {
  const now = today(), a = useMemo(() => { const q = read(text, { now, list: S.exercises, times }); return q && answer(q, S, exMap(), now); }, [text, now, S.v]); if (!a) return null; const { q } = a, [to, lab] = linkOf(a);
  if (a.none) return html`<section class="ans" role="status"><b class="ans-0">Nothing recorded${a.p && a.p.name !== 'ever' ? ` ${a.p.name}` : ' yet'}</b><p class="mut">${a.latest ? `The latest is from ${fFull(a.latest.date)}.` : q.is === 'lift' ? `Ledger has no sets of ${a.name}.` : 'Once it is logged, you can ask about it here.'}</p></section>`;
  if (a.op === 'last') { const s = a.row, more = q.is === 'lift' && s.set ? sets([s.set]) : q.is === 'go' ? [s.d && far(s.d), s.t && span(s.t / 60)].filter(Boolean).join(' in ') : ''; return html`<section class="ans" role="status"><b class="ans-n">${cap(ago(a.ago))}</b><p>${`${fLong(a.date)}${a.date.slice(0, 4) !== now.slice(0, 4) ? ` ${a.date.slice(0, 4)}` : ''}${more ? `. ${q.is === 'lift' ? 'Your top set was ' : ''}${more}` : ''}.`}</p><button class="link" onClick=${() => go(s.wid ? 'workout/' + s.wid : 'clock/' + a.date)}>${s.wid ? 'Open that workout' : 'See that day'}</button></section>`; }
  if (a.op === 'weekday') return html`<section class="ans" role="status"><b class="ans-n">${DAYS[a.at]}</b><p>${q.is === 'day' ? `Your highest ${a.name.toLowerCase()}, ${show(q.k, a.v)} on average.` : `${fmt(q, a.v, q.k === 'days' || q.is === 'cat' ? 'count' : 'sum')}, more than any other day of the week.`}</p><div class="ans-w" aria-hidden="true">${a.week.map((v, i) => { const lo = q.is === 'day' ? Math.min(...a.week) * .9 : 0; return html`<span class=${i === a.at ? 'on' : ''}><i style=${`height:${Math.max(3, (v - lo) / (a.v - lo || 1) * 100)}%`}></i>${DAYS[i][0]}</span>`; })}</div></section>`;
  const c = a.chart, d = a.was && a.was.v ? (a.v - a.was.v) / a.was.v * 100 : null, reps = q.is === 'lift' && a.row?.reps, big = reps ? plural(a.v, 'rep') : fmt(q, a.v, a.op), x = f => c.by === 'day' ? fDayMonth(f) : c.by === 'week' ? `Week of ${fDayMonth(f)}` : c.by === 'month' ? fMonthShort(f) : f.slice(0, 4), ends = f => c.by === 'week' ? fDayMonth(f) : x(f);
  const line = q.is === 'day' && a.op !== 'count' && !KINDS.find(k => k[0] === q.k)[2] ? drawn(q.k) : null, scale = q.is === 'day' && q.k === 'water' ? .001 : 1, unit = a.op === 'count' ? '' : q.is === 'day' ? { sleep: ' h', water: ' l' }[q.k] || '' : q.is === 'lift' ? ' kg' : q.is === 'go' ? q.far ? ' km' : ' min' : '';
  return html`<section class="ans" role="status"><b class="ans-n"><${Roll} t=${big} /></b><p>${`${what(a)}${a.p.name === 'ever' ? a.row ? '' : ' in all your records' : a.row ? `, ${a.p.name}` : ` ${a.p.name}`}${a.row ? `, on ${fFull(a.row.date)}` : ''}`.trim().replace(/^,\s*/, '').replace(/^./, m => m.toUpperCase())}.${q.is === 'lift' && a.row?.set?.r && !reps ? ` You did ${a.row.set.r} ${a.row.set.r === 1 ? 'rep' : 'reps'}.` : ''}</p>
    ${a.was && html`<p class="ans-d">${d != null && Math.abs(d) >= .5 && html`<span>${`${Math.abs(d) < 10 ? Math.round(Math.abs(d) * 10) / 10 : Math.round(Math.abs(d))}% ${d > 0 ? 'more' : 'less'}`}</span>`}${` ${d != null && Math.abs(d) < .5 ? 'About the same as' : d == null ? 'It was' : 'than'} ${fmt(q, a.was.v, a.op)} ${a.was.p.name}.`}</p>`}
    ${c && line && html`<${LineChart} height=${150} label=${a.name} unit=${line[1]} points=${c.rows.filter(r => r.n).map(r => ({ date: r.from, v: line[0](r.v) }))} />`}${c && !q.fast && !line && html`<${Bars} height=${128} rows=${c.rows.map(r => ({ key: r.from, label: x(r.from), x: ends(r.from), v: r.v * scale }))} label=${a.op === 'count' ? 'How many, over that time' : `By ${c.by}`} unit=${unit} />`}<button class="link" onClick=${() => go(to)}>${lab}</button></section>`;
}
