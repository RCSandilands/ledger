import { WellTabs, allOf } from '../ui/areas.js';
import { pinsOf, menuOf, MOST } from '../lib/menu.js';
import { html, useState, useStore, Icon, Head, Sec, Seg, Chips, Line, go, toast, openSheet, closeSheet, Fold } from '../ui/kit.js';
import { feel } from '../ui/feel.js';
import { S, saveProfile, saveBodyweight, saveMeasures, dayLog, setDay, activePlan, activeRun } from '../lib/store.js';
import { CafCard } from './caffeine.js';
import { dayLine } from '../lib/heat.js';
import { ReadyCard } from './body.js';
import { HealthCard } from './health.js';
import { today, addDays, fLong, fFull, fDayMonth, fWeekday, ago, daysBetween, weekStart } from '../lib/dates.js';
import { clockOf, span, nightList, habits, steady } from '../lib/sleep.js';
import { MOODS, PARTS, weightText, lengthText, weightTrend, review, hours, toStone, LB } from '../lib/well.js';
import { g1, energy, eUnit } from '../lib/food.js';
import { YearsLink } from './years.js';
import { AREA } from '../ui/viz.js';
import { readings, moved } from '../lib/comp.js';
import { LineChart, Bars, Meter } from '../ui/charts.js';
import { CycleCard } from './cycle.js';
import { Step, plural } from './plan.js';
import { WeightInput } from './targets.js';
import { Patterns } from './trends.js';
import { workoutAwards, awardText } from './common.js';
/** Once a figure is typed in by hand it is no longer the watch’s, and an import leaves it alone. */
export const own = (d, k) => { const from = { ...d.from }; delete from[k]; return { from: Object.keys(from).length ? from : null, ...(k === 'sleep' && { night: null }) }; };
const litres = ml => `${Math.round(ml / 100) / 10} litres`;
/** Water, sleep, steps and mood for one day. Used here and on Today. */
/** How someone feels, in one tap. */
export function MoodRow({ date }) { const d = dayLog(date), put = o => setDay(date, o); return html`<div class="well w-smile"><span class="well-h"><${Icon} n="smile" /><b class="grow">How are you?</b>${d.mood && html`<small>${MOODS[d.mood - 1][1]}</small>`}</span><div class="moods" role="group" aria-label="Mood">${MOODS.map(([v, t]) => html`<button aria-pressed=${d.mood === v} onClick=${() => put({ mood: d.mood === v ? null : v })}>${t}</button>`)}</div></div>`; }
export function DayLog({ date, short }) {
  const d = dayLog(date), p = S.profile, w = d.water || 0, put = o => setDay(date, o);
  return html`<div class="wells"><div class="well w-drop"><span class="well-h"><${Icon} n="drop" /><span class="grow"><b>Water</b><small>${Math.round(w / 100) / 10} of ${litres(p.water)}</small></span><button class="rnd" aria-label=${`Take off ${p.glass} ml`} disabled=${!w} onClick=${() => put({ water: Math.max(0, w - p.glass) || null })}>−</button><button class="rnd on" aria-label=${`Add ${p.glass} ml of water`} onClick=${() => { feel.tap(); put({ water: w + p.glass }); }}>+</button></span><${Meter} v=${w / p.water} label=${`Water, ${litres(w)}`} /></div>
    <div class="duo"><button class="well w-moon" onClick=${() => d.night ? go('sleep/' + date) : sleepSheet(date)}><${Icon} n="moon" /><b>${d.sleep ? hours(d.sleep) : 'Sleep'}</b><small>${d.sleep ? (d.rest ? ['', 'Broken', 'Fair', 'Good', 'Very good'][d.rest] + ' sleep' : d.night ? `${clockOf(d.night.on)} to ${clockOf(d.night.off)}` : 'Last night') : 'Log last night'}</small></button><button class="well w-shoe" onClick=${() => openSheet(() => html`<${StepSheet} date=${date} />`, { label: 'Steps' })}><${Icon} n="steps" /><b>${d.steps ? d.steps.toLocaleString('en-GB') : 'Steps'}</b><small>${d.steps ? `of ${p.steps.toLocaleString('en-GB')}` : 'Copy from your phone'}</small></button></div>
    <${MoodRow} date=${date} />
    ${!short && html`<${Note} key=${date} d=${d} put=${put} />`}</div>`;
}
/** A line about the day, out of the way until there is something to say. */
function Note({ d, put }) { const [on, set] = useState(!!d.note); return on ? html`<label class="field note1"><span>Note</span><textarea rows="2" maxlength="500" placeholder="Anything worth remembering about today" onChange=${e => put({ note: e.target.value.trim() })}>${d.note || ''}</textarea></label>` : html`<button class="link notel" onClick=${() => set(true)}><${Icon} n="note" s="18" />Add a note</button>`; }
export const sleepSheet = date => openSheet(() => html`<${SleepSheet} date=${date} />`, { label: 'Sleep' });
function SleepSheet({ date }) {
  const d = dayLog(date), [h, setH] = useState(d.sleep || S.profile.sleep || 8), [q, setQ] = useState(d.rest || 3);
  return html`<div class="pad"><h2>Sleep</h2><p class="mut">The night before ${date === today() ? 'today' : fDayMonth(date)}.</p><div class="bigstep"><${Step} v=${h} min=${0} max=${16} step=${.25} show=${hours(h)} label="sleep" on=${setH} /></div><${Seg} label="How well" value=${q} options=${[[1, 'Broken'], [2, 'Fair'], [3, 'Good'], [4, 'Very good']]} onChange=${setQ} /><div class="stack"><button class="btn primary" onClick=${() => closeSheet(() => setDay(date, { sleep: h || null, rest: h ? q : null, ...(h !== d.sleep && own(d, 'sleep')) }))}>Save sleep</button>${d.sleep && html`<button class="btn ghost" onClick=${() => closeSheet(() => setDay(date, { sleep: null, rest: null, ...own(d, 'sleep') }))}>Remove</button>`}</div></div>`;
}
const StepSheet = ({ date }) => html`<form class="pad" onSubmit=${e => { e.preventDefault(); const n = Math.round(+e.target.n.value.replace(/[^\d.]/g, '')); if (n > 200000) return toast('That is more steps than fits in a day. Check the number.'); closeSheet(() => setDay(date, { steps: n || null, ...own(dayLog(date), 'steps') })); }}><h2>Steps</h2><p class="mut">Copy the number from your phone’s health app or your watch. <button type="button" class="link" onClick=${() => go('devices')}>Bring in many days at once</button></p><label class="field"><span>Steps ${date === today() ? "today" : "on " + fDayMonth(date)}</span><input name="n" inputmode="numeric" maxlength="7" value=${dayLog(date).steps || ''} /></label><button class="btn primary">Save steps</button></form>`;
export function WeightSheet() {
  const p = S.profile, l = S.bodyweight, [kg, setKg] = useState(l.at(-1)?.v || NaN), [date, setDate] = useState(today()), ok = kg > 25 && kg < 400 && date && date <= today();
  return html`<div class="pad"><h2>Log your weight</h2><div class="field"><span class="with">Weight<button class="link" onClick=${() => saveProfile({ weightUnit: p.weightUnit === 'st' ? 'kg' : 'st' })}>Use ${p.weightUnit === 'st' ? 'kilograms' : 'stone'}</button></span><${WeightInput} key=${p.weightUnit} kg=${kg} unit=${p.weightUnit} onChange=${setKg} /></div><label class="field"><span>Date</span><input type="date" max=${today()} value=${date} onChange=${e => setDate(e.target.value)} /></label><button class="btn primary" disabled=${!ok} onClick=${() => closeSheet(() => { saveBodyweight([...S.bodyweight.filter(b => b.date !== date), { date, v: Math.round(kg * 100) / 100 }]); toast('Weight saved'); })}>Save weight</button></div>`;
}
export const logWeight = () => openSheet(() => html`<${WeightSheet} />`, { label: 'Log your weight' });
function TapeSheet() {
  const ft = S.profile.heightUnit === 'ft', last = k => { const m = S.measures.findLast(x => x[k]); return m ? Math.round(m[k] / (ft ? 2.54 : 1) * 10) / 10 : ''; };
  return html`<form class="pad" onSubmit=${e => { e.preventDefault(); const o = { date: today() }; for (const [k] of PARTS) { const v = parseFloat(e.target[k].value.replace(',', '.')); if (v > 0) o[k] = Math.round(v * (ft ? 2.54 : 1) * 10) / 10; } if (Object.keys(o).length > 1) closeSheet(() => { saveMeasures([...S.measures.filter(m => m.date !== o.date), { ...S.measures.find(m => m.date === o.date), ...o }]); toast('Measurements saved'); }); }}><h2>Measure up</h2><p class="mut">In ${ft ? 'inches' : 'centimetres'}. Fill in only the ones you want. The hint shows your last figure.</p><div class="cols2">${PARTS.map(([k, t]) => html`<label class="field"><span>${t}</span><input name=${k} inputmode="decimal" autocomplete="off" placeholder=${last(k)} /></label>`)}</div><button class="btn primary">Save measurements</button></form>`;
}
const sleepLine = now => { const l = nightList(S.days, addDays(now, -13), now), h = habits(l); return l.length < 2 ? 'Your nights, bedtimes and patterns' : `${span(h.hours * 60)} a night lately${h.spread != null ? `, bedtimes ${steady(h.spread).toLowerCase()}` : ''}`; };
const TREND = [['sleep', 'Sleep', '', d => d.sleep, v => span(v * 60)], ['steps', 'Steps', '', d => d.steps, v => Math.round(v).toLocaleString('en-GB')], ['water', 'Water', ' litres', d => d.water / 1000, v => `${g1(v)} litres`], ['mood', 'Mood', '', d => d.mood, v => g1(v)]];
/** The sections someone opens most, chosen by them, and a way to all the rest. */
function Pins() {
  const p = S.profile, l = pinsOf(p), d = dayLog(today()), hot = dayLine(d);
  return html`<section class="pins" aria-label="Shortcuts"><div class="sec-h"><h2>Shortcuts</h2><button class="link" onClick=${() => openSheet(() => html`<${PinSheet} />`, { label: 'Choose shortcuts' })}>Change</button></div>
    ${l.length > 0 && html`<div class="quick8">${l.map(([r, i, t]) => html`<button key=${r} onClick=${() => go(r)}><${Icon} n=${i} s="24" />${t}</button>`)}</div>`}
    ${hot && html`<p class="note pad-x">${`Heat and cold today: ${hot}`}</p>`}<div class="pad-x"><button class="btn menu-all" onClick=${() => allOf('Wellbeing')}><${Icon} n="grid" s="20" />Everything in Wellbeing</button></div></section>`;
}
function PinSheet() {
  useStore(); const on = pinsOf(S.profile).map(x => x[0]), full = on.length >= MOST;
  return html`<div class="menus"><h2>Choose shortcuts</h2><p class="mut">${full ? `That is all ${MOST}. Take one off to add another.` : `Up to ${MOST}. They show in the order you pick them.`}</p>${menuOf('Wellbeing', S.profile).map(([g, l]) => html`<h3 class="menuh">${g}</h3><div class="menug">${l.filter(x => x[0] !== 'wellbeing').map(([r, i, t]) => { const is = on.includes(r); return html`<button key=${r} aria-pressed=${is} disabled=${!is && full} onClick=${() => saveProfile({ wellPins: is ? on.filter(x => x !== r) : [...on, r] })}><${Icon} n=${is ? 'check' : i} s="22" /><span>${t}</span></button>`; })}</div>`)}<button class="btn primary menu-s" onClick=${() => closeSheet()}>Done</button></div>`;
}
export function Wellbeing({ date = today() }) {
  useStore(); const now = today(), p = S.profile, d = daysBetween(now, date), name = d === 0 ? 'Today' : d === -1 ? 'Yesterday' : fLong(date), to = x => location.replace('#/wellbeing' + (x === now ? '' : '/' + x)), [k, setK] = useState('sleep'), T = TREND.find(t => t[0] === k), bw = S.bodyweight, st = p.weightUnit === 'st', tr = bw.length ? weightTrend(bw, bw.at(-1).date) : null, mv = moved(readings(S, 'kg')), over = mv == null || Math.abs(mv) < .1 ? '' : ` Over a month it is ${mv > 0 ? 'up' : 'down'} ${st ? g1(Math.abs(mv) * LB) + ' lb' : g1(Math.abs(mv)) + ' kg'}.`;
  const rows = Array.from({ length: 14 }, (_, i) => { const x = addDays(now, i - 13), v = T[3](S.days[x] || {}); return { v: v > 0 ? v : 0, label: fDayMonth(x), x: fDayMonth(x) }; }), seen = rows.filter(r => r.v), avg = seen.length > 1 ? seen.reduce((a, r) => a + r.v, 0) / seen.length : 0, ft = p.heightUnit === 'ft';
  return html`<main><header class="head daynav"><button class="iconbtn" aria-label="Day before" onClick=${() => to(addDays(date, -1))}><${Icon} n="back" /></button><div class="head-t"><h1>Wellbeing</h1><p>${d > -2 ? `${name}, ${fLong(date)}` : name}</p></div><button class="iconbtn" aria-label="Day after" disabled=${d >= 0} onClick=${() => to(addDays(date, 1))}><${Icon} n="next" /></button></header><${WellTabs} at="wellbeing" />
    <div class="pad-x"><${DayLog} key=${date} date=${date} /></div>
    <${Pins} />
    ${date === now && html`<${HealthCard} /><${ReadyCard} /><${CafCard} />`}<${CycleCard} />

    <${Sec} title="Last two weeks" right=${html`<${YearsLink} k=${k} />`}><div class="pad-x"><${Seg} label="Measure" value=${k} options=${TREND.map(t => [t[0], t[1]])} onChange=${setK} />${seen.length ? html`<${Bars} rows=${rows} avg=${avg} avgLabel=${`Average ${T[4](avg)}`} col=${AREA[k]} say=${T[4]} label=${T[1] + ', day by day'} unit=${T[2]} />` : html`<p class="chart-empty">Nothing logged yet. It fills in as you go.</p>`}</div></${Sec}>
    <${Sec} title="Weight" right=${html`<button class="link" onClick=${logWeight}>Log weight</button>`} note=${bw.length ? `${weightText(bw.at(-1).v, p.weightUnit)}, ${ago(bw.at(-1).date)}.${tr?.change != null ? ` The average for the last seven days is ${Math.abs(tr.change) < .1 ? 'the same as' : `${st ? g1(Math.abs(tr.change) * LB) + ' lb' : g1(Math.abs(tr.change)) + ' kg'} ${tr.change > 0 ? 'above' : 'below'}`} the seven before.${over}` : ''}` : 'Weigh in at the same time of day, once or twice a week. Day to day it moves about, so look at the trend.'}>${bw.length > 1 && html`<div class="pad-x"><${LineChart} mean points=${bw.map(b => ({ date: b.date, v: st ? Math.round(b.v * LB * 10) / 10 : b.v }))} unit=${st ? ' lb' : ' kg'} label="Bodyweight" height=${170} /></div>`}</${Sec}>
    <${Fold} title="Measurements" sub=${S.measures.length ? `Last taken ${ago(S.measures.at(-1).date)}` : 'A tape measure shows changes the scales miss'}><${Sec} title="Measurements" right=${html`<button class="link" onClick=${() => openSheet(() => html`<${TapeSheet} />`, { label: 'Measure up' })}>Measure up</button>`} note=${S.measures.length ? '' : 'A tape measure shows changes the scales miss.'}>${PARTS.filter(([x]) => S.measures.some(m => m[x])).map(([x, t]) => { const l = S.measures.filter(m => m[x]), a = l.at(-1), b = l[0], diff = a[x] - b[x]; return html`<div class="kv"><span class="grow">${t}<small>${ago(a.date)}</small></span><b>${lengthText(a[x], p.heightUnit)}</b>${l.length > 1 && html`<small class="num">${`${diff > 0 ? '+' : diff < 0 ? '−' : ''}${lengthText(Math.abs(diff), p.heightUnit)} since ${fDayMonth(b.date)}`}</small>`}</div>`; })}</${Sec}></${Fold}><${Fold} title="What goes with what" sub="Compare sleep, steps and water with your mood and lifting"><${Patterns} /></${Fold}></main>`;
}
/* ---------- weekly review ---------- */
export function Review({ date = today() }) {
  useStore(); const now = today(), plan = [activePlan(), activeRun()].filter(p => p && p.start <= addDays(weekStart(date), 6)), r = review(S, date, plan.length ? plan.reduce((a, p) => a + p.days.length, 0) : null), t = S.profile.target, p = S.profile, cur = r.to >= now, first = [S.workouts.at(-1)?.date, Object.keys(S.diary).sort()[0], Object.keys(S.days).sort()[0]].filter(Boolean).sort()[0], won = r.workouts.flatMap(workoutAwards), to = x => location.replace('#/review/' + x);
  const row = (icon, title, big, sub, v) => html`<div class="rev"><${Icon} n=${icon} /><span class="grow"><b>${title}</b><small>${sub}</small>${v != null && html`<${Meter} v=${v} label=${`${title}, ${Math.round(v * 100)}% of goal`} />`}</span><span class="num">${big}</span></div>`, none = html`<span class="mut">Not logged</span>`;
  return html`<main><header class="head daynav"><button class="iconbtn" aria-label="Week before" disabled=${!first || r.from <= first} onClick=${() => to(addDays(r.from, -7))}><${Icon} n="back" /></button><div class="head-t"><h1>Your week</h1><p>${cur ? 'This week, ' : ''}${fDayMonth(r.from)} to ${fDayMonth(r.to)}</p></div><button class="iconbtn" aria-label="Week after" disabled=${cur} onClick=${() => to(addDays(r.from, 7))}><${Icon} n="next" /></button></header><${WellTabs} at="review" />
    <button class="card linkcard" onClick=${() => go('checkin')}><span class="lk"><${Icon} n="chart" /></span><span class="grow"><h2>Weekly check-in</h2><span class="mut">The week at a glance, and one thing to try next</span></span><${Icon} n="next" /></button>${r.notes.length > 0 && html`<div class="card"><ul class="said">${r.notes.map(n => html`<li>${n}</li>`)}</ul></div>`}
    ${row('dumbbell', 'Training', r.sessions ? html`<b>${r.sessions}</b>${r.planned ? ` of ${r.planned}` : ''}` : none, r.sessions ? `${r.planned ? 'planned sessions' : r.sessions === 1 ? 'session' : 'sessions'}${r.mins ? `, ${hours(r.mins / 60)} in all` : ''}` : 'No sessions this week', r.planned ? r.sessions / r.planned : null)}
    ${row('food', 'Food', r.foodDays ? p.showEnergy ? html`<b>${energy(r.kcal, eUnit(p))}</b> ${eUnit(p)}` : html`<b>${Math.round(r.prot)}</b> g protein` : none, r.foodDays ? `Daily average over ${plural(r.foodDays, 'day')}, ${Math.round(r.prot)} g protein, ${g1(r.veg)} of 5 a day` : 'Log a few days to see your averages', r.foodDays && t ? p.showEnergy ? r.kcal / t.kcal : r.prot / t.prot : null)}
    ${row('moon', 'Sleep', r.sleepDays ? html`<b>${hours(r.sleep)}</b>` : none, r.sleepDays ? `Average over ${plural(r.sleepDays, 'night')}` : 'Aim for 7 to 9 hours', r.sleepDays ? r.sleep / p.sleep : null)}
    ${r.heart && row('heart', r.heart.name, html`<b>${Math.round(r.heart.v)}</b> bpm`, r.heart.was ? Math.abs(r.heart.v - r.heart.was) < 1.5 ? 'Level with the four weeks before' : `${Math.round(Math.abs(r.heart.v - r.heart.was))} ${r.heart.v > r.heart.was ? 'above' : 'below'} the four weeks before` : 'Average for the week')}
    ${row('drop', 'Water', r.waterDays ? html`<b>${g1(r.water / 1000)}</b> litres` : none, r.waterDays ? `Average over ${plural(r.waterDays, 'day')}` : 'Six to eight glasses a day suits most people', r.waterDays ? r.water / p.water : null)}
    ${row('steps', 'Steps', r.stepDays ? html`<b>${Math.round(r.steps).toLocaleString('en-GB')}</b>` : none, r.stepDays ? `Average over ${plural(r.stepDays, 'day')}` : 'Add them from your phone’s health app', r.stepDays ? r.steps / p.steps : null)}
    ${row('scale', 'Weight', r.weight ? html`<b>${weightText(r.weight.now, p.weightUnit)}</b>` : none, r.weight ? r.weight.change == null ? 'Average for the week' : Math.abs(r.weight.change) < .1 ? 'Level with the week before' : `${r.weight.change > 0 ? 'Up' : 'Down'} ${p.weightUnit === 'st' ? g1(Math.abs(r.weight.change) * LB) + ' lb' : g1(Math.abs(r.weight.change)) + ' kg'} on the week before` : 'Weigh in once or twice a week to see the trend')}
    ${won.length > 0 && html`<${Sec} title="Records this week">${won.slice(0, 6).map(a => html`<div class="award"><${Icon} n="trophy" /><span class="grow"><span>${a.x.name}</span><small>${awardText(a)}</small></span></div>`)}</${Sec}>`}</main>`;
}
