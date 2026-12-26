// The moment after a workout: what you did, what you beat, what it moved on, and what is next.
import { html, Icon, go } from '../ui/kit.js';
import { S, ex, exMap } from '../lib/store.js';
import { setCount, workoutVolume, tonnes, setText, muscleSets, many, kg1 } from '../lib/stats.js';
import { today, weekStart, addDays, fWeekday, daysBetween } from '../lib/dates.js';
import { heavy } from '../lib/insights.js';
import { leadOf } from '../lib/covers.js';
import { classOn, minutesOf } from '../lib/classes.js';
import * as P from '../lib/plan.js';
import { Cover, tint } from '../ui/cover.js';
import { Count } from '../ui/charts.js';
import { BodyPair } from '../ui/bodymap.js';
import { workoutTitle, workoutAwards, awardText, minutes } from './common.js';
import { shareWorkout } from './share.js';
import { beginClass } from './classes.js';
import { muscleWords } from './common.js';
import { plural } from './plan.js';
/** What this session moved on: the week, and the plan if it came from one. */
export function movedOn(w, S, now) {
  const from = weekStart(w.date), dates = [...new Set(S.workouts.map(x => x.date))], n = dates.filter(d => d >= from && d <= addDays(from, 6)).length, p = w.plan && S.plans.find(q => q.id === w.plan.id), g = p?.days?.length && p.weeks && p.kind !== 'run' ? P.progress(p, S.workouts) : null;
  const next = g?.next && p.on ? { ...g.next, name: P.nameAt(p, g.next.w, g.next.d), date: P.dueDate(p, S.workouts, now) } : null, last = dates.filter(d => d < w.date).sort().at(-1), gap = last ? daysBetween(last, w.date) : 0;
  return { n, days: Array.from({ length: 7 }, (_, i) => dates.includes(addDays(from, i))), p: g && p, g, next, gap, total: S.workouts.length };
}
/** One line about the session. Only ever says something true and kind. */
export function sayWell(w, won, m, vol) {
  if (m.total === 1) return 'Your first workout is on the record.'; if (m.total % 50 === 0) return `That is workout number ${m.total}.`;
  if (m.g && m.g.passed === m.g.total) return `You have finished ${m.p.name}.`; if (won.length) return won.length === 1 ? 'You beat one of your records.' : `You beat ${won.length} of your records.`;
  if (m.gap >= 14) return `Your first in ${Math.round(m.gap / 7)} weeks. Good to be back.`; return heavy(vol) || (m.n > 1 ? `${m.n} days trained this week.` : 'The first of the week is done.');
}
export function Finish({ w }) {
  const now = today(), m = movedOn(w, S, now), won = workoutAwards(w), vol = workoutVolume(w, exMap()), mins = minutes(w), xs = w.entries.map(e => ex(e.ex)), ms = muscleSets([w], exMap(), w.date, w.date), max = Math.max(1, ...Object.values(ms)), top = Object.entries(ms).sort((a, b) => b[1] - a[1]), all = w.entries.flatMap(e => e.sets), km = all.reduce((a, s) => a + (s.d || 0), 0);
  const facts = [vol > 0 && [html`<${Count} v=${vol >= 1e4 ? vol / 1000 : vol} fmt=${vol >= 1e4 ? kg1 : undefined} />`, vol >= 1e4 ? 'tonnes lifted' : 'kg lifted'], km > 0 && [html`<${Count} v=${km} fmt=${v => String(+v.toFixed(2))} />`, 'km'], mins > 0 && [html`<${Count} v=${mins} />`, mins === 1 ? 'minute' : 'minutes'], [html`<${Count} v=${setCount(w)} />`, setCount(w) === 1 ? 'set' : 'sets']].filter(Boolean).slice(0, 3);
  const fin = m.p && classOn(m.p.days[w.plan.d], w.plan.w, 'then'), v = m.g ? m.g.passed / m.g.total : 0;
  return html`<div class="fin-top" style=${`--c:${tint(w.plan?.d || 0)}`}><${Cover} x=${leadOf(xs)} /><div><small>Done${w.with ? `, with ${w.with}` : ''}</small><h1>${workoutTitle(w)}</h1><p>${sayWell(w, won, m, vol)}</p></div></div>
    <dl class="fin-f">${facts.map(([n, t]) => html`<div><dd>${n}</dd><dt>${t}</dt></div>`)}</dl>
    ${won.length > 0 && html`<section class="fin-w" aria-label="Records">${won.slice(0, 4).map(a => html`<div><${Icon} n="trophy" s="24" /><span class="grow"><b>${a.x.name}</b><small>${awardText(a)}</small></span><strong class="num">${setText(a.set)}</strong></div>`)}${won.length > 4 && html`<p>And ${won.length - 4} more</p>`}</section>`}
    ${top.length > 0 && html`<section class="card fin-m"><div><h2>What it worked</h2><p class="mut">${muscleWords(top.filter(x => x[1] >= max * .4).slice(0, 4).map(x => x[0]))}</p></div><${BodyPair} levels=${Object.fromEntries(top.map(([k, x]) => [k, x / max]))} /></section>`}
    <section class="card fin-p"><h2>${m.n === 1 ? 'One day trained this week' : `${m.n} days trained this week`}</h2><div class="fin-d" aria-hidden="true">${m.days.map((on, i) => html`<span class=${on ? 'on' : ''}><i>${on && html`<${Icon} n="check" s="16" />`}</i>${'MTWTFSS'[i]}</span>`)}</div>
      ${m.p && html`<div class="fin-b"><span><b>${m.p.name}</b><span class="num">${m.g.passed} of ${m.g.total}</span></span><i><u style=${`width:${v * 100}%`}></u></i></div>`}
      ${m.next && html`<button class="fin-n" onClick=${() => go(`plan/${m.p.id}/${m.next.w}/${m.next.d}`)}><${Cover} x=${leadOf(m.p.days[m.next.d].items.map(i => ex(i.ex)))} /><span class="grow"><small>Next, ${daysBetween(now, m.next.date) === 1 ? 'tomorrow' : fWeekday(m.next.date)}</small><b>${m.next.name}</b></span><${Icon} n="next" s="20" /></button>`}</section>
    <div class="pad fin-a"><button class="btn primary xl" onClick=${() => go('today')}>Done</button><button class="btn" onClick=${() => shareWorkout(w)}><${Icon} n="share" s="20" />Share a picture of it</button>${fin && html`<button class="btn" onClick=${() => beginClass({ id: fin.id })}><${Icon} n="play" s="20" />${fin.name}, ${plural(minutesOf(fin), 'minute')}</button>`}</div>`;
}
