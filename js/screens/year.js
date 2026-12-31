import { html, useState, useEffect, useMemo, useRef, Icon, Mark, go, goBack, sendFile, toast } from '../ui/kit.js';
import { S, exMap, index } from '../lib/store.js';
import { thousands, tonnes, kg1, many } from '../lib/stats.js';
import { yearStory, monthStory, heavy, DAYS } from '../lib/insights.js';
import { MUSCLES } from '../lib/muscles.js';
import { BodyPair } from '../ui/bodymap.js';
import { Count, Spark } from '../ui/charts.js';
import { Demo } from '../ui/demo.js';
import { plural } from './plan.js';
import { today } from '../lib/dates.js';
import { paintYear, paintMonth } from './share.js';
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function pages(y) {
  const r = y, out = [], max = Math.max(1, ...Object.values(r.muscles)), top = Object.entries(r.muscles).sort((a, b) => b[1] - a[1]), best = r.month.indexOf(Math.max(...r.month));
  const cmp = (a, b, f) => !b ? '' : a === b ? `Exactly the same as ${r.y - 1}.` : `${f(Math.abs(a - b))} ${a > b ? 'more' : 'fewer'} than in ${r.y - 1}.`;
  out.push(html`<p>${S.profile.name ? `${S.profile.name}, in` : 'In'} ${r.y} you trained on</p><h1><${Count} v=${r.days} /></h1><p>different days. ${cmp(r.days, r.prevDays, thousands)}</p>`);
  if (r.vol) out.push(html`<p>You lifted</p><h1><${Count} v=${r.vol >= 1e4 ? r.vol / 1000 : r.vol} /><small>${r.vol >= 1e4 ? 'tonnes' : 'kg'}</small></h1><p>${heavy(r.vol)}</p><p class="mut">${many(r.sets, 'set')} and ${thousands(r.reps)} reps.</p>`);
  if (top.length) out.push(html`<p>Nothing worked harder than your</p><h1 class="w">${MUSCLES[top[0][0]].toLowerCase()}</h1><div class="ys-fig"><${BodyPair} levels=${Object.fromEntries(top.map(([k, v]) => [k, v / max]))} /></div><p class="mut">${many(top[0][1], 'set')}${top[1] ? `, then ${MUSCLES[top[1][0]].toLowerCase()} with ${kg1(top[1][1])}` : ''}.</p>`);
  if (r.top[0]) out.push(html`<p>The exercise you kept going back to</p><h1 class="w">${r.top[0].x.name}</h1><${Demo} x=${r.top[0].x} compact /><p>${plural(r.top[0].n, 'session')}, ${plural(r.top[0].sets, 'set')}.</p>`);
  if (r.gains.length) out.push(html`<p>${r.gains.length === 1 ? 'The lift that moved' : 'The lifts that moved'}</p><div class="ys-g">${r.gains.map(g => html`<div><b>+<${Count} v=${g.up} fmt=${kg1} /><small> kg</small></b><span>${g.x.name}<small>${kg1(g.from)} to ${kg1(g.to)} kg estimated max</small></span><${Spark} v=${g.pts.map(p => p.v)} w=${84} h=${40} /></div>`)}</div>${r.prs.length > 0 && html`<p class="mut">You set ${plural(r.prs.length, 'all-time best')} along the way.</p>`}`);
  out.push(html`<p>Your biggest month was</p><h1 class="w">${MON[best]}</h1><div class="ys-m">${r.month.map((v, i) => html`<div class=${i === best ? 'on' : ''}><b>${v || ''}</b><i style=${`height:${v / Math.max(...r.month) * 100}%`}></i><small>${MON[i][0]}</small></div>`)}</div><p class="mut">Training days. Your best run was ${plural(r.streak, 'week')} in a row, and ${DAYS[r.weekday.indexOf(Math.max(...r.weekday))]} was your favourite day.</p>`);
  const more = [r.food && [plural(r.food.days, 'day'), `of food logged, averaging ${Math.round(r.food.prot)} g protein and ${kg1(r.food.veg)} of 5 a day`], r.sleep && [`${kg1(r.sleep)} hours`, 'of sleep on an average night'], r.steps > 0 && [thousands(r.steps), 'steps'], r.water > 0 && [`${thousands(r.water / 1000)} litres`, 'of water']].filter(Boolean);
  if (more.length) out.push(html`<p>And away from the bar</p><dl class="ys-d">${more.map(([a, b]) => html`<div><dd>${a}</dd><dt>${b}</dt></div>`)}</dl>`);
  out.push(html`<p>That was your</p><h1><span>${r.y}</span></h1><dl class="ys-d two"><div><dd>${r.days}</dd><dt>training days</dt></div><div><dd>${tonnes(r.vol)}</dd><dt>lifted</dt></div><div><dd>${r.kinds}</dd><dt>different exercises</dt></div><div><dd>${r.prs.length}</dd><dt>all-time bests</dt></div></dl><button class="btn primary" onClick=${async e => { e.stopPropagation(); if (await sendFile(await paintYear(r), `ledger-${r.y}.png`, 'image/png')) toast('Image ready'); }}><${Icon} n="share" s="20" />Share your ${r.y}</button>`);
  return out;
}
/** The month before this one, while it is still fresh: the first ten days. Null otherwise. */
export const freshMonth = now => +now.slice(8) <= 10 ? new Date(Date.UTC(+now.slice(0, 4), +now.slice(5, 7) - 2, 1)).toISOString().slice(0, 7) : null;
const monthName = m => MON[+m.slice(5) - 1];
function monthPages(r) {
  const out = [], max = Math.max(1, ...Object.values(r.muscles)), top = Object.entries(r.muscles).sort((a, b) => b[1] - a[1]), name = monthName(r.m), was = monthName(r.back), d = r.days - r.prevDays;
  out.push(html`<p>In ${name} you trained on</p><h1><${Count} v=${r.days} /></h1><div class="ys-c" role="img" aria-label=${`${r.days} of ${r.len} days`}>${Array.from({ length: r.first }, () => html`<i class="gap0"></i>`)}${r.on.map((v, i) => html`<i class=${v ? 'on' : ''}>${i + 1}</i>`)}</div>${r.prevDays > 0 && html`<p class="mut">${d === 0 ? `The same as ${was}.` : `${plural(Math.abs(d), 'day')} ${d > 0 ? 'more' : 'fewer'} than ${was}.`}</p>`}`);
  if (r.vol) out.push(html`<p>You lifted</p><h1><${Count} v=${r.vol >= 1e4 ? r.vol / 1000 : r.vol} /><small>${r.vol >= 1e4 ? 'tonnes' : 'kg'}</small></h1><p>${heavy(r.vol)}</p><p class="mut">Over ${plural(r.sets, 'set')}${r.km >= 1 ? `, with ${kg1(r.km)} km on foot, wheels or water besides` : ''}.</p>`);
  else if (r.km >= 1) out.push(html`<p>You covered</p><h1><${Count} v=${r.km} /><small>km</small></h1>`);
  if (top.length) out.push(html`<p>Hardest at work</p><h1 class="w">${MUSCLES[top[0][0]].toLowerCase()}</h1><div class="ys-fig"><${BodyPair} levels=${Object.fromEntries(top.map(([k, v]) => [k, v / max]))} /></div><p class="mut">${many(top[0][1], 'set')}${top[1] ? `, then ${MUSCLES[top[1][0]].toLowerCase()} with ${kg1(top[1][1])}` : ''}.</p>`);
  if (r.gains.length) out.push(html`<p>Stronger than in ${was}</p><div class="ys-g">${r.gains.map(g => html`<div class="two"><b>+<${Count} v=${g.up} fmt=${kg1} /><small> kg</small></b><span>${g.x.name}<small>${kg1(g.from)} to ${kg1(g.to)} kg estimated max</small></span></div>`)}</div>${r.prs.length > 0 && html`<p class="mut">And ${plural(r.prs.length, 'all-time best')}.</p>`}`);
  const more = [r.food && [plural(r.food.days, 'day'), `of food logged, averaging ${Math.round(r.food.prot)} g protein`], r.sleep && [`${kg1(r.sleep)} hours`, 'of sleep on an average night'], r.steps > 0 && [thousands(r.steps), 'steps']].filter(Boolean);
  if (more.length) out.push(html`<p>And away from the bar</p><dl class="ys-d">${more.map(([a, b]) => html`<div><dd>${a}</dd><dt>${b}</dt></div>`)}</dl>`);
  out.push(html`<p>That was your</p><h1 class="w">${name}</h1><dl class="ys-d two">${[[r.days, 'training days'], r.vol && [tonnes(r.vol), 'lifted'], [r.sets, 'sets'], [r.prs.length, 'all-time bests']].filter(Boolean).map(([a, b]) => html`<div><dd>${a}</dd><dt>${b}</dt></div>`)}</dl><button class="btn primary" onClick=${async e => { e.stopPropagation(); if (await sendFile(await paintMonth(r, name), `ledger-${r.m}.png`, 'image/png')) toast('Image ready'); }}><${Icon} n="share" s="20" />Share ${name}</button>`);
  return out;
}
export function MonthStory({ m }) {
  const k = /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '') ? m : today().slice(0, 7), r = useMemo(() => monthStory(S, exMap(), index(), k), [k, S.hv]), list = useMemo(() => r.days ? monthPages(r) : [], [r]);
  return html`<${Story} list=${list} title=${`Your ${monthName(k)}`} none=${`Nothing logged in ${monthName(k)}`} />`;
}
/** Offered on Today at the start of a month, if the last one had enough in it. */
export function MonthCard() {
  const m = freshMonth(today()); if (!m) return null; const n = new Set(S.workouts.filter(w => w.date.startsWith(m)).map(w => w.date)).size; if (n < 4) return null;
  return html`<button class="yearcard" onClick=${() => go('month/' + m)}><span><b>Your ${monthName(m)}</b><span>${plural(n, 'training day')}, told as a story</span></span><i><${Icon} n="play" /></i></button>`;
}
export function Year({ y }) {
  const year = +y || new Date().getFullYear(), r = useMemo(() => yearStory(S, exMap(), index(), year), [year, S.hv]), list = useMemo(() => r.days ? pages(r) : [], [r]);
  return html`<${Story} list=${list} title=${`Your ${year}`} none=${`Nothing logged in ${year}`} />`;
}
function Story({ list, title, none }) {
  const [at, setAt] = useState(0), box = useRef(), move = n => setAt(a => Math.max(0, Math.min(list.length - 1, a + n)));
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  const x0 = useRef(null), end = e => { const d = x0.current == null ? 0 : e.clientX - x0.current; x0.current = null; if (e.target.closest('button,a,canvas')) return; if (Math.abs(d) > 40) move(d < 0 ? 1 : -1); else move(e.clientX < innerWidth * .3 ? -1 : 1); };
  if (!list.length) return html`<main class="ys"><button class="iconbtn" aria-label="Close" onClick=${() => goBack('progress')}><${Icon} n="x" /></button><div class="ys-p"><h1 class="w">${none}</h1><p>Finish a workout and the story starts to fill in.</p><button class="btn primary" onClick=${() => go('train')}>Go to Train</button></div></main>`;
  return html`<main class="ys" ref=${box} tabindex="-1" onKeyDown=${e => { const d = { ArrowRight: 1, ArrowLeft: -1, ' ': 1 }[e.key]; if (d && !e.target.closest('button')) { e.preventDefault(); move(d); } }} onPointerDown=${e => { x0.current = e.clientX; }} onPointerUp=${end}>
    <div class="ys-bar" aria-hidden="true">${list.map((_, i) => html`<i class=${i <= at ? 'on' : ''}></i>`)}</div><header><${Mark} s="26" /><b class="grow">${title}</b><button class="iconbtn" aria-label="Close" onClick=${() => goBack('progress')}><${Icon} n="x" /></button></header>
    <section class="ys-p" key=${at} aria-live="polite" aria-label=${`Page ${at + 1} of ${list.length}`}>${list[at]}</section>
    <footer><button class="btn" disabled=${!at} aria-label="Previous page" onClick=${() => move(-1)}><${Icon} n="back" /></button><button class=${'btn grow' + (at < list.length - 1 ? ' primary' : '')} onClick=${() => at < list.length - 1 ? move(1) : goBack('progress')}>${at < list.length - 1 ? 'Next' : 'Done'}</button></footer></main>`;
}
