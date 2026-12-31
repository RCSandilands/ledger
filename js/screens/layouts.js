// Simpler ways to lay out Today. Each one shows the same day, and the choice is one tap to change.
import { html, useState, Icon, go, toast } from '../ui/kit.js';
import { feel } from '../ui/feel.js';
import { S, ex, saveProfile, setDay, logFood, setEaten, eaten, dayLog, activePlan, activeRun, activeEvent, emit } from '../lib/store.js';
import { today, addDays, daysBetween, fWeekday, ago, weekStart, fLong } from '../lib/dates.js';
import { totals, energy, eUnit, mealName, mealNow, slim } from '../lib/food.js';
import { recipeFood, mealOf } from '../lib/eat.js';
import { weekOf } from '../lib/week.js';
import * as N from '../lib/now.js';
import * as R from '../lib/ready.js';
import * as C from '../lib/comp.js';
import { weightText } from '../lib/well.js';
import { span, clockOf } from '../lib/sleep.js';
import { leadOf } from '../lib/covers.js';
import { Cover, tint } from '../ui/cover.js';
import { Figure } from '../ui/bodymap.js';
import { Spark } from '../ui/charts.js';
import { Donut, COL, MACRO } from '../ui/viz.js';
import { SHADE } from '../ui/night.js';
import { targetFor } from './daytarget.js';
import { workoutTitle } from './common.js';
import { NextUp } from './plan.js';
import { whenIs, whenLow } from '../lib/slots.js';
import { NextRun } from './programmes.js';
import { NextEvent } from './events.js';
import { useBook } from './eat.js';
import { openScanner } from './scan.js';
import { levelsFor } from './today.js';
import { glance } from './goals.js';
import { MoodRow } from './well.js';
import { cafNow, cafSheet, CafMini, CafToday } from './caffeine.js';
const cap = s => s[0].toUpperCase() + s.slice(1), low = s => s[0].toLowerCase() + s.slice(1), litres = ml => Math.round(ml / 100) / 10, water = (now, n) => { feel.tap(); setDay(now, { water: Math.max(0, (dayLog(now).water || 0) + n) }); };
/** Everything the layouts need to know about today, worked out once. */
function useDay() {
  const now = today(), h = new Date().getHours(), p = S.profile, d = dayLog(now), items = eaten(now), n = totals(items), t = targetFor(now), wk = weekOf(S, now, now, workoutTitle), due = wk[0].due, did = wk[0].done, u = eUnit(p), book = useBook();
  const next = wk.slice(1).find(x => x.due.length), r = R.ready(S.days, R.loads(S.workouts), now, S.workouts.at(-1)?.date), meals = [...new Set(items.map(i => i.meal))], usual = due[0]?.time ? +due[0].time.slice(0, 2) : N.usualHour(S.workouts), plan = S.eat?.days?.[daysBetween(S.eat.start, now)];
  const left = t && (p.showEnergy ? t.kcal - n[0] : t.prot - n[6]), food = !items.length ? 'Nothing logged yet' : !t ? p.showEnergy ? `${energy(n[0], u)} ${u} so far` : `${Math.round(n[6])} g protein so far` : p.showEnergy ? `${energy(Math.abs(left), u)} ${u} ${left < 0 ? 'over' : 'left'}, ${Math.max(0, Math.round(t.prot - n[6]))} g protein to go` : left > 0 ? `${Math.round(left)} g protein to go` : 'Protein is where it should be';
  const planned = m => { const x = plan?.find(q => q.slot === m), rec = x && !x.out && book && mealOf(x, book.map); return rec && { rec, x: x.x, go: () => go(rec.r ? `recipe/${rec.id}/${x.x * 100}/${now}/${m}` : 'eat'), log: () => { logFood(now, { meal: m, f: rec.f || slim(recipeFood(rec.r)), g: rec.f ? x.g : x.x * 100 }); toast(`${rec.name} logged`); } }; };
  return { now, h, p, d, items, n, t, u, due, did, next, r, meals, usual, food, planned };
}
const aboutOf = s => s.slot ? `${whenIs(today(), s.slot, today())}, about ${s.mins} minutes` : `About ${s.mins} minutes`;
const nextLine = D => D.next ? `${D.next.due[0].name}, ${whenLow(D.next.date, D.next.due[0].slot, D.now)}` : 'Nothing else planned this week', sessTo = s => () => go(`plan/${s.pid}/${s.w}/${s.d}`);
const slept = D => D.d.sleep ? span(D.d.sleep * 60) : null, readyWord = D => D.r.is === 'rest' ? '' : R.SAYS[D.r.is][0];
/** The training card that belongs to the first session due. The cards know how to start themselves. */
function TrainCard({ s }) { const q = S.plans.find(x => x.id === s.pid); return !q ? null : q.kind === 'event' ? html`<${NextEvent} p=${q} />` : q.kind === 'run' ? html`<${NextRun} p=${q} />` : html`<${NextUp} p=${q} />`; }

