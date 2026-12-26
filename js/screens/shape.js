// The body in figures: what it is made of, how that is moving, and last night and this morning beside it.
import { html, useState, useStore, Icon, Head, Sec, Seg, go, toast, openSheet, closeSheet } from '../ui/kit.js';
import { S, saveProfile, saveBodyweight, setDay, dayLog } from '../lib/store.js';
import { today, addDays, ago, fDayMonth, fFull } from '../lib/dates.js';
import * as C from '../lib/comp.js';
import * as R from '../lib/ready.js';
import { weightText, LB } from '../lib/well.js';
import { energy, eUnit } from '../lib/food.js';
import { span, clockOf } from '../lib/sleep.js';
import { SHADE } from '../ui/night.js';
import { LineChart, Spark } from '../ui/charts.js';
import { COL, useGrow } from '../ui/viz.js';
import { WeightInput } from './targets.js';
const HUE = { smm: COL.blue, fatkg: COL.orange, rest: '#7C918A' }, ofKg = k => C.MEASURES.find(m => m[0] === k)[2] === 'kg', st = () => S.profile.weightUnit === 'st';
const val = (k, v) => { const [, , unit, dg] = C.MEASURES.find(m => m[0] === k); return ofKg(k) ? weightText(v, S.profile.weightUnit) : k === 'bmr' ? `${energy(v, eUnit(S.profile))} ${eUnit(S.profile)}` : `${v.toLocaleString('en-GB', { maximumFractionDigits: dg })}${unit === '%' ? '%' : unit && ' ' + unit}`; };
/** A change in words short enough for a row. */
const shift = (k, d) => { if (d == null) return ''; const n = ofKg(k) && st() ? d * LB : d, dg = k === 'bmr' ? 0 : 1, a = Math.abs(n).toFixed(dg); return +a === 0 ? 'Steady lately' : `${d > 0 ? 'Up' : 'Down'} ${a}${ofKg(k) ? st() ? ' lb' : ' kg' : k === 'fat' ? ' points' : k === 'bmr' ? ' kcal' : ''} lately`; };
const Stages = ({ s: [awake, rem, light, deep], w = 74 }) => { const all = awake + rem + light + deep; return html`<span class="vstage" style=${`width:${w}px`} aria-hidden="true">${[[3, deep], [2, light], [1, rem], [0, awake]].map(([k, v]) => v > 0 && html`<i style=${`flex:${v / all};background:${SHADE[k]}`}></i>`)}</span>`; };
const Row = ({ name, sub, big, viz, to }) => html`<button class="vit" onClick=${typeof to === 'function' ? to : () => go(to)}><span class="grow"><b>${name}</b><small>${sub}</small></span>${viz || ''}<strong>${big}</strong></button>`;
/** The lines under the muscle map on Today. Only what has been measured, and one way in for what has not. */
export function Vitals() {
  const now = today(), d = S.days[now] || {}, first = S.workouts.at(-1)?.date, r = R.ready(S.days, R.loads(S.workouts), now, first), spark = (k, n) => { const l = C.readings(S, k, addDays(now, -n), now).map(x => x.v); return l.length > 2 && html`<${Spark} v=${l.slice(-24)} w=${74} h=${30} />`; };
  const hr = d.rhr ? 'rhr' : d.nhr ? 'nhr' : null, hp = hr && r.list.find(p => p.k === hr), one = k => { const l = C.readings(S, k, addDays(now, -120), now), x = l.at(-1); return x && html`<${Row} name=${C.MEASURES.find(m => m[0] === k)[1]} sub=${shift(k, C.moved(l)) || (x.date === now ? 'Today' : ago(x.date, now))} big=${val(k, x.v)} viz=${spark(k, 90)} to=${'body/' + k} />`; };
  const muscle = one('smm') || one('lean'), fat = one('fat'), kg = one('kg');
  return html`<div class="vits">
    ${d.sleep ? html`<${Row} name="Sleep" sub=${d.night ? `${clockOf(d.night.on)} to ${clockOf(d.night.off)}${d.night.st ? `, ${span(d.night.st[3])} deep` : ''}` : 'Last night'} big=${span(d.sleep * 60)} viz=${d.night?.st && html`<${Stages} s=${d.night.st} />`} to=${d.night ? 'sleep/' + now : 'wellbeing'} />` : html`<${Row} name="Sleep" sub="Nothing for last night yet" big=${html`<${Icon} n="next" s="18" />`} to=${Object.values(S.days).some(x => x.night) ? 'devices' : 'wellbeing'} />`}
    ${r.is !== 'rest' && html`<${Row} name="Recovery" sub=${r.is === 'go' ? 'In your usual range' : R.because(r).replace(/\.$/, '')} big=${html`<span class=${'vrec is-' + r.is}>${R.SAYS[r.is][0]}</span>`} to="ready" />`}
    ${hr && html`<${Row} name=${hr === 'rhr' ? 'Resting heart rate' : 'Heart rate asleep'} sub=${hp ? Math.abs(d[hr] - hp.usual) < 1.5 ? 'About your usual' : `${Math.round(Math.abs(d[hr] - hp.usual))} ${d[hr] > hp.usual ? 'above' : 'below'} your usual` : 'This morning'} big=${`${d[hr]} bpm`} viz=${html`<${Spark} v=${R.series(S.days, hr, addDays(now, -20), now).map(x => x.v)} w=${74} h=${30} />`} to="ready" />`}
    ${kg || html`<${Row} name="Weight" sub="Not logged yet" big=${html`<${Icon} n="plus" s="18" />`} to=${() => scanSheet()} />`}${fat}${muscle}
    ${!fat && !muscle && html`<${Row} name="Fat and muscle" sub="From a watch, smart scales or by hand" big=${html`<${Icon} n="next" s="18" />`} to="body" />`}</div>`;
}
/* ---------- the page ---------- */
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return n > 0 ? n : null; };
const LIMIT = { fat: [2, 75], smm: [5, 90], bw: [10, 130], bmr: [600, 5000] };
function ScanSheet() {
  const p = S.profile, now = today(), [kg, setKg] = useState(S.bodyweight.at(-1)?.v || NaN), [date, setDate] = useState(now), [bad, setBad] = useState('');
  const save = e => { e.preventDefault(); const o = {}, f = e.target; for (const k of C.TYPED) { const v = num(f[k].value); if (v == null) continue; const [a, b] = LIMIT[k]; if (v < a || v > b) return setBad(`${C.MEASURES.find(m => m[0] === k)[1]} should be between ${a} and ${b}. Check the figure.`); o[k] = v; }
    if (kg > 25 && kg < 400 && o.smm > kg) return setBad('Muscle cannot weigh more than you do. Samsung shows it in kilograms, not as a share.'); const w = kg > 25 && kg < 400; if (!w && !Object.keys(o).length) return setBad('Fill in your weight or one of the readings.');
    closeSheet(() => { if (w) saveBodyweight([...S.bodyweight.filter(b => b.date !== date), { date, v: Math.round(kg * 100) / 100 }]); if (Object.keys(o).length) setDay(date, { ...o, own: [...new Set([...(dayLog(date).own || []), ...Object.keys(o)])] }); toast('Saved'); }); };
  return html`<form class="pad" onSubmit=${save}><h2>Add a reading</h2><p class="mut">Weight on its own is fine. The rest is on your watch or scales after a body scan.</p><div class="field"><span class="with">Weight<button type="button" class="link" onClick=${() => saveProfile({ weightUnit: st() ? 'kg' : 'st' })}>Use ${st() ? 'kilograms' : 'stone'}</button></span><${WeightInput} key=${p.weightUnit} kg=${kg} unit=${p.weightUnit} onChange=${setKg} /></div>
    <div class="cols2">${[['fat', 'Body fat, %'], ['smm', 'Skeletal muscle, kg'], ['bw', 'Body water, kg'], ['bmr', 'Energy at rest, kcal']].map(([k, t]) => html`<label class="field"><span>${t}</span><input name=${k} inputmode="decimal" autocomplete="off" placeholder=${C.readings(S, k).at(-1)?.v ?? ''} /></label>`)}</div>
    <label class="field"><span>Date</span><input type="date" max=${now} value=${date} onChange=${e => e.target.value && e.target.value <= now && setDate(e.target.value)} /></label>${bad && html`<p class="err" role="alert">${bad}</p>`}<button class="btn primary">Save</button></form>`;
}
export const scanSheet = () => openSheet(() => html`<${ScanSheet} />`, { label: 'Add a reading' });
function Made({ s }) {
  const g = useGrow(800), [at, setAt] = useState(null), say = at == null ? null : s.parts.find(p => p[0] === at);
  return html`<section class="made"><p class="made-h"><b>${say ? weightText(say[2], S.profile.weightUnit) : weightText(s.kg, S.profile.weightUnit)}</b><span>${say ? `${say[1].toLowerCase()}, ${Math.round(say[2] / s.kg * 100)}% of you` : s.date === today() ? 'today' : ago(s.date)}</span></p>
    <div class="made-b" style=${`width:${g * 100}%`} role="group" aria-label="What your weight is made of">${s.parts.map(([k, name, v]) => html`<button key=${k} aria-pressed=${at === k} class=${at && at !== k ? 'faint' : ''} aria-label=${`${name}, ${weightText(v, S.profile.weightUnit)}, ${Math.round(v / s.kg * 100)}%`} style=${`flex:${v};background:${HUE[k]}`} onClick=${() => setAt(at === k ? null : k)}></button>`)}</div>
    <div class="made-l">${s.parts.map(([k, name, v]) => html`<span key=${k}><i style=${`background:${HUE[k]}`}></i><span class="grow">${name}</span><b>${weightText(v, S.profile.weightUnit)}</b><small>${Math.round(v / s.kg * 100)}%</small></span>`)}</div></section>`;
}
/** Offers new food targets when weight or a scan has moved on from what they were based on. */
export function Refresh() {
  const n = C.refresh(S, today()); if (!n) return ''; const u = eUnit(S.profile), show = S.profile.showEnergy, { was, ...t } = n;
  return html`<div class="card"><h2>Your food targets can catch up</h2><p class="mut">${`They were worked out for ${was.kg ? weightText(was.kg, S.profile.weightUnit) : 'an earlier weight'}. At ${weightText(n.kg, S.profile.weightUnit)} they would be:`}</p><div class="catch">${show && html`<span><small>Energy</small><b>${energy(t.kcal, u)} ${u}</b><em>now ${energy(was.kcal, u)}</em></span>`}<span><small>Protein</small><b>${t.prot} g</b><em>now ${was.prot} g</em></span></div>
    <div class="two-b"><button class="btn primary" onClick=${() => { const old = S.profile.target; saveProfile({ target: t, keptAt: null }); toast('Targets updated', { action: 'Undo', run: () => saveProfile({ target: old }) }); }}>Update them</button><button class="btn" onClick=${() => saveProfile({ keptAt: n.kg })}>Leave them</button></div></div>`;
}
export function BodyPage({ open: o0 }) {
  useStore(); const now = today(), s = C.split(S), [open, setOpen] = useState(o0 || null), [len, setLen] = useState(90), [all, setAll] = useState(false), from = len ? addDays(now, -len) : '0', rows = C.MEASURES.map(m => ({ m, l: C.readings(S, m[0]) })).filter(x => x.l.length), list = C.scans(S), lb = st();
  return html`<main><${Head} back="wellbeing" title="Your body" sub=${rows.length ? `Last reading ${ago(rows.map(r => r.l.at(-1).date).sort().at(-1), now)}` : ''} right=${html`<button class="iconbtn" aria-label="Add a reading" onClick=${scanSheet}><${Icon} n="plus" /></button>`} />
    ${s && html`<${Made} s=${s} />`}${!s && html`<div class="card"><h2>${rows.length ? 'See what the weight is made of' : 'Weight, fat, muscle and water'}</h2><p class="mut">A Galaxy Watch (4 or later) and most smart scales can measure body fat, muscle and water. Bring the readings in, or type them after a scan.</p><div class="two-b"><button class="btn primary" onClick=${scanSheet}>Add a reading</button><button class="btn" onClick=${() => go('devices')}>From a watch</button></div></div>`}
    <${Refresh} />
    ${rows.length > 0 && html`<${Sec} title="How it is moving" right=${html`<${Seg} label="Period" value=${len} onChange=${setLen} options=${[[90, '3 months'], [365, 'Year'], [0, 'All']]} />`}><div class="vits page">${rows.map(({ m: [k, name, unit, , note], l }) => { const x = l.at(-1), part = l.filter(q => q.date >= from), on = open === k, conv = v => ofKg(k) && lb ? Math.round(v * LB * 10) / 10 : k === 'bmr' ? +energy(v, eUnit(S.profile)).toString().replace(/,/g, '') : v; return html`<div key=${k}><button class="vit" aria-expanded=${on} onClick=${() => setOpen(on ? null : k)}><span class="grow"><b>${name}</b><small>${shift(k, C.moved(l)) || ago(x.date, now)}</small></span>${part.length > 2 && html`<${Spark} v=${part.slice(-30).map(q => q.v)} w=${74} h=${30} />`}<strong>${val(k, x.v)}</strong></button>
      ${on && html`<div class="vopen">${part.length > 1 ? html`<${LineChart} points=${part.map(q => ({ date: q.date, v: conv(q.v) }))} unit=${unit === '%' ? '%' : ofKg(k) ? lb ? ' lb' : ' kg' : k === 'bmr' ? ' ' + eUnit(S.profile) : ''} label=${name} height=${170} />` : html`<p class="chart-empty">One reading in this period. The line starts with the second.</p>`}<p class="note flush">${note}</p></div>`}</div>`; })}</div>
      ${!S.profile.body?.cm && html`<p class="note pad-x">Add your height in your food targets to see BMI. <button class="link" onClick=${() => go('targets')}>Add it</button></p>`}</${Sec}>`}
    ${list.length > 0 && html`<${Sec} title="Every scan"><div class="scroll-x"><table class="scant"><thead><tr><th scope="col">Date</th><th scope="col">Weight</th><th scope="col">Fat</th><th scope="col">Muscle</th><th scope="col">Water</th></tr></thead><tbody>${list.slice(0, all ? 400 : 6).map(d => html`<tr key=${d.date}><th scope="row">${d.date.slice(0, 4) === now.slice(0, 4) ? fDayMonth(d.date) : fFull(d.date)}</th><td>${d.kg ? weightText(d.kg, S.profile.weightUnit) : ''}</td><td>${d.fat ? d.fat + '%' : ''}</td><td>${d.smm ? weightText(d.smm, S.profile.weightUnit) : ''}</td><td>${d.bw ? weightText(d.bw, S.profile.weightUnit) : ''}</td></tr>`)}</tbody></table></div>${list.length > 6 && !all && html`<div class="pad"><button class="btn" onClick=${() => setAll(true)}>Show all ${list.length}</button></div>`}</${Sec}>`}
    <${Sec} title="Getting the scan from a Galaxy Watch"><div class="pad-x howto"><p><b>In the Android app</b>, turn on Health Connect under Watches. Weight, body fat, lean mass, water and energy at rest come across by themselves, as far as Samsung Health shares them.</p><p><b>Skeletal muscle</b> is not something Health Connect carries. It is in the file Samsung Health exports, which you can bring in under Watches, or type it here after a scan.</p><p>Scan first thing, before food and drink, and with dry hands. Do not use a body scan if you are pregnant or have a pacemaker.</p><button class="btn" onClick=${() => go('devices')}><${Icon} n="watch" />Watches and health data</button></div></${Sec}>
    <p class="note pad-x mt">Watches and scales estimate these. They are good for seeing a direction over weeks, and not a medical measurement.</p></main>`;
}
