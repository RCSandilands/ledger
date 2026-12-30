import { html, Sec, Icon, go, openSheet, closeSheet } from '../ui/kit.js';
import { S, eaten, exMap } from '../lib/store.js';
import { addDays, weekStart, fLong, fWeekday } from '../lib/dates.js';
import { totals, veg, energy, eUnit, g1 } from '../lib/food.js';
import { setCount, workoutVolume, tonnes, many } from '../lib/stats.js';
import { MOODS, hours } from '../lib/well.js';
import { HUE } from './rings.js';
import { dayLine } from '../lib/heat.js';
import { workoutTitle } from './common.js';
/** 0 nothing, 1 some, 2 done */
const rows = [['Trained', d => S.workouts.some(w => w.date === d) ? 2 : 0], ['Water', d => { const v = S.days[d]?.water || 0; return !v ? 0 : v >= S.profile.water ? 2 : 1; }], ['Steps', d => { const v = S.days[d]?.steps; return !v ? 0 : v >= S.profile.steps ? 2 : 1; }], ['Food', d => { const l = eaten(d); return !l.length ? 0 : new Set(l.map(i => i.meal)).size >= 3 ? 2 : 1; }], ['Sleep', d => { const v = S.days[d]?.sleep; return !v ? 0 : v >= Math.min(7, S.profile.sleep) ? 2 : 1; }]];
export function Habits({ now }) {
  const from = weekStart(now), days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), full = days.filter(d => d <= now).reduce((a, d) => a + rows.filter(r => r[1](d) === 2).length, 0);
  return html`<${Sec} title="This week" right=${html`<button class="link" onClick=${() => go('review')}>Review</button>`}><div class="pad-x habits"><span style="grid-row:1"></span>${rows.map(([n], i) => html`<span style=${`grid-row:${i + 2};grid-column:1`}>${n}</span>`)}
    ${days.map((d, i) => html`<button class=${d === now ? 'now' : ''} style=${`grid-column:${i + 2}`} disabled=${d > now} aria-label=${`${fLong(d)}: ${rows.map(([n, f]) => `${n} ${['not logged', 'started', 'done'][f(d)]}`).join(', ')}`} onClick=${() => openSheet(() => html`<${DaySheet} d=${d} />`, { label: fLong(d) })}><small>${fWeekday(d)[0]}</small>${rows.map(([n, f]) => { const v = f(d); return html`<i style=${`--h:${HUE[n === 'Trained' ? 'Training' : n]}`} class=${['', 'some', 'full'][v]}>${v === 2 && html`<${Icon} n="check" s="16" />`}</i>`; })}</button>`)}</div>
    <p class="note pad-x">${full ? `${full} ${full === 1 ? 'square' : 'squares'} filled. ` : ''}Tap a day to see it all in one place.</p></${Sec}>`;
}
function DaySheet({ d }) {
  const w = S.workouts.filter(x => x.date === d), l = eaten(d), n = totals(l), x = S.days[d] || {}, p = S.profile, to = r => closeSheet(() => go(r)), row = (icon, title, sub, r) => html`<button class="rev" onClick=${() => to(r)}><${Icon} n=${icon} /><span class="grow"><b>${title}</b><small>${sub}</small></span><${Icon} n="next" s="18" /></button>`;
  return html`<div class="flushsheet"><div class="pad"><h2>${fLong(d)}</h2></div>${w.length ? w.map(q => row('dumbbell', workoutTitle(q), `${many(setCount(q), 'set')}, ${tonnes(workoutVolume(q, exMap()))} lifted`, 'workout/' + q.id)) : row('dumbbell', 'No workout', 'Rest counts too', 'train')}
    ${row('food', l.length ? p.showEnergy ? `${energy(n[0], eUnit(p))} ${eUnit(p)}` : `${Math.round(n[6])} g protein` : 'No food logged', l.length ? `${Math.round(n[6])} g protein, ${g1(n[5])} g fibre, ${veg(l)} of 5 a day` : 'Add it from the diary', 'food/' + d)}
    ${row('heart', [x.sleep && `${hours(x.sleep)} sleep`, x.mood && `feeling ${MOODS[x.mood - 1][1].toLowerCase()}`].filter(Boolean).join(', ') || 'Wellbeing', [x.water && `${g1(x.water / 1000)} litres of water`, x.steps && `${x.steps.toLocaleString('en-GB')} steps`, x.note].filter(Boolean).join(', ') || 'Water, steps and mood not logged', 'wellbeing/' + d)}${dayLine(x) && row('steam', 'Sauna and steam', dayLine(x), 'heat')}</div>`;
}