/** The week in seven dots: trained, planned or free. */
const WeekDots = ({ now }) => html`<span class="gdays">${weekOf(S, weekStart(now), now, workoutTitle).map(x => html`<span class=${(x.date === now ? 'on ' : '') + (x.done.length ? 'did' : x.due.length ? 'due' : '')}><i>${x.done.length ? html`<${Icon} n="check" s="16" />` : ''}</i><small>${fWeekday(x.date).slice(0, 1)}</small><span class="vh">${fLong(x.date)}: ${x.done.length ? 'trained' : x.due.length ? x.due[0].name + ' planned' : 'nothing planned'}</span></span>`)}</span>`;

/* ---------- right now ---------- */
function Brief({ D, k }) {
  const w = D.h >= 4 && D.h < 12 && slept(D), did = D.did, mins = did.reduce((a, x) => a + (x.mins || 0), 0), short = D.r.off?.some(p => p.k === 'sleep'), easy = D.r.is === 'mid' || D.r.is === 'easy';
  // Advice about how hard to go is only for someone who has not trained yet.
  const after = did.length ? short ? ', less than usual' : '' : short ? ', less than usual, so an easier day may suit you' : easy ? ', and your body may want an easier day' : D.r.is === 'go' ? ' and nothing looks off this morning' : '';
  const said = [w && html`You slept <b>${w.replace(/ /g, '\u00a0')}</b>${after}. `,
    did.length > 0 && html`${did.length > 1 ? html`<b>${did.length}\u00a0sessions</b>` : html`<b>${did[0].name}</b> is`} done${did.length > 1 && mins ? `, ${mins} minutes in all` : ''}. `,
    // The card underneath says what to train next, so the greeting does not say it as well.
    D.h < 22 && (D.due.length ? k !== 'train' && html`<b>${D.due[0].name}</b> ${did.length ? 'is still to come, ' : ''}${whenLow(D.now, D.due[0].slot, D.now)}, about ${D.due[0].mins} minutes. ` : !did.length && (activePlan() || activeRun() || activeEvent()) ? 'No training today. ' : ''),
    D.h >= 22 && D.next && html`Next up is <b>${D.next.due[0].name}</b>, ${whenLow(D.next.date, D.next.due[0].slot, D.now)}. `].filter(Boolean);
  return html`<p class="brief"><span>${N.greeting(D.h)}, ${D.p.name}.</span> ${said}</p>`;
}
const Bar = ({ v, col, over }) => html`<span class=${'nbar' + (over ? ' over' : '')} aria-hidden="true"><i style=${`width:${Math.max(0, Math.min(100, v * 100))}%;background:${col}`}></i></span>`;
const Row = ({ i, t, s, to, act, bars, pic }) => html`<div class="nrow"><button class="nrow-b" onClick=${to}><${Icon} n=${i} /><span class="grow"><b>${t}</b>${bars ? html`<span class="nbars">${bars.map(b => html`<span><small>${b.s}</small><${Bar} ...${b} /></span>`)}</span>` : html`<small>${s}</small>`}</span>${pic}</button>${act && html`<button class="btn sm" aria-label=${act[1]} onClick=${act[2]}>${act[0]}</button>`}</div>`;
function MealLead({ D }) {
  const m = mealNow(D.h) === 's' ? 'd' : mealNow(D.h), x = D.planned(m), title = mealName(m), l = x ? [] : N.regulars(S.diary, m, addDays(D.now, -60), D.now), kc = i => D.p.showEnergy ? `${energy(totals([i])[0], D.u)} ${D.u}` : `${Math.round(totals([i])[6])} g protein`;
  const put = i => { const was = eaten(D.now); logFood(D.now, { meal: m, f: i.f, g: i.g }); feel.tap(); toast(`${i.f.name} added to ${title.toLowerCase()}`, { action: 'Undo', run: () => setEaten(D.now, was) }); };
  return html`<div class="card nlead"><small>Next</small><h2>${x ? x.rec.name : title}</h2><p class="mut">${x ? `${title}, on your eating plan` : l.length ? `What you often have. One tap adds it.` : 'Type it, scan it or pick something you had before'}</p>
    ${l.length > 0 && html`<div class="nusual">${l.map(i => html`<button key=${i.f.id || i.f.name} aria-label=${`Add ${i.f.name}, ${kc(i)}`} onClick=${() => put(i)}><span class="grow"><b>${i.f.name}</b><small>${kc(i)}</small></span><${Icon} n="plus" s="20" /></button>`)}</div>`}
    <div class="two-a">${x ? html`<button class="btn primary" onClick=${x.log}>Ate this</button><button class="btn" onClick=${x.go}>See the recipe</button>` : html`<button class="btn primary" onClick=${() => go(`add/${D.now}/${m}`)}>${l.length ? 'Add food' : `Add ${title.toLowerCase()}`}</button><button class="btn" onClick=${() => openScanner({ date: D.now, meal: m })}><${Icon} n="scan" s="20" />Scan</button>`}</div></div>`;
}
export function NowLayout({ caf }) {
  const D = useDay(), p = D.p, aims = glance(), k = S.active ? 'none' : N.lead({ h: D.h, due: D.due.length > 0, did: D.did.length > 0, meals: D.meals, usual: D.usual }), dw = D.d.water || 0, st = D.d.steps || 0, free = !activePlan() && !activeRun() && !activeEvent(), w = D.did[0], past = k === 'done' ? D.did.slice(1) : D.did, walks = st > 0 || [1, 2, 3, 4, 5, 6, 7].some(i => S.days[addDays(D.now, -i)]?.steps > 0);
  const kc = D.t && p.showEnergy && D.t.kcal - D.n[0], eat = D.t && [p.showEnergy && { s: `${energy(Math.abs(kc), D.u)} ${D.u} ${kc < 0 ? 'over' : 'left'}`, v: D.n[0] / D.t.kcal, col: COL.gold }, { s: D.n[6] >= D.t.prot ? 'Protein reached' : `${Math.round(D.t.prot - D.n[6])} g protein left`, v: D.n[6] / D.t.prot, col: MACRO.prot }].filter(Boolean), why = D.r.is === 'rest' || D.r.is === 'go' ? '' : R.because(D.r);
  return html`<${Brief} D=${D} k=${k} /><button class="nweek" aria-label="This week. Open the week planner" onClick=${() => go('week')}><${WeekDots} now=${D.now} /></button>
    ${k === 'train' && html`<${TrainCard} s=${D.due[0]} />`}${k === 'meal' && html`<${MealLead} D=${D} />`}
    ${k === 'done' && html`<button class="card nlead asbtn" onClick=${() => go('workout/' + w.id)}><small>Done today</small><h2>${w.name}</h2><p class="mut">${w.mins ? `${w.mins} minutes. ` : ''}See how it went</p></button>`}
    ${k === 'rest' && html`<div class="card nlead"><small>${free ? 'No plan yet' : 'Rest day'}</small><h2>${free ? 'Fancy training today?' : 'Nothing you have to do'}</h2><p class="mut">${free ? 'Say how long you have and Ledger builds a session.' : `${nextLine(D)}. A walk or some stretching is plenty.`}</p><div class="two-a"><button class=${'btn' + (free ? ' primary' : '')} onClick=${() => go('quick')}>${free ? 'Build me one' : 'Train anyway'}</button><button class="btn" onClick=${() => go(free ? 'find' : 'classes/move')}>${free ? 'Find a plan' : 'Stretch'}</button></div></div>`}
    ${k === 'sleep' && html`<div class="card nlead"><small>Winding down</small><h2>Time to let the day go</h2><p class="mut">A few slow breaths help you drop off. Your goal is ${p.sleep} hours.</p><button class="btn primary" onClick=${() => go('calm')}>Breathe for a few minutes</button></div>`}
    ${past.length > 0 && html`<div class="ndone" role="group" aria-label="Done today">${past.map(x => html`<button key=${x.id} onClick=${() => go('workout/' + x.id)}><${Icon} n="check" s="18" /><span>${x.name}${x.mins ? `, ${x.mins} min` : ''}<span class="vh">, done</span></span></button>`)}</div>`}
    <h2 class="nrest">The rest of today</h2><div class="nrows">
      ${(k === 'train' ? D.due.slice(1) : D.due).map(s => html`<${Row} key=${s.pid + s.k} i=${s.icon} t=${s.name} s=${aboutOf(s)} to=${sessTo(s)} />`)}
      <${Row} i="food" t="Food" s=${D.food} bars=${eat} to=${() => go('food')} act=${k !== 'meal' && ['Add', 'Add food', () => go(`add/${D.now}/${mealNow(D.h)}`)]} />
      <${Row} i="drop" t="Water" bars=${[{ s: dw >= p.water ? `${litres(dw)} litres, goal reached` : `${litres(dw)} of ${litres(p.water)} litres`, v: dw / p.water, col: COL.blue }]} to=${() => go('wellbeing')} act=${[`+${p.glass} ml`, `Add ${p.glass} ml of water`, () => water(D.now, p.glass)]} />
      ${walks && html`<${Row} i="steps" t="Steps" bars=${[{ s: st >= p.steps ? `${st.toLocaleString('en-GB')}, goal reached` : st ? `${st.toLocaleString('en-GB')} of ${p.steps.toLocaleString('en-GB')}` : 'Nothing in from your watch or phone yet', v: st / p.steps, col: COL.green }]} to=${() => go('active')} />`}
      ${caf && html`<${Row} i="bolt" t="Caffeine" s=${cafNow().line} pic=${cafNow().v > 0 && html`<${CafMini} w=${56} h=${30} />`} to=${() => go('caffeine')} act=${['Add', 'Add a drink with caffeine', cafSheet]} />`}
      ${slept(D) ? html`<${Row} i="moon" t="Recovery" s=${why ? `${readyWord(D)}. ${why.replace(/\.$/, '')}` : readyWord(D) || `${slept(D)} of sleep`} to=${() => go(D.r.is === 'rest' ? 'sleep' : 'ready')} />` : html`<${Row} i="moon" t="Sleep" s="Nothing for last night yet" to=${() => go('wellbeing')} />`}
      ${aims[0] && html`<${Row} i="flag" t=${aims.length > 1 ? 'Your goals' : aims[0].name} s=${aims.length > 1 ? aims.map(a => `${a.name}: ${a.done ? 'reached' : a.now || 'not started'}`).slice(0, 2).join('. ') : aims[0].done ? 'Reached' : [aims[0].now && `${aims[0].now} so far`, aims[0].say].filter(Boolean).join(', ')} to=${() => go('goals')} />`}
      ${D.next && k !== 'rest' && html`<${Row} i="cal" t="Coming up" s=${nextLine(D)} to=${() => go('week')} />`}</div>
    ${D.h >= 17 && html`<div class="pad-x nmood"><${MoodRow} date=${D.now} /></div>`}`;
}

