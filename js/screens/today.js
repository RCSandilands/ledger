import { Stopped } from './resume.js';
import { html, useState, useStore, Icon, Mark, Sec, Seg, go } from '../ui/kit.js';
import { S, exMap, eaten, activePlan, activeRun, activeEvent, saveProfile, leftOpen } from '../lib/store.js';
import { today, fLong, ago, addDays, daysBetween } from '../lib/dates.js';
import { muscleSets, many } from '../lib/stats.js';
import { weekOf } from '../lib/week.js';
import { mealNow } from '../lib/food.js';
import { BodyPair, Scale } from '../ui/bodymap.js';
import { begin, reopen, workoutTitle } from './common.js';
import { NextUp } from './plan.js';
import { Vitals, Refresh } from './shape.js';
import { ReadyCard } from './body.js';
import { NextRun, LaterRun } from './programmes.js';
import { nounOf } from '../lib/programmes.js';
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
import { LeftOpen } from './timer.js';
import { stale } from '../lib/safe.js';
import { MonthCard } from './year.js';
import { RecoverCard } from './recover.js';
import { CheckCard, FocusLine } from './checkin.js';
import { NowLayout, ListLayout, TilesLayout, Trying, Offer } from './layouts.js';
import { layoutOf } from '../lib/now.js';
import { useAuto } from './copies.js';
import { GoalRows } from './goals.js';
import { homeOf } from '../lib/find.js';
import { FirstSteps, bare } from './starter.js';
import { MoodRow, logWeight } from './well.js';
import { CafToday } from './caffeine.js';
export function levelsFor(days) { const now = today(), m = muscleSets(S.workouts, exMap(), addDays(now, 1 - days), now), max = Math.max(1, ...Object.values(m)); return { sets: m, levels: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / max])) }; }
const Part = ({ children }) => children;
export function Today() {
  useStore(); const now = today(), last = S.workouts[0], [pick, setPick] = useState(null), days = pick ?? (last && daysBetween(last.date, now) < 7 ? 7 : 28), { levels } = days ? levelsFor(days) : { levels: readyLevels() }, plan = activePlan(), run = activeRun(), ev = activeEvent(), items = eaten(now), done = S.workouts.find(w => w.date === now && !(run && w.plan?.id === run.id) && !(ev && w.plan?.id === ev.id)), ran = run && S.workouts.find(w => w.date === now && w.plan?.id === run.id);
  const p = S.profile, auto = useAuto(), old = stale(S, now, auto);
  const nag = old && html`<div class="banner col"><span>${auto?.lost ? 'Your backup folder is gone.' : p.lastBackup ? (p.sinceBackup ? `${many(p.sinceBackup, 'workout')} since your last backup.` : 'There is something new since your last backup.') : 'Your log is only on this phone.'} Save a copy somewhere safe.</span><span class="nagb"><button onClick=${backupNow}>Back up</button><button onClick=${() => saveProfile({ backLater: addDays(now, 3) })}>Later</button></span></div>`;
  // One thing to answer at a time, after the training, so the day itself comes first.
  const ask = [CheckCard, Refresh, () => nag, Offer].reduce((a, f) => a || f(), null) || html`<${FocusLine} />`;
  const due = weekOf(S, now, now, workoutTitle)[0].due.map(x => x.pid);
  const PARTS = {
    body: () => html`<section class="yourb"><div class="yourb-h"><h2>Your body</h2><button class="link" onClick=${() => go('body')}>See it all</button></div><div class="hero"><${BodyPair} levels=${levels} onPick=${m => go('progress/muscles/' + m)} /><div class="hero-f"><${Seg} label="Period" value=${days} onChange=${setPick} options=${[[7, '7 days'], [28, '4 weeks'], [0, 'Rested']]} /><${Scale} lo=${days ? 'Fewer sets' : 'Tired'} hi=${days ? 'Most' : 'Rested'} /></div></div><${Vitals} ready=${!off.includes('ready')} /></section>`,
    train: () => html`${S.active ? '' : done ? html`<button class="card linkcard" onClick=${() => go('workout/' + done.id)}><span class="tickd"><${Icon} n="check" /></span><span class="grow"><h2>Trained today</h2><span class="mut">See how it went</span></span><${Icon} n="next" /></button>` : plan ? html`<${NextUp} p=${plan} />` : ev || S.profile.recov ? '' : html`<div class="pad stack"><button class="btn primary xl" onClick=${() => begin([], '')}>Start workout</button><button class="btn" onClick=${() => go('quick')}><${Icon} n="star" s="20" />What should I train today?</button></div>`}${ev && !S.active && html`<${NextEvent} p=${ev} />`}`,
    ready: () => html`<${ReadyCard} />`,
    aims: () => html`<${GoalRows} />`,
    rings: () => html`<${DayRings} now=${now} />`,
    challenge: () => html`<${ChallengeCard} />`,
    week: () => html`<button class="card linkcard" onClick=${() => go('week')}><span class="lk"><${Icon} n="cal" /></span><span class="grow"><h2>Week planner</h2><span class="mut">Training, meals and notes, day by day</span></span><${Icon} n="next" /></button>`,
    run: () => html`${run && (ran ? html`<button class="card linkcard" onClick=${() => go('workout/' + ran.id)}><span class="tickd"><${Icon} n="check" /></span><span class="grow"><h2>${{ ride: 'Ride', swim: 'Swim' }[nounOf(run)] || 'Run'} done</h2><span class="mut">See how it went</span></span><${Icon} n="next" /></button>` : html`${plan && !S.run && !due.includes(run.id) ? html`<${LaterRun} p=${run} />` : html`<${NextRun} p=${run} />`}`)}`,
    year: () => html`<${MonthCard} />${+now.slice(5, 7) === 12 || +now.slice(5, 7) === 1 ? html`<${YearCard} />` : ''}`,
    habits: () => html`<${Habits} now=${now} />`,
    food: () => html`<${Sec} title="Food" right=${html`<button class="link" onClick=${() => go('food')}>Diary</button>`}><button class="balb" aria-label="Open today’s food diary" onClick=${() => go('food')}><${Balance} items=${items} compact /></button>
      <div class="two-a pad-x"><button class="btn" onClick=${() => openScanner({ date: now, meal: mealNow() })}><${Icon} n="scan" s="20" />Scan</button><button class="btn" onClick=${() => go(`add/${now}/${mealNow()}`)}><${Icon} n="plus" s="20" />Add food</button></div></${Sec}>`,
    caffeine: () => html`<${CafToday} />`,
    well: () => !off.includes('rings') ? html`<div class="pad-x"><${MoodRow} date=${now} /></div>` : html`<${Sec} title="Wellbeing" right=${html`<button class="link" onClick=${() => go('review')}>Your week</button>`}><div class="pad-x"><${DayLog} date=${now} short /></div></${Sec}>`,
  }, { order, off } = homeOf(p), empty = bare(), l0 = order.filter(k => !off.includes(k) && !(empty && ['body', 'rings', 'habits', 'caffeine'].includes(k))), runFirst = !p.home?.order?.length && run && due.includes(run.id) && !(plan && due.includes(plan.id)) && !(ev && due.includes(ev.id)), l = runFirst ? ['run', ...l0.filter(k => k !== 'run')] : l0, at = layoutOf(p), at1 = Math.max(0, ...['train', 'run'].map(k => l.indexOf(k)).filter(i => i >= 0 && i < 2)), Lay = { now: NowLayout, list: ListLayout, tiles: TilesLayout }[at];
  return html`<main class=${'day-' + at}><${Trying} /><header class="top"><${Mark} s="30" /><div class="grow"><h1>${fLong(now)}</h1><p>${last ? `Last trained ${ago(last.date, now)}` : `Welcome, ${p.name}`}</p></div><button class="plate" aria-label="Your profile and settings" onClick=${() => go('settings')}>${(p.name || '?')[0].toUpperCase()}</button></header>
    <button class="gobar" onClick=${() => go('search')}><${Icon} n="search" s="20" />Search, log or ask anything</button>
    ${S.active && (leftOpen() ? html`<${LeftOpen} />` : html`<div class="pad"><button class="btn primary xl" onClick=${() => reopen()}>Continue workout</button></div>`)}<${Stopped} /><${FirstSteps} />
    ${S.saveError && html`<div class="banner bad"><span>Your phone refused the last save, often because it is out of space. Free some up, then save a backup.</span><button onClick=${backupNow}>Back up</button></div>`}
    ${S.days[now]?.todo && html`<section class="card todos"><h2>Also today</h2><${Todos} d=${now} /></section>`}<${RecoverCard} />
    ${Lay ? html`<${Lay} caf=${!off.includes('caffeine')} />${ask}<${ChallengeCard} />${PARTS.year()}` : l.map((k, i) => html`<${Part} key=${k}>${PARTS[k]()}</${Part}>${i === at1 && ask}`)}${!Lay && !l.length && ask}${!Lay && !l.length && html`<p class="note pad">Everything on Today is hidden. You can bring parts back in Settings, under Today screen.</p>`}
    <div class="alsol">${(at === 'now' ? [[null, logWeight, 'scale', 'Log weight'], [null, 'heat', 'steam', 'Sauna and steam']] : [['week', 'week', 'cal', 'Week planner'], ['ready', 'ready', 'heart', 'Recovery']]).concat([[null, 'review', 'chart', 'Your week'], [null, 'clock', 'timer', 'Day clock']]).filter(x => Lay || !l.includes(x[0])).map(([, to, i, t]) => html`<button onClick=${typeof to === 'string' ? () => go(to) : to}><${Icon} n=${i} s="20" />${t}</button>`)}</div><div class="pad"><button class="btn ghost" onClick=${() => go('settings/today')}>Change how Today looks</button><button class="btn ghost" onClick=${() => go('help')}>Help guide</button></div></main>`;
}
