import { html, render, useStore, useRoute, useState, useEffect, SheetHost, ToastHost, Guard, Icon, toast, go } from './ui/kit.js';
import { follow as watchNew, useUpdate, canUpdate } from './lib/fresh.js';
import { VERSION } from './lib/news.js';
import { S, init, subscribe, saveProfile, leftOpen } from './lib/store.js';
import { accentIs } from './ui/tint.js';
import { Today } from './screens/today.js';
import { demo } from './lib/demo.js';
import { TourCard } from './screens/tour.js';
import { FirstTime } from './screens/first.js';
import { Years } from './screens/years.js';
import { Clock } from './screens/clock.js';
import { Landscape } from './screens/landscape.js';
import { Story } from './screens/story.js';
import { GoodDays } from './screens/goodday.js';
import { Caffeine } from './screens/caffeine.js';
import { Goals, GoalWatch } from './screens/goals.js';
import { skyAt } from './lib/sky.js';
import { CheckIn } from './screens/checkin.js';
import { Recover, Recovery, Recovering } from './screens/recover.js';
import { Guided } from './screens/guide.js';
import { Workout, EditWorkout } from './screens/workout.js';
import { History, WorkoutView } from './screens/history.js';
import { Progress } from './screens/progress.js';
import { Exercises, ExercisePage } from './screens/exercises.js';
import { Tidy } from './screens/tidy.js';
import { Routine } from './screens/routines.js';
import { Settings } from './screens/settings.js';
import { Search } from './screens/search.js';
import { Help } from './screens/help.js';
import { Train } from './screens/train.js';
import { Plan, PlanSetup } from './screens/plan.js';
import { Food, AddFood } from './screens/food.js';
import { Ideas, Fridge, Maker, Mine, Cook } from './screens/kitchen.js';
import { Targets } from './screens/targets.js';
import { EatPlan } from './screens/eat.js';
import { Runs } from './screens/runs.js';
import { RunHome, Coached } from './screens/running.js';
import { RunPlanner } from './screens/runplan.js';
import { Shopping } from './screens/shopping.js';
import { Recipes, Recipe, Chefs } from './screens/cookbook.js';
import { Budget } from './screens/budget.js';
import { Shared, takeShared } from './screens/shared.js';
import { Wellbeing, Review } from './screens/well.js';
import { Coach, Life } from './screens/weekly.js';
import { Quick } from './screens/quick.js';
import { BatchList, Batch, Pot } from './screens/batch.js';
import { Together } from './screens/duo.js';
import { Pair, Split } from './screens/pair.js';
import { Timing } from './screens/timing.js';
import { Programmes, Programme, GoalSetup, Running, RunWatch, RunBar, Pool } from './screens/programmes.js';
import { EventSetup, RaceTool, Racing, RaceBar } from './screens/events.js';
import { Classes, ClassPage, Live, ClassWatch, ClassBar } from './screens/classes.js';
import { Challenges, Challenge } from './screens/challenges.js';
import { Finder } from './screens/finder.js';
import { Photos } from './screens/photos.js';
import { Week } from './screens/week.js';
import { Cycle } from './screens/cycle.js';
import { ClassMaker } from './screens/classmaker.js';
import { listen } from './screens/pass.js';
import { drain, syncPhone } from './screens/remind.js';
import { own } from './lib/classes.js';
own.list = () => S.profile?.myClasses || [];
import { Calm } from './screens/calm.js';
import { ResumeNow } from './screens/resume.js';
import { Heat, HeatWatch, HeatBar } from './screens/heat.js';
import { Trends } from './screens/trends.js';
import { Year, MonthStory } from './screens/year.js';
import { Welcome } from './screens/welcome.js';
import { Snap } from './screens/snap.js';
import { Sleep } from './screens/sleep.js';
import { Active } from './screens/active.js';
import { Sims } from './screens/sims.js';
import { Totals } from './screens/totals.js';
import { Devices } from './screens/devices.js';
import { Health } from './screens/health.js';
import { Give } from './screens/give.js';
import { Connections } from './screens/connections.js';
import { BeatWatch } from './screens/beat.js';
import { TrainDays } from './screens/days.js';
import { Record, GpsWatch, RecBar } from './screens/record.js';
import { follow as keepCopies } from './lib/safe.js';
import { autoSync, follow } from './screens/sync.js';
import { BodyPage } from './screens/shape.js';
import { Ready } from './screens/body.js';
import { Watch, MiniBar, WorkTab, hasWorkout } from './screens/timer.js';
const TABS = [['today', 'Today', 'today'], ['train', 'Train', 'dumbbell'], ['food', 'Food', 'food'], ['wellbeing', 'Wellbeing', 'heart'], ['progress', 'Summary', 'progress']];
const OWN = { run: 'train', coached: 'train', runplan: 'train', health: 'wellbeing', give: 'wellbeing', timing: 'train', days: 'train', tidy: 'train', active: 'wellbeing', totals: 'train', caffeine: 'wellbeing', goals: 'progress', years: 'wellbeing', clock: 'wellbeing', landscape: 'wellbeing', story: 'wellbeing', good: 'wellbeing', guided: 'train', month: 'progress', together: 'train', pair: 'train', split: 'train', recover: 'train', recovery: 'train', recovering: 'train', workout: 'train', history: 'train', exercise: 'train', exercises: 'train', routine: 'train', plan: 'train', settings: 'more', search: 'more', help: 'more', runs: 'train', pool: 'train', resume: 'train', cook: 'food', scan: 'food', add: 'food', eat: 'food', recipes: 'food', chefs: 'food', budget: 'food', shared: 'food', batch: 'food', pot: 'food', recipe: 'food', shopping: 'food', targets: 'food', review: 'wellbeing', checkin: 'wellbeing', trends: 'food', ideas: 'food', fridge: 'food', make: 'food', dish: 'food', year: 'progress', quick: 'train', coach: 'train', life: 'train', calm: 'wellbeing', heat: 'wellbeing', programmes: 'train', programme: 'train', goal: 'train', event: 'train', race: 'train', sims: 'train', classes: 'train', class: 'train', challenges: 'train', challenge: 'train', find: 'train', photos: 'progress', week: 'train', cycle: 'wellbeing', classmake: 'train', snap: 'food', sleep: 'wellbeing', devices: 'wellbeing', connections: 'more', record: 'train', ready: 'wellbeing', body: 'wellbeing' };
const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '') ? s : undefined;
const PAGES = {
  today: () => html`<${Today} />`, tidy: () => html`<${Tidy} />`, train: () => html`<${Train} />`, history: () => html`<${History} />`, exercises: () => html`<${Exercises} />`, settings: (b, c) => html`<${Settings} key=${b} page=${b} hit=${c} />`, search: () => html`<${Search} />`, help: b => html`<${Help} key=${b} id=${b} />`, targets: () => html`<${Targets} />`, recipes: b => html`<${Recipes} key=${b || ''} set=${b} />`, chefs: (b, c) => html`<${Chefs} key=${b + '/' + c} id=${b} book=${c} />`, budget: () => html`<${Budget} />`, shared: () => html`<${Shared} />`, shopping: () => html`<${Shopping} />`,
  guided: () => html`<${Guided} />`, workout: b => b ? html`<${WorkoutView} key=${b} id=${b} />` : html`<${Workout} />`, done: b => html`<${WorkoutView} key=${b} id=${b} done />`, edit: () => html`<${EditWorkout} />`, progress: (b, c) => html`<${Progress} tab=${b} arg=${c} />`, exercise: b => html`<${ExercisePage} key=${b} id=${b} />`, routine: b => html`<${Routine} key=${b} id=${b} />`,
  health: b => html`<${Health} key=${b} tab=${b} />`, give: () => html`<${Give} />`, active: b => html`<${Active} date=${isDate(b)} />`, totals: b => html`<${Totals} key=${b} kind=${b} />`, caffeine: b => html`<${Caffeine} key=${b} date=${isDate(b)} />`, goals: () => html`<${Goals} />`,
  days: () => html`<${TrainDays} />`, timing: b => html`<${Timing} key=${b} id=${b} />`, runs: (b, c) => html`<${Runs} sort=${b} k=${c} />`, run: () => html`<${RunHome} />`, coached: b => html`<${Coached} key=${b} id=${b} />`, runplan: b => html`<${RunPlanner} key=${b} goal=${b} />`, quick: () => html`<${Quick} />`, together: () => html`<${Together} />`, pair: b => html`<${Pair} key=${b} id=${b} />`, split: b => html`<${Split} key=${b} id=${b} />`, batch: id => id ? html`<${Batch} id=${id} key=${id} />` : html`<${BatchList} />`, pot: id => html`<${Pot} id=${id} key=${id} />`, pool: (b, c, d) => html`<${Pool} key=${b + c + d} id=${b} w=${+c} d=${+d} />`, coach: () => html`<${Coach} />`, checkin: () => html`<${CheckIn} />`, years: b => html`<${Years} k=${b} />`, clock: b => html`<${Clock} date=${isDate(b)} />`, landscape: b => html`<${Landscape} y=${b} />`, story: () => html`<${Story} />`, good: () => html`<${GoodDays} />`, recover: b => html`<${Recover} key=${b} id=${b} />`, recovery: () => html`<${Recovery} />`, recovering: () => html`<${Recovering} />`, life: b => html`<${Life} key=${b} kind=${b} />`, calm: () => html`<${Calm} />`, heat: b => html`<${Heat} key=${b} kind=${b} />`, resume: () => html`<${ResumeNow} />`, programmes: b => html`<${Programmes} key=${b} tag=${b} />`, programme: (b, c, d) => html`<${Programme} key=${b} id=${b} days=${c} place=${d} />`, classes: b => html`<${Classes} key=${b} kind=${b} />`, class: b => html`<${ClassPage} key=${b} id=${b} />`, live: () => html`<${Live} />`, challenges: () => html`<${Challenges} />`, challenge: b => html`<${Challenge} key=${b} id=${b} />`, find: () => html`<${Finder} />`, photos: () => html`<${Photos} />`, week: b => html`<${Week} key=${b} date=${isDate(b)} />`, cycle: () => html`<${Cycle} />`, classmake: (b, c) => html`<${ClassMaker} key=${b + c} id=${b} from=${c} />`, goal: (b, c) => html`<${GoalSetup} key=${b} kind=${b} id=${c} />`, running: () => html`<${Running} />`, record: () => html`<${Record} />`, sims: b => html`<${Sims} key=${b} id=${b} />`, event: b => html`<${EventSetup} key=${b} id=${b} />`, race: b => html`<${RaceTool} key=${b} pid=${b} />`, racing: () => html`<${Racing} />`,
  ideas: (b, c) => html`<${Ideas} key=${b + c} date=${isDate(b)} meal=${c} />`, fridge: () => html`<${Fridge} />`, make: b => html`<${Maker} key=${b} id=${b} />`, dish: (b, c, d) => html`<${Mine} key=${b} id=${b} date=${isDate(c)} meal=${d} />`, cook: (b, c, d) => html`<${Cook} key=${b} id=${b} x=${c} people=${d} />`,
  snap: (b, c) => html`<${Snap} date=${isDate(b)} meal=${c} />`, sleep: b => html`<${Sleep} date=${isDate(b)} />`, devices: () => html`<${Devices} />`, connections: () => html`<${Connections} />`, body: b => html`<${BodyPage} key=${b} open=${b} />`, ready: b => html`<${Ready} date=${isDate(b)} />`, trends: () => html`<${Trends} />`, year: b => html`<${Year} key=${b} y=${b} />`, month: b => html`<${MonthStory} m=${b} />`,
  plan: (b, c, d) => b === 'new' ? html`<${PlanSetup} />` : html`<${Plan} key=${b} id=${b} w=${c} d=${d} />`, food: b => html`<${Food} date=${isDate(b)} />`, add: (b, c) => html`<${AddFood} key=${b + c} date=${isDate(b)} meal=${c} />`, eat: b => html`<${EatPlan} edit=${b === 'setup'} />`, scan: () => html`<${Food} scan />`, recipe: (b, c, d, e) => html`<${Recipe} key=${b} id=${b} g=${c} date=${isDate(d)} meal=${e} />`, wellbeing: b => html`<${Wellbeing} date=${isDate(b)} />`, review: b => html`<${Review} date=${isDate(b)} />`,
};
/** In place of a page that hit a fault. What is logged is saved as it is typed, so nothing is lost by opening it again. */
const stopped = again => html`<main class="pad"><div class="empty"><h2>This page stopped working</h2><p>What you have logged is safe. Open the page again to carry on.</p><button class="btn primary" onClick=${again}>Open it again</button></div></main>`;
/* Sheets and messages are drawn apart from the pages, in #over. An open dialog that is moved in the page drops behind whatever is on it. */
function App() {
  useStore(); const r = useRoute(), [a, ...rest] = r.split('/').map(decodeURIComponent), p = S.profile;
  useEffect(() => { document.documentElement.dataset.accent = p?.accent || 'yellow'; accentIs(getComputedStyle(document.documentElement).getPropertyValue('--ac').trim()); }, [p?.accent]); useEffect(() => { if (p) globalThis.ledgerLook?.(p); }, [p?.mode, p?.text]); useEffect(() => { document.documentElement.dataset.area = OWN[a] || a || 'today'; }, [a]); useEffect(() => { const f = () => { const d = new Date(), s = skyAt(d.getHours() + d.getMinutes() / 60), t = document.documentElement.style; t.setProperty('--sky', s.col); t.setProperty('--sx', s.x + '%'); }; f(); const t = setInterval(f, 3e5); document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); }; }, []);
  if (!S.ready) return null;
  if (!p || p.setup != null) return html`<${Guard} at=${p?.setup} or=${stopped}><${Welcome} /></${Guard}>`;
  const live = a === 'workout' && !rest[0], solo = live && !!S.active && demo || a === 'guided' || a === 'edit' || a === 'done' || a === 'year' || a === 'month' || a === 'calm' || a === 'cook' || a === 'running' || (a === 'record' && S.gps && !S.gps.guide) || a === 'racing' || a === 'recovering' || a === 'live', view = (PAGES[a] || PAGES.today)(...rest);
  const on = live ? 'work' : OWN[a] || a, open = live && !!S.active, work = hasWorkout() || live;
  return html`<${Watch} /><${HeatWatch} /><${RunWatch} /><${ClassWatch} /><${BeatWatch} /><${GpsWatch} /><${GoalWatch} /><${Guard} at=${r} or=${stopped}>${view}</${Guard}>${!solo && html`<div class=${'dock' + (open ? ' under' : '')}>${(a === 'today' || a === 'settings' || !PAGES[a]) && html`<${UpdateBar} />`}${!open && html`<${MiniBar} /><${RunBar} /><${RecBar} /><${RaceBar} /><${ClassBar} /><${HeatBar} />`}${open ? '' : demo ? html`<${TourCard} key="tour" r=${r} />` : html`<${FirstTime} key=${'first-' + a} a=${a} />`}<nav aria-label="Main" class=${work ? 'six' : ''}>${TABS.map(([k, t, i]) => html`${k === 'food' && work && html`<${WorkTab} on=${live} />`}<a href=${'#/' + k} aria-current=${on === k ? 'page' : undefined} onClick=${e => { if (r === k) { e.preventDefault(); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }}><${Icon} n=${i} /><span>${t}</span></a>`)}</nav></div>`}${solo && demo && html`<div class="dock"><${TourCard} key="tour" r=${r} /></div>`}`;
}
/** Stays put until it is pressed, so nobody has to catch a message as it goes by. */
function UpdateBar() { const [on, set] = useState(canUpdate()); useEffect(() => { const f = () => set(true); addEventListener('ledger-new', f); return () => removeEventListener('ledger-new', f); }, []); return on ? html`<button class="minibar upbar" onClick=${useUpdate}><${Icon} n="repeat" /><span class="grow">A new version is ready</span><b>Update</b></button>` : null; }
/** The first time a new version opens, say so. */
function welcomeBack() { const was = S.profile?.ver; if (!S.profile || S.profile.setup != null || was === VERSION) return; saveProfile({ ver: VERSION }); if (was || S.workouts.length) toast(`Ledger is now version ${VERSION}.`, { action: 'What’s new', run: () => go('settings/about/new'), ms: 5000, up: true }); }
init().then(() => { const o = S.active && !leftOpen() && !demo ? null : S.profile?.open; if (!location.hash && S.active && !leftOpen() && !demo && S.profile?.setup == null) history.replaceState(history.state, '', S.active.guide && !S.active.duo ? '#/guided' : '#/workout'); if (!location.hash && o && TABS.some(t => t[0] === o)) history.replaceState(history.state, '', '#/' + o); render(html`<${App} />`, document.getElementById('app')); const over = document.body.appendChild(document.createElement('div')); over.id = 'over'; render(html`<${SheetHost} /><${ToastHost} />`, over); }).then(() => { subscribe(syncPhone); drain(); syncPhone(); takeShared(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { drain(); syncPhone(); takeShared(); } }); listen(); follow(); keepCopies(); welcomeBack(); return autoSync(); }).catch(e => { console.error(e); document.getElementById('app').innerHTML = '<div class="empty"><h2>Ledger could not open its storage</h2><p>Private browsing blocks it. Open Ledger in a normal window, or restart your phone if it is low on space.</p></div>'; });
// Some hosts, claude.ai among them, run pages in a frame where this is refused. The app works without it.
if (!globalThis.claude && !globalThis.LedgerNative) try { if ('serviceWorker' in navigator) offline(); } catch {}
function offline() {
  watchNew(() => {}).catch(() => {});
  // Once the app is up, fetch the big files (diagrams, food lists, scanner) so they work with no signal.
  navigator.serviceWorker.ready.then(reg => setTimeout(() => { if (!navigator.connection?.saveData) reg.active?.postMessage('warm'); }, 4000));
}
