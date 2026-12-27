// The weekly check-in: one screen on the week that went, and one change to take into the next.
import { html, useState, useStore, Icon, Head, Sec, go, toast, openSheet, closeSheet } from '../ui/kit.js';
import { feel } from '../ui/feel.js';
import { S, exMap, index, saveProfile, savePlan, saveBodyweight, activePlan, activeRun, activeEvent } from '../lib/store.js';
import { today, addDays, fDayMonth, fWeekday, fLong, weekStart } from '../lib/dates.js';
import { totals, energy, eUnit } from '../lib/food.js';
import { review, MOODS, weightText, hours, LB } from '../lib/well.js';
import * as K from '../lib/checkin.js';
import * as W from '../lib/weekly.js';
import { weekOf } from '../lib/week.js';
import { HUE } from './rings.js';
import { COL, useGrow } from '../ui/viz.js';
import { LineChart, Spark } from '../ui/charts.js';
import { span } from '../lib/sleep.js';
import { workoutTitle } from './common.js';
import { GoalWeek } from './goals.js';
import { WeightInput } from './targets.js';
const letter = d => fWeekday(d)[0], g1 = v => Math.round(v * 10) / 10;
/** How many sessions were meant for a week, across the plans in use. */
const plannedFor = from => { const l = [activePlan(), activeRun(), activeEvent()].filter(p => p && p.start <= from); return l.length ? l.reduce((a, p) => a + (p.on7?.length || p.days?.length || 0), 0) || null : null; };
/** Seven days as bars, with the goal drawn across. */
function Seven({ rows, goal, col, label }) {
  const g = useGrow(650), max = Math.max(goal || 0, ...rows.map(r => r.v)) * 1.08 || 1;
  return html`<span class="seven" role="img" aria-label=${label}>${goal > 0 && html`<i class="sevl" style=${`bottom:calc(18px + ${goal / max} * 54px)`}></i>`}${rows.map(r => html`<span class=${r.today ? 'on' : ''}><i style=${`height:${r.v ? Math.max(4, r.v / max * 54 * g) : 3}px;background:${r.v ? col : 'var(--line)'};${r.v && goal && r.v < goal * .9 ? 'opacity:.55' : ''}`}></i><small>${letter(r.d)}</small></span>`)}</span>`;
}
const Panel = ({ k, i, t, big, sub, to, children }) => html`<button class=${'wpan wp-' + k} onClick=${() => go(to)}><span class="wpan-h"><${Icon} n=${i} s="18" />${t}</span><b>${big}</b><small>${sub}</small>${children}</button>`;
const against = (v, u, fmt, near) => u == null || v == null ? '' : Math.abs(v - u) < near ? 'About your usual' : `${fmt(Math.abs(v - u))} ${v > u ? 'more' : 'less'} than usual`;
function WeighIn({ date }) { const last = S.bodyweight.at(-1)?.v, [v, set] = useState(last || NaN), ok = v > 25 && v < 400; return html`<div class="pad"><h2>Weigh in</h2><${WeightInput} kg=${v} onChange=${set} /><button class="btn primary mt10" disabled=${!ok} onClick=${() => closeSheet(() => { saveBodyweight([...S.bodyweight.filter(b => b.date !== date), { date, v: Math.round(v * 100) / 100 }]); toast('Saved'); })}>Save</button></div>`; }
/** Days ticked off for a chosen change. */
export const Dots = ({ f }) => html`<span class="fdots" role="img" aria-label=${`${f.n} of ${f.want} ${f.unit}s`}>${f.days.map(d => html`<span class=${d.on ? 'yes' : d.on === null ? 'next' : ''}><i>${d.on && html`<${Icon} n="check" s="14" />`}</i><small>${letter(d.date)}</small></span>`)}</span>`;

