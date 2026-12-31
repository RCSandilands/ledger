// Tips for the first time someone opens an area: two or three, on the real page, with their own log.
import { html, useState, useEffect, Icon, Sec, Toggle, toast } from '../ui/kit.js';
import { S, saveProfile } from '../lib/store.js';
import { usePoint } from '../ui/spot.js';
/** page: [[what to point at, title, words]]. Kept to things the short tour leaves out. */
export const TIPS = {
  train: [['.areas', 'Everything about training', 'Programmes, classes, the exercise library and your history are one tap away up here.'], ['.shelf', 'More ways to train', 'Challenges, training with someone, and plans for coming back from an injury or a baby.']],
  food: [['.logbar', 'Three ways to log', 'Type it as you would say it, scan a barcode, or search UK supermarket foods.'], ['.areas', 'Plan, cook and shop', 'An eating plan, the recipe book, your shopping list and a weekly budget live here.']],
  goals: [[null, 'Set one and carry on', 'Goals fill in from what you log anyway. If the date slips, give it longer. Nothing is lost.']],
  caffeine: [[null, 'See it before you drink it', 'Tap a drink to see what it would leave at bedtime, then decide whether to add it.']],
  wellbeing: [['.wells', 'A few taps a day', 'Water, sleep, steps and mood. Fill in only what you care about.'], ['.pins', 'Your shortcuts', 'Saunas, breathing, sleep, or whatever you open most. Tap Change to choose. The All button at the top has everything else.']],
  progress: [[null, 'Charts that answer back', 'Most of them respond when you touch or slide along them. They fill in as you log.']],
  recipes: [[null, 'Find something to cook', 'Pick a collection, or filter by time, diet and price. Star the ones you like and rate them after cooking.']],
  budget: [[null, 'What food costs', 'Set a weekly amount. Add what you spend by hand or photograph the receipt.']],
  eat: [[null, 'A week of meals', 'Ledger fills the week around your targets. Swap any meal, and the shopping list follows.']],
  programmes: [[null, 'Pick a plan', 'Every plan sets your weights from what you have lifted. Not sure? Find my plan asks a few questions.']],
  exercise: [['.demo', 'See how it is done', 'Drag the figure to turn it. Your history and best sets for this move are further down.']],
  classes: [[null, 'Follow along at home', 'Short sessions with each move shown and timed. You can make your own too.']],
  quick: [[null, 'No plan today?', 'Say how long you have and what kit is around. You get a session from whatever is rested.']],
  week: [[null, 'Your week, laid out', 'Tap a day to add a note, or a session to move it.']],
  sleep: [[null, 'Your nights', 'Bring them in from a watch or ring under Connections, or add them by hand.']],
  ready: [[null, 'How ready are you?', 'Built from sleep, heart and recent training. It needs a week or two to learn your usual.']],
  body: [[null, 'More than weight', 'Fat and muscle from a watch, smart scales or by hand, each shown as a trend.']],
  together: [[null, 'Train with someone', 'Take turns on one phone, or put the same plan on two and compare.']],
  recover: [[null, 'Step by step', 'You move on when your body is ready, not by the calendar.']],
  connections: [[null, 'Bring in what you already have', 'Samsung, Google, Garmin, Apple and Oura. Some come in by themselves, some from a file.']],
  heat: [[null, 'Time it, round by round', 'Pick a sauna, steam room or cold plunge and start the timer. Keep your phone outside, as heat damages it.']],
  runs: [[null, 'Best times, found for you', 'Your quickest 5K counts even if it was the middle of a longer run.']],
  chefs: [[null, 'Search every cook at once', 'Type a dish, a cook or a book. Recipes open on their own website.']],
  shopping: [[null, 'What will it cost?', 'Pick a shop for a rough total. Tap a price to put in what you really pay.']],
  days: [[null, 'Mornings or evenings?', 'Set when you train on each day. Your plan and calendar follow.']],
  record: [[null, 'Before you set off', 'Allow location when asked. It is used only while you record.']],
  devices: [[null, 'More than this month', 'Connect for the latest, then bring in older years from the same page.']],
  checkin: [[null, 'Once a week, two minutes', 'See the week, then take one small change into the next. Today keeps count for you.']],
};
export const wants = (p, a) => p?.hints === true && !!TIPS[a] && !p.met?.[a];
/** One area's tips. Opening the page is what marks it as met, so leaving half way does not bring them back. */
export function FirstTime({ a }) {
  const [l] = useState(() => wants(S.profile, a) ? TIPS[a] : null), [n, set] = useState(0), [on, show] = useState(false), s = l?.[n];
  useEffect(() => { if (!l) return; const t = setTimeout(() => { if (document.querySelector('dialog[open]')) return; show(true); saveProfile({ met: { ...S.profile.met, [a]: 1 } }); }, 700); return () => clearTimeout(t); }, []);
  usePoint(s?.[0], on, [n, on]); if (!on) return null; const last = n === l.length - 1;
  return html`<section class="tour first" aria-label="First time here"><div class="t-top"><span class="t-ch"><${Icon} n="info" s="18" />First time here${l.length > 1 ? `, ${n + 1} of ${l.length}` : ''}</span><button class="iconbtn" aria-label="Close" onClick=${() => show(false)}><${Icon} n="x" s="20" /></button></div><div aria-live="polite"><h2>${s[1]}</h2><p>${s[2]}</p></div>
    <div class="t-go"><button class="btn" onClick=${() => { show(false); saveProfile({ hints: false }); toast('No more tips', { action: 'Undo', run: () => saveProfile({ hints: true }) }); }}>Turn tips off</button><button class="btn primary" onClick=${() => last ? show(false) : set(n + 1)}>${last ? 'Got it' : 'Next'}</button></div></section>`;
}
/** In About, under the tour. */
export const TipsLine = () => { const p = S.profile, n = Object.keys(TIPS).filter(k => p.met?.[k]).length; return html`<${Toggle} key=${'tips' + !!p.hints} label="Tips the first time I open a page" sub=${p.hints ? n ? `${n} of ${Object.keys(TIPS).length} pages seen` : 'One or two short ones, then never again' : 'Off'} on=${!!p.hints} onChange=${hints => saveProfile({ hints })} />${n > 0 && html`<div class="pad-x"><button class="btn mt10" onClick=${() => { const was = p.met; saveProfile({ met: {}, hints: true }); toast('Every page will show its tips once more', { action: 'Undo', run: () => saveProfile({ met: was, hints: p.hints }) }); }}>Show them all again</button></div>`}`; };