/* ---------- checklist ---------- */
export function ListLayout({ caf }) {
  const D = useDay(), dw = D.d.water || 0, l = N.dayList({ due: D.due.length > 0, did: D.did.length > 0, usual: D.usual, meals: D.meals, sleep: D.d.sleep, water: dw, goal: D.p.water }), n = l.filter(x => x.done).length, first = l.find(x => !x.done && x.k !== 'water' && x.k !== 'sleep' && x.at + 2 >= D.h);
  const meal = k => { const its = D.items.filter(i => i.meal === k), x = D.planned(k); return its.length ? { t: mealName(k), s: its.map(i => i.f.name).join(', '), to: () => go('food') } : x ? { t: x.rec.name, s: `${mealName(k)}, on your eating plan`, to: x.go, act: ['Ate this', `Log ${x.rec.name}`, x.log] } : { t: mealName(k), s: 'Not logged', to: () => go(`add/${D.now}/${k}`), act: ['Add', `Add ${mealName(k).toLowerCase()}`, () => go(`add/${D.now}/${k}`)] }; };
  const rows = l.flatMap(x => { if (x.k === 'sleep') return [{ ...x, i: 'moon', t: 'Sleep', s: D.d.sleep ? `${slept(D)}${readyWord(D) ? `. ${readyWord(D)}` : ''}` : 'Nothing for last night yet', to: () => go(D.d.sleep ? 'sleep' : 'wellbeing'), act: !D.d.sleep && ['Add', 'Add last night’s sleep', () => go('wellbeing')] }];
    if (x.k === 'water') return [{ ...x, i: 'drop', t: 'Water', s: `${litres(dw)} of ${litres(D.p.water)} litres`, to: () => go('wellbeing'), act: [`+${D.p.glass} ml`, `Add ${D.p.glass} ml of water`, () => water(D.now, D.p.glass)] }];
    if (x.k === 'train') return [...D.did.map(w => ({ ...x, done: true, i: 'dumbbell', t: w.name, s: w.mins ? `${w.mins} minutes` : 'Done', to: () => go('workout/' + w.id) })), ...D.due.map(s => ({ ...x, done: false, i: s.icon, t: s.name, s: aboutOf(s), to: sessTo(s), act: ['Open', `Open ${s.name}`, sessTo(s)] }))];
    return [{ ...x, i: 'food', ...meal(x.k) }]; });
  const did = rows.filter(r => r.done).length;
  return html`<section class="chk" aria-label="Today’s list"><header class="chk-h"><b>${did} of ${rows.length}</b><span class="grow"><span class="mut">${did === rows.length ? 'Everything ticked. Nice day.' : did ? 'done so far' : 'A fresh page'}</span><span class="meter" aria-hidden="true"><i style=${`width:${did / rows.length * 100}%`}></i></span></span></header>
    ${rows.map(r => html`<div class=${'line two chkl' + (r.done ? ' did' : '') + (first && first.k === r.k && !r.done ? ' now' : '')} key=${r.k + r.t}><button class="line-main" onClick=${r.to}><span class="margin"><i class="chkb">${r.done ? html`<${Icon} n="check" s="20" />` : html`<${Icon} n=${r.i} s="20" />`}</i></span><span class="entry"><span class="t">${r.t}${r.done && html`<span class="vh">, done</span>`}</span><span class="s">${r.s}</span></span></button>${!r.done && r.act && html`<button class=${'btn sm' + (first && first.k === r.k ? ' primary' : '')} aria-label=${r.act[1]} onClick=${r.act[2]}>${r.act[0]}</button>`}</div>`)}
    <p class="note pad-x chkn">${D.items.length ? `${D.food}. ` : ''}${D.next ? `Coming up: ${nextLine(D)}.` : ''}</p></section>${caf && html`<${CafToday} />`}`;
}

