import { FoodTabs } from '../ui/areas.js';
import { Burn } from './targets.js';
import { html, useState, useStore, Head, Sec, Seg, Chips, Empty, go } from '../ui/kit.js';
import { S, exMap } from '../lib/store.js';
import { today, addDays, fDayMonth, fWeekday, daysBetween } from '../lib/dates.js';
import { N, MEALS, eUnit, KJ, g1 } from '../lib/food.js';
import { foodDays, sources, pattern, CAUSES, EFFECTS } from '../lib/insights.js';
import { MOODS, hours } from '../lib/well.js';
import { COL, MACRO, AREA } from '../ui/viz.js';
import { tonnes } from '../lib/stats.js';
import { Bars, Meter } from '../ui/charts.js';
import { plural } from './plan.js';
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, list = a => a.join(' and ');
export function Trends() {
  useStore(); const p = S.profile, t = p.target, u = eUnit(p), K = u === 'kJ' ? KJ : 1, now = today(), [n, setN] = useState(14), [k, setK] = useState(p.showEnergy ? 'kcal' : 'prot');
  // name, unit, goal, whether the goal is a least, a most, or somewhere to land
  const M = [...(p.showEnergy ? [['kcal', 'Energy', ' ' + u, t && t.kcal * K, 'near']] : []), ['prot', 'Protein', ' g', t?.prot, 'min'], ['fib', 'Fibre', ' g', 30, 'min'], ['veg', '5 a day', '', 5, 'min'], ['salt', 'Salt', ' g', 6, 'max'], ['sat', 'Saturates', ' g', p.body?.sex === 'female' ? 20 : 30, 'max'], ['carb', 'Carbs', ' g', t?.carb, 'near'], ['fat', 'Fat', ' g', t?.fat, 'near']];
  const m = M.find(x => x[0] === k), i = N.indexOf(k), days = foodDays(S.diary, now, n), val = d => d.n ? k === 'veg' ? d.veg : d.n[i] * (k === 'kcal' ? K : 1) : 0, seen = days.filter(d => d.n), avg = mean(seen.map(val)), goal = m[3], hit = goal ? seen.filter(d => m[4] === 'min' ? val(d) >= goal * .95 : m[4] === 'max' ? val(d) <= goal : Math.abs(val(d) / goal - 1) <= .1).length : 0, f = v => m[0] === 'kcal' ? Math.round(v).toLocaleString('en-GB') : g1(v);
  const src = k === 'veg' ? null : sources(seen, i), sc = k === 'kcal' ? K : 1, meals = k === 'veg' ? [] : MEALS.map(([id, name]) => [name, seen.reduce((a, d) => a + d.items.filter(x => x.meal === id).reduce((b, x) => b + (x.f.per[i] || 0) * x.g / 100, 0), 0)]), en = seen.reduce((a, d) => [a[0] + d.n[6] * 4, a[1] + d.n[3] * 4, a[2] + d.n[1] * 9], [0, 0, 0]), et = en[0] + en[1] + en[2] || 1;
  return html`<main><${Head} title="Food trends" /><${FoodTabs} at="trends" /><div class="pad-x"><${Seg} label="Period" value=${n} onChange=${setN} options=${[[7, '7 days'], [14, '2 weeks'], [30, '30 days'], [90, '90 days']]} /></div>
    ${!seen.length ? html`<${Empty} title="Nothing logged in this period" body="Log what you eat for a few days and the patterns show up here." action="Open the food diary" run=${() => go('food')} />` : html`
    <${Chips} label="Nutrient" value=${k} onChange=${setK} options=${M.map(x => [x[0], x[1]])} />
    <div class="pad-x"><div class="big2"><div><b>${f(avg)}<small>${m[2]}</small></b><span>a day, over ${plural(seen.length, 'logged day')}</span></div>${goal > 0 && html`<div><b>${hit}<small> of ${seen.length}</small></b><span>${m[4] === 'min' ? 'days reached' : m[4] === 'max' ? 'days stayed under' : 'days came within 10% of'} ${f(goal)}${m[2]}</span></div>`}</div>
      <${Bars} rows=${days.map(d => ({ v: val(d), label: `${fWeekday(d.date)} ${fDayMonth(d.date)}`, x: fDayMonth(d.date), tip: d.n ? '' : 'Nothing logged' }))} avg=${goal} avgLabel=${goal ? `${m[4] === 'max' ? 'At most' : 'Goal'} ${f(goal)}` : ''} label="Tap a bar for the day" unit=${m[2]} col=${{ veg: COL.green, fib: COL.green, carb: MACRO.carb, fat: MACRO.fat, sat: MACRO.fat, salt: COL.violet }[k] || AREA.food} height=${190} /></div>
    ${src && src.list.length > 0 && html`<${Sec} title=${`Where your ${m[1].toLowerCase()} ${/s$/.test(m[1]) ? 'come' : 'comes'} from`}>${src.list.slice(0, 6).map(s => html`<div class="lift"><span class="lift-t"><span>${s.name}</span><span class="num"><b>${Math.round(s.v / src.all * 100)}%</b> ${f(s.v * sc / seen.length)}${m[2]} a day</span></span><${Meter} v=${s.v / src.list[0].v} label=${`${Math.round(s.v / src.all * 100)}%`} /></div>`)}</${Sec}>
      <${Sec} title="By meal"><div class="pad-x wd meals4">${meals.map(([name, v]) => html`<div><b>${Math.round(v / (src.all || 1) * 100)}%</b><span><i style=${`height:${v / Math.max(...meals.map(x => x[1]), 1) * 100}%`}></i></span><small>${name}</small></div>`)}</div></${Sec}>`}
    <${Sec} title="Your balance" note="Share of energy from each. UK advice for most people is about half from carbs, no more than 35% from fat, and the rest from protein."><div class="split" role="img" aria-label=${`Protein ${Math.round(en[0] / et * 100)}%, carbs ${Math.round(en[1] / et * 100)}%, fat ${Math.round(en[2] / et * 100)}%`}>${[['Protein', en[0]], ['Carbs', en[1]], ['Fat', en[2]]].map(([a, v]) => html`<div style=${`flex:${Math.max(.08, v / et)}`}><i></i><b>${Math.round(v / et * 100)}%</b><small>${a}</small></div>`)}</div></${Sec}>`}<${Burn} /></main>`;
}
/** Does one habit go with another? Two averages side by side, and only once there is enough to compare. */
export function Patterns() {
  useStore(); const now = today(), can = (a, b) => a !== b, all = CAUSES.flatMap(([a]) => EFFECTS.filter(([b]) => can(a, b)).map(([b]) => ({ a, b, r: pattern(S, exMap(), a, b, now) }))), ready = all.filter(x => x.r.ok).sort((x, y) => Math.abs(Math.log(y.r.a.v / y.r.b.v)) - Math.abs(Math.log(x.r.a.v / x.r.b.v))), [pick, setPick] = useState(null), q = pick || (ready[0] ? [ready[0].a, ready[0].b] : ['sleep', 'mood']), r = pattern(S, exMap(), q[0], q[1], now), p = S.profile;
  const show = v => q[1] === 'mood' ? `${g1(v)} of 5` : q[1] === 'sleep' ? hours(v) : q[1] === 'steps' ? Math.round(v).toLocaleString('en-GB') : tonnes(v), max = Math.max(r.a.v, r.b.v) || 1;
  const side = { sleep: [`After ${hours(r.cut)} or more`, 'After less'], steps: [`Days of ${(r.cut || 0).toLocaleString('en-GB')}+ steps`, 'Days with fewer'], water: [`Days of ${g1(r.cut / 1000)}+ litres`, 'Days with less'], train: ['Days you trained', 'Days you did not'], prot: [`Days of ${Math.round(r.cut)}+ g protein`, 'Days with less'] }[q[0]];
  const set = (i, v) => { const n = [...q]; n[i] = v; if (!can(n[0], n[1])) n[1 - i] = i ? 'steps' : 'mood'; if (n[0] === 'train' && n[1] === 'lift') n[1 - i] = i ? 'sleep' : 'mood'; setPick(n); }, gap = r.a.v / r.b.v - 1;
  return html`<${Sec} title="What goes with what" note="Pick two and compare the last four months."><div class="pad-x"><${Seg} label="Habit" value=${q[0]} options=${CAUSES} onChange=${v => set(0, v)} /></div><${Chips} label="Goes with" value=${q[1]} options=${EFFECTS.filter(([b]) => can(q[0], b) && !(q[0] === 'train' && b === 'lift'))} onChange=${v => set(1, v)} />
    ${r.ok ? html`<div class="versus">${[[side[0], r.a], [side[1], r.b]].map(([n, o], i) => html`<div class=${i ? 'b' : ''}><span>${n}</span><b>${show(o.v)}</b><span class="meter"><i style=${`width:${o.v / max * 100}%`}></i></span><small>${plural(o.n, 'day')}</small></div>`)}</div><p class="note pad-x">${Math.abs(gap) < .03 ? 'No real difference between the two.' : `${EFFECTS.find(e => e[0] === q[1])[1]} was ${Math.round(Math.abs(gap) * 100)}% ${gap > 0 ? 'higher' : 'lower'} on the first kind of day.`} It shows they go together, not that one causes the other.</p>`
    : html`<div class="versus need"><p>${`Needs at least 5 days of each to compare fairly. So far: ${side[0].toLowerCase()} ${r.a.n}, ${side[1].toLowerCase()} ${r.b.n}.`}</p></div>`}</${Sec}>`;
}
