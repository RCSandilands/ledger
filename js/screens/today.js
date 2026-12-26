import { html, useState, useStore, Icon, Mark, Sec, Seg, go } from '../ui/kit.js';
import { S, exMap, eaten, activePlan, activeRun, activeEvent } from '../lib/store.js';
import { today, fLong, ago, addDays, daysBetween } from '../lib/dates.js';
import { muscleSets, many } from '../lib/stats.js';
import { mealNow } from '../lib/food.js';
import { BodyPair, Scale } from '../ui/bodymap.js';
import { begin } from './common.js';
import { NextUp } from './plan.js';
import { ReadyCard } from './body.js';
import { NextRun } from './programmes.js';
import { NextEvent } from './events.js';
import { DayRings } from './rings.js';
import { Balance } from './food.js';
import { openScanner } from './scan.js';
import { readyLevels } from './quick.js';
import { DayLog } from './well.js';
import { YearCard } from './overview.js';
import { ChallengeCard } from './challenges.js';
import { Todos } from './week.js';
import { Habits } from './habits.js';
import { backupNow } from './settings.js';
export function levelsFor(days) { const now = today(), m = muscleSets(S.workouts, exMap(), addDays(now, 1 - days), now), max = Math.max(1, ...Object.values(m)); return { sets: m, levels: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / max])) }; }
export function Today() {
  useStore(); const now = today(), last = S.workouts[0], [pick, setPick] = useState(null), days = pick ?? (last && daysBetween(last.date, now) < 7 ? 7 : 28), { levels } = days ? levelsFor(days) : { levels: readyLevels() }, plan = activePlan(), run = activeRun(), ev = activeEvent(), items = eaten(now), done = S.workouts.find(w => w.date === now && !(run && w.plan?.id === run.id) && !(ev && w.plan?.id === ev.id)), ran = run && S.workouts.find(w => w.date === now && w.plan?.id === run.id);
  const p = S.profile, stale = (S.workouts.length > 0 && (!p.lastBackup || p.sinceBackup >= 8 || (p.sinceBackup > 0 && daysBetween(p.lastBackup, now) >= 21))) || (!S.workouts.length && Object.keys(S.diary).length > 7 && (!p.lastBackup || daysBetween(p.lastBackup, now) >= 21));
  return html`<main><header class="top"><${Mark} s="30" /><div class="grow"><h1>${fLong(now)}</h1><p>${last ? `Last trained ${ago(last.date, now)}` : `Welcome, ${p.name}`}</p></div><button class="plate" aria-label="Your profile and settings" onClick=${() => go('settings')}>${(p.name || '?')[0].toUpperCase()}</button></header>
    ${S.saveError && html`<div class="banner bad"><span>Your phone refused the last save, often because it is out of space. Free some up, then save a backup.</span><button onClick=${backupNow}>Back up</button></div>`}
    <section class="hero"><${BodyPair} levels=${levels} onPick=${m => go('progress/muscles/' + m)} /><div class="hero-f"><${Seg} label="Period" value=${days} onChange=${setPick} options=${[[7, '7 days'], [28, '4 weeks'], [0, 'Rested']]} /><${Scale} lo=${days ? 'Fewer sets' : 'Tired'} hi=${days ? 'Most' : 'Rested'} /></div></section>
    ${S.active ? html`<div class="pad"><button class="btn primary xl" onClick=${() => go('workout')}>Continue workout</button></div>` : done ? html`<button class="card linkcard" onClick=${() => go('workout/' + done.id)}><span class="tickd"><${Icon} n="check" /></span><span class="grow"><h2>Trained today</h2><span class="mut">See how it went</span></span><${Icon} n="next" /></button>` : plan ? html`<${NextUp} p=${plan} />` : ev ? '' : html`<div class="pad stack"><button class="btn primary xl" onClick=${() => begin([], '')}>Start workout</button><button class="btn" onClick=${() => go('quick')}><${Icon} n="star" s="20" />What should I train today?</button></div>`}
    ${ev && !S.active && html`<${NextEvent} p=${ev} />`}<${ReadyCard} /><${DayRings} now=${now} /><${ChallengeCard} />
    ${S.days[now]?.todo && html`<section class="card todos"><h2>Also today</h2><${Todos} d=${now} /></section>`}<button class="card linkcard" onClick=${() => go('week')}><span class="lk"><${Icon} n="cal" /></span><span class="grow"><h2>Week planner</h2><span class="mut">Training, meals and notes, day by day</span></span><${Icon} n="next" /></button>
    ${run && (ran ? html`<button class="card linkcard" onClick=${() => go('workout/' + ran.id)}><span class="tickd"><${Icon} n="check" /></span><span class="grow"><h2>Run done</h2><span class="mut">See how it went</span></span><${Icon} n="next" /></button>` : html`<${NextRun} p=${run} />`)}
    ${stale && html`<div class="banner"><span>${p.lastBackup ? (p.sinceBackup ? `${many(p.sinceBackup, 'workout')} since your last backup.` : 'It is a while since your last backup.') : 'Your log is only on this phone.'} Save a copy somewhere safe.</span><button onClick=${backupNow}>Back up</button></div>`}
    ${+now.slice(5, 7) === 12 || +now.slice(5, 7) === 1 ? html`<${YearCard} />` : ''}
    <${Habits} now=${now} />
    <${Sec} title="Food" right=${html`<button class="link" onClick=${() => go('food')}>Diary</button>`}><button class="balb" aria-label="Open today’s food diary" onClick=${() => go('food')}><${Balance} items=${items} compact /></button>
      <div class="two-a pad-x"><button class="btn" onClick=${() => openScanner({ date: now, meal: mealNow() })}><${Icon} n="scan" s="20" />Scan</button><button class="btn" onClick=${() => go(`add/${now}/${mealNow()}`)}><${Icon} n="plus" s="20" />Add food</button></div></${Sec}>
    <${Sec} title="Wellbeing" right=${html`<button class="link" onClick=${() => go('review')}>Your week</button>`}><div class="pad-x"><${DayLog} date=${now} short /></div></${Sec}></main>`;
}