/* ---------- at a glance ---------- */
const Tile = ({ k, t, to, children, act, wide }) => html`<div class=${`gt g-${k}` + (wide ? ' wide' : '')}><button class="gt-b" onClick=${to}><small>${t}</small>${children}</button>${act}</div>`;
export function TilesLayout({ caf }) {
  const D = useDay(), s = D.due[0], w = D.did[0], dw = D.d.water || 0, q = s && S.plans.find(x => x.id === s.pid), day = q?.days?.[s.d], pic = s && leadOf((day?.items || []).map(i => ex(i.ex))), wk7 = levelsFor(7).levels, some = Object.values(wk7).some(v => v > 0), levels = some ? wk7 : levelsFor(28).levels, st = D.d.night?.st, kgs = C.readings(S, 'kg', addDays(D.now, -90), D.now), p = D.p;
  const kc = [D.n[6] * 4, D.n[3] * 4, D.n[1] * 9], sum = kc.reduce((a, b) => a + b, 0), goal = D.t ? D.t.kcal : 0, rows = [...['prot', 'carb', 'fat'].map((k, i) => ({ k, name: ['Protein', 'Carbs', 'Fat'][i], v: kc[i], text: `${Math.round(kc[i] / [4, 4, 9][i])} grams`, col: MACRO[k] })), { k: 'left', name: 'Left', v: Math.max(sum ? 0 : 1, goal - sum), text: '', col: 'var(--s2)' }];
  const leftK = D.t && D.t.kcal - D.n[0], cf = cafNow();
  return html`<div class="gts">
    ${s && !S.active ? html`<button class="gt wide gtrain" style=${`--c:${tint(s.d)}`} onClick=${sessTo(s)}><span class="grow"><small>${whenIs(D.now, s.slot, D.now)}</small><b>${s.name}</b><span>About ${s.mins} minutes</span></span><${Cover} x=${pic} /></button>` : html`<button class="gt wide gtrain" style=${`--c:${COL.green}`} onClick=${w ? () => go('workout/' + w.id) : () => go(D.next ? 'week' : 'quick')}><span class="grow"><small>${w ? 'Done today' : D.next ? 'Rest day' : 'Training'}</small><b>${w ? w.name : D.next ? D.next.due[0].name : 'Fancy training?'}</b><span>${w ? w.mins ? `${w.mins} minutes` : 'See how it went' : D.next ? `Next, ${whenLow(D.next.date, D.next.due[0].slot, D.now)}` : 'Build a session to suit you'}</span></span><${Icon} n=${w ? 'check' : 'next'} s="26" /></button>`}
    <${Tile} k="food" t="Food" to=${() => go('food')} act=${html`<button class="gplus" aria-label="Add food" onClick=${() => go(`add/${D.now}/${mealNow(D.h)}`)}><${Icon} n="plus" s="20" /></button>`}><${Donut} rows=${rows} size=${116} big=${p.showEnergy ? energy(leftK != null ? Math.abs(leftK) : D.n[0], D.u) : `${Math.round(D.n[6])} g`} small=${p.showEnergy ? leftK != null ? `${D.u} ${leftK < 0 ? 'over' : 'left'}` : D.u : 'protein'} /></${Tile}>
    <${Tile} k="body" t=${some ? 'Last 7 days' : 'Last 4 weeks'} to=${() => go('progress/muscles')}><span class="gfig"><${Figure} view="front" levels=${levels} /><${Figure} view="back" levels=${levels} /></span></${Tile}>
    <${Tile} k="water" t="Water" to=${() => go('wellbeing')} act=${html`<button class="gplus" aria-label=${`Add ${p.glass} ml of water`} onClick=${() => water(D.now, p.glass)}><${Icon} n="plus" s="20" /></button>`}><b>${litres(dw)} L</b><span>of ${litres(p.water)}</span><i class="gfill" style=${`height:${Math.min(100, dw / p.water * 100)}%`} aria-hidden="true"></i></${Tile}>
    <${Tile} k="sleep" t="Sleep" to=${() => go(D.d.sleep ? 'sleep' : 'wellbeing')}>${D.d.sleep ? html`<b>${slept(D)}</b><span>${D.d.night ? `${clockOf(D.d.night.on)} to ${clockOf(D.d.night.off)}` : `Goal ${span(p.sleep * 60)}`}</span>${st && html`<span class="vstage" aria-hidden="true">${[[3, st[3]], [2, st[2]], [1, st[1]], [0, st[0]]].map(([k, v]) => v > 0 && html`<i style=${`flex:${v};background:${SHADE[k]}`}></i>`)}</span>`}` : html`<b class="gnone">Not logged</b><span>Tap to add last night</span>`}</${Tile}>
    ${D.r.is !== 'rest' && html`<${Tile} k="ready" t="Recovery" to=${() => go('ready')}><b class=${'vrec is-' + D.r.is}>${readyWord(D)}</b><span>${D.r.is === 'go' ? 'In your usual range' : R.because(D.r).replace(/\.$/, '')}</span></${Tile}>`}
    ${kgs.length > 0 && html`<${Tile} k="kg" t="Weight" wide=${D.r.is === 'rest' && !caf} to=${() => go('body/kg')}><b>${weightText(kgs.at(-1).v, p.weightUnit)}</b><span>${kgs.at(-1).date === D.now ? 'Today' : cap(ago(kgs.at(-1).date, D.now))}</span>${kgs.length > 2 && html`<${Spark} v=${kgs.slice(-20).map(x => x.v)} w=${120} h=${30} />`}</${Tile}>`}
    ${caf && html`<${Tile} k="caf" t="Caffeine" wide=${(D.r.is !== 'rest') === kgs.length > 0} to=${() => go('caffeine')} act=${html`<button class="gplus" aria-label="Add a drink with caffeine" onClick=${cafSheet}><${Icon} n="plus" s="20" /></button>`}><b>${cf.v} mg</b><span>${cf.l.length || cf.v ? `${cf.when}, ${cf.b} at bedtime` : 'Nothing so far today'}</span><${CafMini} w=${120} h=${30} /></${Tile}>`}
    <button class="gt wide gweek" onClick=${() => go('week')}><small>This week</small><${WeekDots} now=${D.now} /></button></div>`;
}

