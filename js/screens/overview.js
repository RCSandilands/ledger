import { GoalLink } from './goals.js';
import { html, useState, useEffect, useMemo, useRef, Sec, Seg, Chips, Icon, go, openSheet, Line } from '../ui/kit.js';
import { S, exMap, index } from '../lib/store.js';
import { today, addDays, fMonth, fFull, fDayMonth } from '../lib/dates.js';
import { muscleSets, thousands, tonnes, kg1, many } from '../lib/stats.js';
import { months, running, shift, weekdays, milestones, stories, DAYS } from '../lib/insights.js';
import { MUSCLES } from '../lib/muscles.js';
import { BodyPair } from '../ui/bodymap.js';
import { Race, Scrub, Spark, Bars, Meter } from '../ui/charts.js';
import { plural } from './plan.js';
import { MonthCard } from './year.js';
import { Lifted } from './lifted.js';
export const nameOf = m => fMonth(m + '-01');
const memo = f => { let k = -1, d, v; return now => { if (k !== S.hv || d !== now) { v = f(now); k = S.hv; d = now; } return v; }; };
export const allMonths = memo(now => months(S.workouts, exMap(), now)), allStones = memo(() => milestones(S.workouts, exMap(), index())), allStories = memo(now => stories(S, exMap(), index(), now));
/** Which year to look back on: this one from December, last one through January. */
export const storyYear = now => { const y = +now.slice(0, 4), m = +now.slice(5, 7); return m === 12 ? y : y - 1; };
export function YearCard() {
  const now = today(), y = storyYear(now), n = new Set(S.workouts.filter(w => w.date.startsWith(String(y))).map(w => w.date)).size; if (n < 5) return null;
  return html`<button class="yearcard" onClick=${() => go('year/' + y)}><span><b>Your ${y}</b><span>${plural(n, 'training day')}, told as a story</span></span><i><${Icon} n="play" /></i></button>`;
}
export function Overview() {
  const now = today(), st = allStories(now), stones = allStones(now);
  return html`<div class="gap"></div><${GoalLink} /><${MonthCard} /><${YearCard} /><button class="card linkcard" onClick=${() => go('photos')}><${Icon} n="camera" /><span class="grow"><h2>Progress photos</h2><span class="mut">Slide between then and now</span></span><${Icon} n="next" /></button>
    ${st.length > 0 && html`<${Sec} title="What stands out"><div class="cards" tabindex="0" role="group" aria-label="Findings, scroll sideways">${st.map(s => html`<button class="story" onClick=${() => go(s.go)}><span class="story-n"><b>${s.big}</b> ${s.unit}</span><${Spark} v=${s.spark} bars=${s.bars} on=${s.on} w=${200} h=${46} /><strong>${s.title}</strong><small>${s.sub}</small></button>`)}</div></${Sec}>`}
    <${MonthRace} now=${now} /><${Lapse} now=${now} /><${Lifted} /><${Weekdays} now=${now} />
    ${stones.next.length > 0 && html`<${Sec} title="Next milestones" right=${stones.got.length > 0 && html`<button class="link" onClick=${() => openSheet(() => html`<${Stones} />`, { label: 'Milestones reached' })}>${stones.got.length} reached</button>`}>${stones.next.slice(0, 4).map(n => html`<div class="lift"><span class="lift-t"><span>${n.title}</span><span class="num">${n.left}</span></span><${Meter} v=${n.v / n.of} label=${`${Math.round(n.v / n.of * 100)}% there`} /></div>`)}</${Sec}>`}`;
}
const Stones = () => html`<div class="flushsheet"><div class="pad"><h2>Milestones reached</h2></div>${allStones(today()).got.map(g => html`<${Line} m=${g.date.slice(0, 4)} m2=${fDayMonth(g.date)} title=${g.title} sub=${g.sub} />`)}</div>`;
function MonthRace({ now }) {
  const ms = allMonths(now), [metric, setM] = useState('sets'), [vs, setVs] = useState('last'), cur = ms.at(-1), d = +now.slice(8), best = ms.slice(0, -1).reduce((a, m) => m[metric] > (a?.[metric] || 0) ? m : a, null), find = k => ms.find(m => m.m === k);
  const opts = [['last', find(shift(cur.m, -1)), 'Last month'], ['year', find(shift(cur.m, -12)), 'A year ago'], ['best', best, 'Best month']].filter(o => o[1]?.sets); if (!opts.length) return null;
  const o = opts.find(x => x[0] === vs) || opts[0], fmt = v => metric === 'vol' ? tonnes(v) : metric === 'days' ? plural(Math.round(v), 'day') : `${many(v, 'set')}`;
  return html`<${Sec} title="This month’s race"><div class="pad-x"><${Seg} label="Measure" value=${metric} options=${[['sets', 'Sets'], ['days', 'Days'], ['vol', 'Weight']]} onChange=${setM} /></div><${Chips} label="Race against" value=${o[0]} options=${opts.map(x => [x[0], x[2]])} onChange=${setVs} />
    <div class="pad-x"><${Race} a=${running(cur, metric, exMap(), d)} b=${running(o[1], metric, exMap())} an="This month" bn=${nameOf(o[1].m)} fmt=${fmt} /></div></${Sec}>`;
}
/** Every month trained, played on the body. */
function Lapse({ now }) {
  const ms = allMonths(now), [at, setAt] = useState(ms.length - 1), [play, setPlay] = useState(false), box = useRef(), i = Math.min(at, ms.length - 1), m = ms[i];
  const all = useMemo(() => ms.map(x => muscleSets(x.list, exMap(), '0', '9')), [ms]), max = useMemo(() => { const v = all.flatMap(o => Object.values(o)).sort((a, b) => a - b); return Math.max(8, v[Math.floor(v.length * .95)] || 0); }, [all]), sets = all[i];
  useEffect(() => { if (!play) return; const t = setTimeout(() => i >= ms.length - 1 ? setPlay(false) : setAt(i + 1), ms.length > 40 ? 170 : 320); return () => clearTimeout(t); }, [play, i]);
  if (ms.length < 3) return null; const top = Object.entries(sets).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => MUSCLES[k].toLowerCase()), marks = ms.map((x, j) => x.m.endsWith('-01') ? [j, x.m.slice(0, 4)] : null).filter(Boolean).filter((_, j, l) => l.length < 8 || j % 2 === 0);
  return html`<${Sec} title="Your training, month by month" note="Press play, or slide along the bars."><div class="lapse" ref=${box}><${BodyPair} levels=${Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v / max]))} /></div>
    <div class="lapse-b"><button class="playbtn" aria-label=${play ? 'Pause' : 'Play through every month'} onClick=${() => { if (!play && i >= ms.length - 1) setAt(0); setPlay(!play); }}><${Icon} n=${play ? 'pause' : 'play'} /></button><div class="grow"><b>${nameOf(m.m)}</b><span>${m.days ? `${plural(m.days, 'day')}, ${many(m.sets, 'set')}, ${tonnes(m.vol)}${top.length ? `. Mostly ${top.join(' and ')}` : ''}` : 'No training logged'}</span></div></div>
    <div class="pad-x"><${Scrub} rows=${ms.map(x => ({ v: x.sets, label: `${nameOf(x.m)}, ${many(x.sets, 'set')}` }))} at=${i} onPick=${k => { setPlay(false); setAt(k); }} label="Month" marks=${marks} /></div></${Sec}>`;
}
function Weekdays({ now }) {
  const [n, setN] = useState(365), v = weekdays(S.workouts, n ? addDays(now, -n) : '0'), t = v.reduce((a, b) => a + b, 0), [at, setAt] = useState(null), i = at ?? v.indexOf(Math.max(...v)); if (!t) return null;
  return html`<${Sec} title="When you train"><div class="pad-x"><${Seg} label="Period" value=${n} onChange=${setN} options=${[[90, '3 months'], [365, '1 year'], [0, 'All time']]} /><p class="wd-t"><b>${Math.round(v[i] / t * 100)}%</b> of your training days are ${DAYS[i]}s, ${v[i]} of ${thousands(t)}.</p><div class="wd">${v.map((x, k) => html`<button aria-pressed=${k === i} aria-label=${`${DAYS[k]}, ${many(x, 'day')}`} onClick=${() => setAt(k)}><span><i style=${`height:${x / Math.max(...v) * 100}%`}></i></span><small>${DAYS[k].slice(0, 3)}</small></button>`)}</div></div></${Sec}>`;
}
