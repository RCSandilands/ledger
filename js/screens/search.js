// One place to find anything or log anything.
import { took } from '../lib/cookbook.js';
import { feel } from '../ui/feel.js';
import { html, useState, useRef, useEffect, useStore, Icon, Sec, Fold, go, goBack, toast } from '../ui/kit.js';
import { S, dayLog, setDay } from '../lib/store.js';
import { tell, eaten } from '../lib/tell.js';
import { read } from '../lib/ask.js';
import { native } from '../lib/native.js';
import { today, fDayMonth, ago } from '../lib/dates.js';
import { MENU, menuOf } from '../lib/menu.js';
import { Sections } from '../ui/areas.js';
import { PLACES, SETTINGS, best } from '../lib/find.js';
import { findHelp, isHow } from '../lib/help.js';
import { HelpRow } from './help.js';
import { recipeBook } from '../lib/foods.js';
import { mealNow } from '../lib/food.js';
import { READY, RUNS, RIDES, SWIMS, REPS } from '../lib/programmes.js';
import { PHASED } from '../lib/phased.js';
import { EVENTS } from '../lib/events.js';
import { INJURIES } from '../lib/recover.js';
import { CLASSES, CLASSPLANS, own } from '../lib/classes.js';
import { CHALLENGES } from '../lib/challenges.js';
import { Thumb } from '../ui/demo.js';
import { searchExercises } from './picker.js';
import { begin, reopen, workoutTitle, exNames } from './common.js';
import { openScanner } from './scan.js';
import { logWeight, sleepSheet } from './well.js';
import { lookFor } from './food.js';
import { Tell, Answer, TRY } from './tell.js';
let keep = '';
/** Grows with what is typed, so a long sentence can be read back before it is saved. */
function SayBox({ q, set }) {
  const box = useRef(); useEffect(() => { const e = box.current; if (!e) return; const fit = () => { e.style.height = 'auto'; e.style.height = Math.min(e.scrollHeight, innerHeight * .4) + 'px'; }; fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit); }, [q]);
  return html`<label class="search saybox"><${Icon} n="search" s="20" /><textarea ref=${box} rows="1" enterkeyhint="search" autocapitalize="sentences" placeholder="Search, log or ask" aria-label="Search, log or ask" value=${q} onInput=${e => set(e.target.value.replace(/\s*\n\s*/g, ' '))} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }}></textarea>${q && html`<button type="button" class="iconbtn" aria-label="Clear" onClick=${e => { e.preventDefault(); set(''); box.current?.focus(); }}><${Icon} n="x" s="18" /></button>`}</label>`;
}
export const settingsHere = () => SETTINGS.filter(s => (s[0] !== 'reminders' || native?.remind) && (s[0] !== 'lock' || native?.work) && (!['quick', 'count'].includes(s[1]) || native?.pin));
const PLANS = () => [...READY.map(r => ['programme/' + r.id, r.name, 'Programme', r.who]), ...PHASED.map(r => ['programme/' + r.id, r.name, 'Programme', r.who]), ...CLASSPLANS.map(r => ['programme/' + r.id, r.name, 'Class programme', r.who]), ...RUNS.map(r => ['programme/' + r.id, r.name, 'Running plan', r.who]), ...RIDES.map(r => ['programme/' + r.id, r.name, 'Cycling plan', r.who]), ...SWIMS.map(r => ['programme/' + r.id, r.name, 'Swimming plan', r.who]), ['programme/both', 'Lift and run', 'Programme', 'running strength hybrid concurrent'], ['goal/total', 'Squat, bench and deadlift', 'Goal', 'powerlifting total strength one rep max test'], ['goal/stuck', 'Get a lift unstuck', 'Goal', 'plateau stuck bench squat deadlift'], ...Object.entries(REPS).map(([k, r]) => ['goal/' + k, `More ${r.name.toLowerCase()}`, 'Goal', 'reps']), ...EVENTS.map(e => ['event/' + e.id, e.name, 'Event', e.sub]), ...INJURIES.map(r => ['recover/' + r.id, r.name, 'Recovery', `${r.sub} injury rehab pain`]), ...CHALLENGES.map(c => ['challenge/' + c.id, c.name, 'Challenge', c.sub]), ...[...own.list(), ...CLASSES].map(c => ['class/' + c.id, c.name, 'Class', c.sub || ''])];
const water = () => { const d = today(), was = dayLog(d).water || 0, g = S.profile.glass; setDay(d, { water: was + g }); feel.tap(); toast(`${g} ml of water added. ${Math.round((was + g) / 100) / 10} litres today`, { action: 'Undo', run: () => setDay(d, { water: was || null }) }); };
const Hit = ({ i, pic, t, s, on }) => html`<button class="pick" onClick=${on}>${pic || html`<span class="lk"><${Icon} n=${i} /></span>`}<span class="grow"><span>${t}</span>${s && html`<small>${s}</small>`}</span><${Icon} n="next" s="18" /></button>`;
function Group({ title, list, row, n = 4 }) { const [all, set] = useState(false); if (!list.length) return null; return html`<${Sec} title=${title}>${(all ? list.slice(0, 60) : list.slice(0, +n)).map(row)}${!all && list.length > +n && html`<div class="pad-x"><button class="link" onClick=${() => set(true)}>${`Show ${Math.min(60, list.length)}`}</button></div>`}</${Sec}>`; }
export function Search() {
  useStore(); const [q, setQ] = useState(keep), [book, setBook] = useState(null), t = q.trim(); keep = q;
  useEffect(() => { if (t.length > 1 && !book) recipeBook().then(setBook, () => {}); }, [t.length > 1]);
  const head = html`<header class="head sayhead"><button class="iconbtn" aria-label="Back" onClick=${() => { keep = ''; goBack('today'); }}><${Icon} n="back" /></button><div class="grow"><${SayBox} q=${q} set=${setQ} /></div></header>`;
  if (!t) return html`<main>${head}<h1 class="sr">Search, log and ask</h1>
    <${Sec} title="Just say it" note="Write it as you would say it, or use the microphone on your keyboard."><div class="trys" tabindex="0" role="group" aria-label="Examples, scroll sideways">${TRY.map(([s, i]) => html`<button key=${s} onClick=${() => { setQ(s); feel.tap(); }}><${Icon} n=${i} s="20" /><span>${s}</span></button>`)}</div></${Sec}>
    <${Sec} title="Log something"><div class="quick8">${[['dumbbell', 'Workout', () => S.active ? reopen() : begin([], '')], ['run', 'Run or ride', () => go('record')], ['food', 'Food', () => go(`add/${today()}/${mealNow()}`)], ['scan', 'Scan', () => openScanner({ date: today(), meal: mealNow() })], ['drop', 'Water', water], ['scale', 'Weight', logWeight], ['moon', 'Sleep', () => sleepSheet(today())], ['wind', 'Breathe', () => go('calm')], ['steam', 'Sauna', () => go('heat')], ['bolt', 'Caffeine', () => go('caffeine')], ['chef', 'Recipe', () => go('snap')], ['camera', 'Body photo', () => go('photos')]].map(([i, n, f]) => html`<button onClick=${f}><${Icon} n=${i} s="24" />${n}</button>`)}</div></${Sec}>
    <${Sec} title="Everything in Ledger">${Object.keys(MENU).map(a => html`<${Fold} key=${a} title=${a} sub=${menuOf(a, S.profile).map((g, i) => i ? g[0].toLowerCase() : g[0]).join(', ')}><${Sections} area=${a} on=${go} /></${Fold}>`)}<h3 class="jumph">Ledger</h3><div class="jump">${[['settings', 'Settings'], ['settings/look', 'Appearance'], ['connections', 'Connections'], ['settings/data', 'Backups'], ['help', 'Help guide']].map(([r, n]) => html`<button onClick=${() => go(r)}>${n}</button>`)}</div></${Sec}></main>`;
  const places = best(t, PLACES.filter(p => p[0] !== 'cycle' || S.profile.cycle).concat([['settings', 'Settings', 'Ledger', 'options preferences'], ['connections', 'Connections and imports', 'Ledger', 'strava garmin samsung apple google oura polar strong hevy fitnotes calendar']]), p => p[1], p => p[3]);
  const sets = best(t, settingsHere(), s => s[2], s => s[3]), ex = searchExercises(t, null), plans = best(t, PLANS(), p => p[1], p => `${p[2]} ${p[3]}`), works = t.length > 1 ? best(t, S.workouts, workoutTitle, w => `${w.note || ''} ${w.entries.map(e => e.note || '').join(' ')}`).sort((a, b) => b.date.localeCompare(a.date)) : [], rec = book ? best(t, book.recipes, r => r.name) : [], mine = best(t, S.routines, r => r.name);
  const guide = findHelp(t, 12), asksHow = isHow(t) && guide.length > 0, said = !asksHow && (tell(t, { now: today(), list: S.exercises, unit: S.profile.weightUnit }).acts.length || eaten(t.toLowerCase()) || read(t, { now: today(), list: S.exercises, times: () => 0 })), how = said ? [] : guide, none = ![how, places, sets, ex, plans, works, rec, mine].some(l => l.length);
  return html`<main>${head}<h1 class="sr">Search results</h1>${!asksHow && html`<${Tell} text=${t} done=${() => setQ('')} /><${Answer} text=${t} set=${setQ} />`}${none && !said && html`<p class="note pad" role="status">Nothing in Ledger is called that. Try one word, or look for it as a food below.</p>`}
    <${Group} key=${'a' + t} title="Go to" list=${places} row=${p => html`<${Hit} i=${{ Train: 'dumbbell', Food: 'food', Wellbeing: 'heart', Summary: 'progress' }[p[2]] || 'settings'} t=${p[1]} s=${p[2]} on=${() => go(p[0])} />`} />
    <${Group} key=${'h' + t} title="How to" n="2" list=${how} row=${h => html`<${HelpRow} h=${h} />`} />
    <${Group} key=${'e' + t} title="Exercises" list=${ex} row=${({ e, ss }) => html`<${Hit} pic=${html`<${Thumb} x=${e} />`} t=${e.name} s=${ss ? `${e.category}, last ${ago(ss.at(-1).date)}` : e.category} on=${() => go('exercise/' + encodeURIComponent(e.id))} />`} />
    <${Group} key=${'r' + t} title="Your routines" list=${mine} row=${r => html`<${Hit} i="list" t=${r.name} s=${`${r.items.length} ${r.items.length === 1 ? 'exercise' : 'exercises'}`} on=${() => go('routine/' + r.id)} />`} />
    <${Group} key=${'p' + t} title="Plans, classes and events" list=${plans} row=${p => html`<${Hit} i="flag" t=${p[1]} s=${p[2]} on=${() => go(p[0])} />`} />
    <${Group} key=${'c' + t} title="Recipes" list=${rec} row=${r => html`<${Hit} i="food" t=${r.name} s=${`${took(r.mins)}`} on=${() => go('recipe/' + r.id)} />`} />
    <${Group} key=${'w' + t} title="Your workouts" list=${works} row=${w => html`<${Hit} i="history" t=${workoutTitle(w)} s=${`${fDayMonth(w.date)} ${w.date.slice(0, 4)}, ${exNames(w)}`} on=${() => go('workout/' + w.id)} />`} />
    <${Group} key=${'s' + t} title="Settings" list=${sets} row=${s => html`<${Hit} i="settings" t=${s[2]} on=${() => go(`settings/${s[0]}/${s[1]}`)} />`} />
    ${t.length > 1 && !said && !asksHow && html`<div class="pad"><button class="btn" onClick=${() => { lookFor(t); go(`add/${today()}/${mealNow()}`); }}><${Icon} n="search" s="20" />Look for “${t}” in food</button></div>`}</main>`;
}