/* ---------- choosing ---------- */
let trying = false;
export const tryLayouts = () => { trying = true; emit(); go('today'); };
/** Sits over Today while someone compares. Each tap changes the page underneath. */
export function Trying() {
  const [, set] = useState(0), at = N.layoutOf(S.profile); if (!trying) return null; const L = N.LAYOUTS.find(l => l[0] === at);
  return html`<div class="trying"><p><b>Which Today do you like?</b> ${L[2]}.</p><div class="chips flush" role="group" aria-label="Today layout">${N.LAYOUTS.map(([k, t]) => html`<button aria-pressed=${k === at} onClick=${() => { saveProfile({ layout: k }); scrollTo(0, 0); }}>${t}</button>`)}</div><button class="btn primary" onClick=${() => { trying = false; saveProfile({ layout: at, layoutAsk: 1 }); set(1); toast('Kept. You can change it in Settings, under Today screen.'); }}>Keep ${L[1].toLowerCase()}</button></div>`;
}
export const Offer = () => trying || S.profile.layout || S.profile.layoutAsk || S.workouts.length + Object.keys(S.diary).length < 3 ? null : html`<div class="banner col offer"><span><b>Today can be simpler.</b> Compare four layouts with your own log and keep the one you like.</span><div class="two-b"><button onClick=${tryLayouts}>Compare them</button><button onClick=${() => saveProfile({ layoutAsk: 1 })}>Leave it as it is</button></div></div>`;
/** Small drawings of each layout, for Settings. */
const DRAW = { all: ['a', 'b', 'c', 'c'], now: ['t', 'b', 'l', 'l', 'l'], list: ['k', 'k', 'k', 'k', 'k'], tiles: ['w', 'q', 'q', 'q', 'q'] };
export const LayoutPick = () => { const at = N.layoutOf(S.profile); return html`<div class="pad-x"><div class="lays" role="group" aria-label="Today layout">${N.LAYOUTS.map(([k, t, s]) => html`<button aria-pressed=${k === at} onClick=${() => saveProfile({ layout: k, layoutAsk: 1 })}><span class=${'lay lay-' + k} aria-hidden="true">${DRAW[k].map(x => html`<i class=${'x' + x}></i>`)}</span><span class="grow"><b>${t}</b><small>${s}</small></span></button>`)}</div><button class="btn mt10" onClick=${tryLayouts}>Compare them on Today</button></div>`; };