export function CheckIn() {
  useStore(); const now = today(), from = K.weekFor(now), p = S.profile, u = eUnit(p), r = review(S, from, plannedFor(from)), usual = K.usualOf(S, from), old = p.checkin || {}, was = K.focusOf(S, p.focus, now), [prev] = useState(() => was && (was.over || was.to === now) ? was : null), saved = old.seen === from, cur = was && was.to > now ? was : null;
  const [mood, setMood] = useState(old.log?.find(x => x.w === from)?.feel || null), [at, setAt] = useState(0), [opts] = useState(() => { const pl = activePlan(), c = pl && !pl.classes ? W.review(pl, { S, exMap: exMap(), index: index() }, now) : null; return K.suggest(S, r, c?.ok ? c.ideas.slice(0, 2) : [], now); }), o = opts[at % Math.max(1, opts.length)], [said, setSaid] = useState(null);
  const keep = x => { const log = [...(old.log || []).filter(q => q.w !== from), { w: from, ...(old.log || []).find(q => q.w === from), ...x }].sort((a, b) => a.w < b.w ? -1 : 1).slice(-60); return { checkin: { ...S.profile.checkin, log } }; };
  const seal = () => { const pl = activePlan(); if (pl && W.due(pl, now)) savePlan({ ...pl, coach: { ...pl.coach, seen: now } }); }, moodIs = v => { feel.tap(); setMood(v); saveProfile(keep({ feel: v })); };
  const yes = () => { feel.done?.(); if (o.k === 'plan') { const pl = activePlan(), before = pl; savePlan(W.accept(pl, o.idea, exMap(), now)); setSaid(o); return toast('Your plan is changed', { action: 'Undo', run: () => { savePlan(before); setSaid(null); } }); } if (o.go) return go(o.go); saveProfile({ focus: K.start(o, now) }); setSaid(o); };
  const finish = () => { const f = prev; saveProfile({ ...keep({ ...(mood && { feel: mood }), ...(f && { k: f.k, n: f.n, want: f.want }) }) }); saveProfile({ checkin: { ...S.profile.checkin, seen: from } }); seal(); go('today'); toast('Checked in. Have a good week.'); };
  const days = r.days, train = days.map(d => ({ d, v: S.workouts.filter(w => w.date === d).reduce((a, w) => a + Math.max(20, Math.min(180, w.end && w.start ? (w.end - w.start) / 6e4 : 45)), 0) })), eat = days.map(d => ({ d, v: totals(S.diary[d]?.items || [])[p.showEnergy ? 0 : 6] })), sleep = days.map(d => ({ d, v: S.days[d]?.sleep || 0 })), kgs = S.bodyweight.filter(b => b.date > addDays(r.to, -42) && b.date <= r.to), t = p.target, ch = r.weight?.change;
  const ahead = weekOf(S, addDays(from, 7), now, workoutTitle), log = (old.log || []).filter(x => x.feel).slice(-8);
  return html`<main class="chkin"><${Head} back="today" title="Weekly check-in" sub=${`${fLong(from).replace(/^\w+ /, '')} to ${fLong(r.to).replace(/^\w+ /, '')}`} />
    <p class="brief">${K.headline(r, usual)}</p>
    ${prev && html`<section class="card fcard"><h2>${prev.done ? 'You did what you set out to' : prev.n ? 'Your change got started' : 'Your change did not happen'}</h2><p class="mut">${prev.title}. ${prev.n} of the ${prev.want} ${prev.unit}${prev.want === 1 ? '' : 's'} you were after${prev.done ? '.' : prev.n ? '. That still counts.' : '. Pick something smaller, or try it again.'}</p><${Dots} f=${prev} /></section>`}
    <div class="wpans">
      <${Panel} k="train" i="dumbbell" t="Training" to="history" big=${r.sessions ? r.planned ? `${r.sessions} of ${r.planned}` : r.sessions : 'None'} sub=${r.sessions ? r.mins ? `${span(r.mins)} in all` : 'sessions' : 'Rest weeks happen'}><${Seven} rows=${train} col=${HUE.Training} label=${`Training by day. ${train.filter(x => x.v).map(x => fLong(x.d)).join(', ') || 'None'}`} /></${Panel}>
      <${Panel} k="food" i="food" t="Food" to="trends" big=${r.foodDays ? p.showEnergy ? `${energy(r.kcal, u)} ${u}` : `${Math.round(r.prot)} g protein` : 'Not logged'} sub=${r.foodDays ? p.showEnergy ? `a day, ${Math.round(r.prot)} g protein` : 'a day' : 'No days this week'}><${Seven} rows=${eat} goal=${t ? p.showEnergy ? t.kcal : t.prot : 0} col=${HUE.Food} label=${`Food by day, ${r.foodDays} days logged`} /></${Panel}>
      <${Panel} k="sleep" i="moon" t="Sleep" to="sleep" big=${r.sleepDays ? hours(g1(r.sleep)) : 'Not logged'} sub=${r.sleepDays ? against(r.sleep, usual.sleep, v => `${Math.round(v * 60)} min`, .2) || 'a night' : 'No nights this week'}><${Seven} rows=${sleep} goal=${p.sleep} col=${HUE.Sleep} label=${`Sleep by night. ${sleep.filter(x => x.v).map(x => `${fWeekday(x.d)} ${hours(x.v)}`).join(', ') || 'None logged'}`} /></${Panel}>
      ${r.weight ? html`<${Panel} k="kg" i="scale" t="Weight" to="body/kg" big=${weightText(r.weight.now, p.weightUnit)} sub=${ch == null ? 'Average for the week' : Math.abs(ch) < .1 ? 'Level with last week' : `${ch > 0 ? 'Up' : 'Down'} ${p.weightUnit === 'st' ? g1(Math.abs(ch) * LB) + ' lb' : g1(Math.abs(ch)) + ' kg'} on last week`}>${kgs.length > 2 ? html`<${Spark} v=${kgs.map(x => x.v)} w=${140} h=${62} />` : ''}</${Panel}>`
      : html`<div class="wpan wp-kg"><span class="wpan-h"><${Icon} n="scale" s="18" />Weight</span><b>No weigh-in</b><small>Only if you want to</small><button class="btn sm" onClick=${() => openSheet(() => html`<${WeighIn} date=${now} />`, { label: 'Weigh in' })}>Add it</button></div>`}</div>
    <${GoalWeek} from=${from} to=${r.to} />
    <${Sec} title="How did the week feel?"><div class="pad-x"><div class="moods" role="group" aria-label="How the week felt">${MOODS.map(([v, x]) => html`<button aria-pressed=${mood === v} onClick=${() => moodIs(v)}>${x}</button>`)}</div>${log.length > 2 && html`<p class="wfeel" role="img" aria-label=${`Your last ${log.length} weeks: ${log.map(x => MOODS[x.feel - 1][1]).join(', ')}`}>${log.map(x => html`<i style=${`height:${x.feel * 8}px`} class=${x.w === from ? 'on' : ''}></i>`)}<small>Your last ${log.length} weeks</small></p>`}</div></${Sec}>
    <${Sec} title="One change for the week ahead">${cur && !said ? html`<div class="card fcard"><h3>${cur.title}</h3><p class="mut">${cur.of(S, cur.aim)}, on ${cur.want} ${cur.unit}${cur.want === 1 ? '' : 's'}. You chose this one.</p><${Dots} f=${cur} /><button class="btn" onClick=${() => { const f = p.focus; saveProfile({ focus: null }); toast('Taken off', { action: 'Undo', run: () => saveProfile({ focus: f }) }); }}>Choose something else</button></div>`
      : said ? html`<div class="card fcard chosen"><h3><${Icon} n="check" s="20" />${said.title}</h3><p class="mut">${said.k === 'plan' ? 'Your plan is changed. You can take it back from Your week in training.' : `${K.FOCUS[said.k].of(S, said.aim)}. Aim for ${S.profile.focus?.want ?? said.want} ${K.FOCUS[said.k].unit}${(S.profile.focus?.want ?? said.want) === 1 ? '' : 's'}. Today keeps count for you.`}</p></div>`
      : o ? html`<div class="card fcard"><h3><${Icon} n=${o.icon} s="20" />${o.title}</h3><p class="mut">${o.why}</p><div class="stack"><button class="btn primary" onClick=${yes}>${o.go ? 'Look at my target' : o.k === 'plan' ? 'Change my plan' : 'I will try this'}</button>${opts.length > 1 && html`<button class="btn" onClick=${() => setAt(at + 1)}>Suggest something else</button>`}</div></div>`
      : html`<p class="note pad-x">Nothing stands out. Carry on with what you are doing.</p>`}</${Sec}>
    ${ahead.some(d => d.due.length || d.done.length) && html`<${Sec} title=${from === weekStart(now) ? 'Next week' : 'This week'} right=${html`<button class="link" onClick=${() => go('week/' + ahead[0].date)}>Planner</button>`}><div class="wahead pad-x">${ahead.map(d => html`<div class=${d.done.length ? 'did' : d.due.length ? 'due' : ''}><small>${fWeekday(d.date)}</small><span>${d.done[0]?.name || d.due.map(x => x.name).join(', ') || (d.date < now ? 'Nothing logged' : 'Rest')}</span></div>`)}</div></${Sec}>`}
    <div class="pad"><button class="btn primary xl" onClick=${finish}>${saved ? 'Save and close' : 'Done for this week'}</button><p class="note mt">Worked out on this phone, from what you logged. General guidance, not medical advice.</p></div></main>`;
}
/** On Today from Sunday to Tuesday, until it is done. */
export const CheckCard = () => { const now = today(); if (!K.due(S, now) || S.active) return null; const from = K.weekFor(now); return html`<button class="card linkcard lead" onClick=${() => go('checkin')}><span class="lk"><${Icon} n="chart" /></span><span class="grow"><h2>Weekly check-in</h2><span class="mut">${from === weekStart(now) ? 'How this week went' : `Last week, from ${fDayMonth(from)}`}, and one thing to try next</span></span><${Icon} n="next" /></button>`; };
/** The change in hand, on Today all week. */
export function FocusLine() { const now = today(), f = K.focusOf(S, S.profile.focus, now); if (!f || !f.live) return null; return html`<button class="fline" onClick=${() => go(K.FOCUS[f.k].to)}><span class="grow"><small>This week</small><b>${f.title}</b></span><${Dots} f=${f} /></button>`; }
