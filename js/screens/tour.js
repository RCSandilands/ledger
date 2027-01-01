// The guided tour: a card that walks through the real screens, running on a made-up log.
import { html, useState, useEffect, Icon, Sec, closeAll, openSheet, closeSheet, toast, route } from '../ui/kit.js';
import { S, startWorkout, discardActive, settled, uid } from '../lib/store.js';
import { demo, stepWas, whole, keepStep, startTour, endTour } from '../lib/demo.js';
import { usePoint } from '../ui/spot.js';
import { TipsLine } from './first.js';
import { midway } from '../lib/sample.js';
const hyrox = 'pair/tour-plan', lastRun = () => S.workouts.find(w => w.track)?.id;
/** [chapter, page, what to point at, title, words]. A pointer in quotes is a heading; anything else is a selector. */
export const FULL = [
  ['Today', 'today', null, 'Have a look round', 'This is the real app with a made-up log. Tap, scroll and try whatever you like. None of it is saved, and nothing of yours is touched.'],
  ['Today', 'today', '.hero', 'What you have trained', 'Brighter muscles have had more sets this week. Tap one to see its history, or press Rested to see what is ready to go again.'],
  ['Today', 'today', '"Food', 'The day at a glance', 'Food, sleep, your body and your rings each have a place on Today. You choose which parts show, and in what order.'],
  ['Today', 'today', '.gobar', 'One bar for everything', 'Type “bench” or “dark mode” and it finds the page. It takes whole sentences too, so press the microphone on your keyboard and just talk.'],
  ['Today', 'search', '.trys', 'Say it, or ask it', '“Slept 7 hours and ran 5k” saves both. “How far did I run last month?” gets a figure, a chart and what to ask next. Tap an example to try it.'],
  ['Train', 'train', '.evnext, .card', 'Your next session', 'Whatever plan you follow, the next session waits here with the weights worked out. This one is for a Hyrox race.'],
  ['Train', 'workout', '.ent:not(.foldw)', 'Logging a workout', 'Set the weight and reps, then log it with one tap. Your rest counts down by itself and the next exercise opens when you finish. Add, reorder, or see how it is going from the bar at the bottom.', 'lift'],
  ['Train', 'exercise/barbell%20squat', '.demo', 'See how each move is done', 'More than 300 exercises move like this, with pointers on form. Drag the figure to turn it.'],
  ['Train', 'days', null, 'Your days, your times', 'Say which mornings or evenings you train. Your plan, your calendar and your reminders follow.'],
  ['Train', 'quick', null, 'No plan today?', 'Say how long you have and what kit is around. Ledger builds a session from whatever is rested.'],
  ['Train', 'programmes', null, 'Programmes and events', 'Strength, muscle, running, kettlebells and more, plus countdown plans for races and big days out.'],
  ['Train', 'classes', null, 'Classes to follow', 'Short sessions at home, with each move shown and timed for you.'],
  ['Train', () => 'workout/' + lastRun(), '.route, .rmap, .track', 'Runs, rides and walks', 'Record with your phone, or bring them in from a watch. You get the map, your splits and the hills.'],
  ['Train', 'run', null, 'A running coach', 'Your next run, the pace to hold, your week and where your times are heading. Build a plan, or pick a coached run.'],
  ['Train', 'runs', '"Your best times', 'Your 5K, 10K and more', 'Your quickest time at every distance, found inside any run you have recorded, and what to expect on a good day now.'],
  ['Train', 'week', null, 'Your week, laid out', 'Training, meals and notes day by day. On a lifting plan, a coach also looks back each week and suggests small changes for you to accept or not.'],
  ['Recover', 'recover', null, 'Coming back from injury or birth', 'Step-by-step plans for common injuries and for after a baby. You move on when your body is ready, not by the calendar.'],
  ['Together', 'together', null, 'Train with someone', 'Take turns on one phone, or put the same plan on two.'],
  ['Together', hyrox, '.ptop', 'Watch it add up', 'Here are both halves of a shared plan: sessions each, how many you did side by side, and the kilometres between you.'],
  ['Together', 'split/tour-plan', '.pst', 'Share out the work', 'For Hyrox doubles, slide each station towards whoever is stronger at it. Your sessions and race timer follow what you agree.'],
  ['Food', 'food', '.bal, .balb', 'Your food diary', 'Meals, energy and nutrients for the day. If numbers do not suit you, calories can be switched off.'],
  ['Food', () => 'add/' + new Date().toLocaleDateString('sv') + '/d', null, 'Adding food', 'Search UK supermarket foods, scan a barcode, or photograph a label or recipe.'],
  ['Food', 'recipes', null, 'Recipes and meal plans', 'Cook from the recipe book, plan a week of meals and get the shopping list in supermarket order.'],
  ['Food', 'chefs', null, 'The chefs’ shelf', 'Search well-known cooks and their books in one place. Each recipe opens on its own website.'],
  ['Food', 'shopping', null, 'A list for your supermarket', 'It fills in from your meals. Pick a shop to see roughly what the whole list costs there, and at the others.'],
  ['Food', 'budget', null, 'What food costs', 'Set a weekly amount, read receipts, and see roughly what each recipe and your shopping list will come to.'],
  ['Wellbeing', 'wellbeing', null, 'Beyond the gym', 'Water, sleep, steps and mood take a few taps. There are breathing exercises and a period log too, if you want them.'],
  ['Wellbeing', 'health', null, 'Four scores, one page', 'Sleep, energy, training and body side by side. Tap one to see what moved it.'],
  ['Wellbeing', 'sleep', null, 'Sleep and heart', 'Your nights, resting heart rate and how they move over the weeks.'],
  ['Wellbeing', 'caffeine', null, 'When coffee wears off', 'What is likely still in you now and at bedtime. Tap a drink to see what one more would do, before you have it.'],
  ['Wellbeing', 'heat', null, 'Saunas, steam and cold', 'Time a sauna, steam room or cold plunge, round by round, with what to do before and after.'],
  ['Wellbeing', 'ready', null, 'How ready are you?', 'Sleep, heart and recent training in one score, with the reasons behind it.'],
  ['Wellbeing', 'checkin', null, 'A check-in once a week', 'Training, food, sleep and weight on one screen, and one small change to take into the next week.'],
  ['Wellbeing', 'connections', null, 'Connect your watch and apps', 'Samsung, Google, Garmin, Apple and Oura data can come in, some of it by itself and some from a file.'],
  ['Wellbeing', 'years', null, 'Every year you have', 'Sleep, steps, heart and weight for as long as you have been wearing a watch, side by side.'],
  ['Summary', 'progress', null, 'Everything on one page', 'Training, steps, sleep, food, body and heart together, for a week, a month, a year or all of it. Slide across the chart to read any day.'],
  ['Summary', 'progress/strength', null, 'Your strength over time', 'Follow each lift, your best sets and where you are heading.'],
  ['Summary', 'goals', null, 'Something to aim at', 'A lift, a distance, a weight or a habit, drawn as a path with where you are on it. It fills in from what you log.'],
  ['Make it yours', 'settings/look', null, 'Light, dark or black', 'Pick how Ledger looks, the size of the text and your plate colour. Try one now.'],
  ['Make it yours', 'settings/today', null, 'Your own Today', 'Four layouts, from everything at once to only what matters right now. Choose what shows and what does not.'],
  ['Make it yours', 'settings/widgets', null, 'On your home screen and wrist', 'Widgets, a rest timer on the lock screen and an app for Galaxy watches, all with the steps to set them up. These need the Android app.'],
  ['Make it yours', 'settings/data', null, 'Keep your log safe', 'Everything lives on your phone, with no account. Save a backup now and then so a lost phone is not a lost log.'],
  ['Make it yours', 'help', null, 'If you get stuck', 'The help guide answers most questions in a few steps, and takes you to the right place. It is in Settings, and in search. That is the tour.'],
];
/** The five that matter on day one. The rest is explained as each page is opened. */
export const SHORT = [
  ['Today', 'today', null, 'Have a look round', 'This is the real app with a made-up log. Tap, scroll and try whatever you like. None of it is saved, and nothing of yours is touched.'],
  ['Train', 'train', '.evnext, .card', 'Your next session', 'Whatever plan you follow, the next session waits here with the weights worked out.'],
  ['Train', 'workout', '.ent:not(.foldw)', 'Logging a workout', 'Set the weight and reps, then log it with one tap. Your rest counts down by itself, and you can add or swap exercises from the bar at the bottom.', 'lift'],
  ['Food', 'food', '.logbar', 'Your food diary', 'Type what you ate, scan a barcode or search. If numbers do not suit you, calories can be switched off.'],
  ['Today', 'today', '.gobar', 'Find, log or ask from here', 'Type or say “slept 7 hours”, “bench 80 for 5” or “how far did I run last month?”. The rest of Ledger explains itself the first time you open each page.'],
];
const STOPS = whole ? FULL : SHORT;
const pageOf = s => typeof s[1] === 'function' ? s[1]() : s[1], same = (a, b) => decodeURIComponent(a) === decodeURIComponent(b);
/** Offered from Welcome, Settings and search. */
export const beginTour = async all => { await settled(); if (!startTour(0, all === true)) toast('This browser will not keep the tour open. Try it in a normal window, not a private one.', { ms: 7000 }); };
export const openTour = () => openSheet(() => html`<div class="pad"><h2>Take the tour</h2><p class="mut">Real screens, running on a made-up log. Leave whenever you like. Your own log is untouched.</p><div class="stack mt"><button class="btn primary xl" onClick=${() => closeSheet(() => beginTour())}>Quick tour, ${SHORT.length} stops</button><button class="btn" onClick=${() => closeSheet(() => beginTour(true))}>See everything, ${FULL.length} stops</button><button class="btn ghost" onClick=${() => closeSheet()}>Not now</button></div></div>`, { label: 'Take the tour' });
let at = Math.min(stepWas, STOPS.length - 1);
export function TourCard({ r }) {
  const [n, set] = useState(at), [small, setSmall] = useState(false), s = STOPS[n], here = same(r, pageOf(s)), last = n === STOPS.length - 1;
  const show = k => { at = k; set(k); keepStep(k); setSmall(false); };
  // A session half done is laid out for the one stop that needs it.
  useEffect(() => { if (s[5] === 'lift') { if (!S.active) startWorkout(midway(uid), 'Squat and press'); } else if (S.active) discardActive(); closeAll(() => { if (!same(route(), pageOf(STOPS[n]))) location.hash = '#/' + pageOf(STOPS[n]); }); }, [n]);
  usePoint(s[2], here, [n, here]);
  useEffect(() => { document.documentElement.classList.add('touring'); return () => document.documentElement.classList.remove('touring'); });
  // The bars at the foot of a workout sit above this card, never on it.
  useEffect(() => { const d = document.querySelector('.dock'); if (!d) return; const f = () => document.documentElement.style.setProperty('--dockh', d.offsetHeight + 'px'), o = new ResizeObserver(f); f(); o.observe(d); return () => o.disconnect(); }, []);
  const list = () => openSheet(() => html`<div class="pad"><h2>Stops on the tour</h2><div class="tstops">${STOPS.map((x, i) => html`${(!i || STOPS[i - 1][0] !== x[0]) && html`<h3>${x[0]}</h3>`}<button aria-current=${i === n ? 'step' : undefined} onClick=${() => closeSheet(() => show(i))}><span>${x[3]}</span>${i === n && html`<small>You are here</small>`}</button>`)}</div>${!whole && html`<button class="btn mt" onClick=${() => startTour(0, true)}>See everything instead, ${FULL.length} stops</button>`}<button class="btn mt" onClick=${endTour}>Leave the tour</button></div>`, { label: 'Stops on the tour' });
  if (small) return html`<div class="tour mini"><button class="grow" onClick=${() => setSmall(false)}><${Icon} n="up" s="20" /><span><b>Tour, stop ${n + 1} of ${STOPS.length}</b><small>Made-up log. Nothing is saved</small></span></button><button class="link" onClick=${endTour}>Leave</button></div>`;
  return html`<section class="tour" aria-label="Guided tour"><i class="tbar" aria-hidden="true"><u style=${`width:${(n + 1) / STOPS.length * 100}%`}></u></i><div class="t-top"><button class="t-ch" onClick=${list}><${Icon} n="list" s="18" />${s[0]}, ${n + 1} of ${STOPS.length}</button><button class="iconbtn" aria-label="Tuck the tour away and explore" onClick=${() => setSmall(true)}><${Icon} n="down" s="20" /></button><button class="iconbtn" aria-label="Leave the tour" onClick=${endTour}><${Icon} n="x" s="20" /></button></div>
    <div aria-live="polite"><h2>${s[3]}</h2><p>${s[4]}</p></div>
    <div class="t-go">${n > 0 && html`<button class="btn" onClick=${() => show(n - 1)}>Back</button>`}${here ? html`<button class="btn primary" onClick=${() => last ? endTour() : show(n + 1)}>${last ? 'Go to my log' : n ? 'Next' : 'Start the tour'}</button>` : html`<button class="btn" onClick=${() => closeAll(() => { location.hash = '#/' + pageOf(s); })}>Back to this stop</button><button class="btn primary" onClick=${() => last ? endTour() : show(n + 1)}>${last ? 'Go to my log' : 'Next'}</button>`}</div></section>`;
}
/** A line in About. */
export const TourLine = () => html`<${Sec} title="Guided tour"><div class="pad-x"><p class="note flush">The real app on a made-up log. The quick one takes a minute.</p><div class="stack">${demo ? html`<button class="btn" onClick=${endTour}><${Icon} n="x" s="20" />Leave the tour</button>` : html`<button class="btn" onClick=${() => beginTour()}><${Icon} n="play" s="20" />Quick tour, ${SHORT.length} stops</button><button class="btn" onClick=${() => beginTour(true)}>See everything, ${FULL.length} stops</button>`}</div></div>${!demo && html`<${TipsLine} />`}</${Sec}>`;
