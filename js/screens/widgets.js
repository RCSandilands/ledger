// Widgets on the phone's home screen, and Ledger on a Galaxy Watch. Both belong to the Android app.
import { html, useState, useEffect, Icon, Sec, toast } from '../ui/kit.js';
import { S, exMap, saveProfile, setDay } from '../lib/store.js';
import { native } from '../lib/native.js';
import { today, addDays } from '../lib/dates.js';
import { widgets, taps } from '../lib/widget.js';
import { muscleSets } from '../lib/stats.js';
import { MUSCLES } from '../lib/muscles.js';
import { targetFor } from './daytarget.js';
import { workoutTitle } from './common.js';
import { paintMap } from './share.js';
let map = '', mapKey = '';
/** What to send now, as text. The body map is only drawn again when it would look different. */
export async function widgetText() {
  const now = today(), css = getComputedStyle(document.documentElement), accent = css.getPropertyValue('--ac').trim(), light = document.documentElement.dataset.mode === 'light', ms = muscleSets(S.workouts, exMap(), addDays(now, -6), now), top = Object.entries(ms).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => MUSCLES[k]);
  const key = JSON.stringify([ms, accent, light, S.profile.figure]); if (key !== mapKey) { map = top.length ? await paintMap(ms) : ''; mapKey = key; }
  return JSON.stringify({ ...widgets(S, now, { title: workoutTitle, target: targetFor(now), accent, light, muscles: top }), pics: { map } });
}
/** Brings in water and habits tapped while Ledger was closed. */
export function takeTaps() {
  if (!native?.pending || !S.ready || !S.profile) return false; let l; try { l = JSON.parse(native.pending() || '[]'); } catch { return false; } if (!l.length) return false;
  const { water, ticks } = taps(l, today()); for (const [d, ml] of water) setDay(d, { water: (S.days[d]?.water || 0) + ml });
  const r = S.profile.challenge; if (r && ticks.length) { const all = { ...r.ticks }; for (const [d, h, on] of ticks) all[d] = { ...all[d], [h]: on }; saveProfile({ challenge: { ...r, ticks: all } }); }
  return true;
}
export const KINDS = [['today', 'Today', 'Your session, water and steps', 'today'], ['next', 'Next session', 'What it is and when, with a start button', 'dumbbell'], ['rings', 'Rings', 'Training, water, steps, protein and sleep', 'heart'], ['week', 'Your week', 'Which days you trained, and your streak', 'cal'], ['food', 'Food', 'What is left today, with protein, carbs and fat', 'food'], ['water', 'Water', 'Add a glass without opening Ledger', 'drop'], ['sleep', 'Sleep', 'Last night and its stages', 'moon'], ['body', 'Your body', 'Weight, fat and muscle from your last scan', 'scale'], ['steps', 'Steps', 'How far you are today', 'shoe'], ['muscles', 'Muscles', 'A map of what you trained this week', 'user'], ['habits', 'Habits', 'Tick off your challenge habits', 'check'], ['quick', 'Quick buttons', 'Workout, scan, food and run', 'plus']];
const pin = (k, t) => { if (!native.pin(k)) toast('Your home screen does not take widgets this way. Hold a blank part of it and choose Widgets, then Ledger.', { ms: 8000 }); else toast(`Choose where to put ${t}`); };
export const WidgetList = () => !native?.pin ? html`<div class="pad"><p>${/iPhone|iPad/.test(navigator.userAgent) ? 'Apple only allows widgets from apps in the App Store, so Ledger on an iPhone cannot have them.' : 'Widgets need the Ledger app for Android. The web page cannot put anything on your home screen.'}</p><p class="mut">Everything they show is on Today.</p></div>`
  : html`<div class="blk widg">${KINDS.map(([k, t, s, i]) => html`<div><span class="shelf-i"><${Icon} n=${i} s="22" /></span><span class="grow"><b>${t}</b><small>${s}</small></span><button class="btn sm" aria-label=${`Add the ${t} widget`} onClick=${() => pin(k, t)}>Add</button></div>`)}</div><p class="note pad-x mt">Hold a widget after adding it to change its size. Most show more as they get bigger.</p>`;
/** Ledger on a Galaxy Watch: whether it is there, and how to put it there. */
export function WatchApp() {
  const [w, set] = useState(null); useEffect(() => { if (!native?.watch) return; let on = true; native.watch().then(x => on && set(x), () => on && set({ node: false })); return () => { on = false; }; }, []); if (!native?.watch) return null;
  return html`<${Sec} title="On your Galaxy Watch"><div class="pad-x"><p>${!w ? 'Looking for your watch.' : w.app ? `Ledger is on ${w.name || 'your watch'}. Hold the watch face to add a tile or a complication.` : w.node ? `${w.name || 'Your watch'} is connected, but Ledger is not on it yet.` : 'No watch found. Check that it is connected in the Galaxy Wearable app.'}</p>${w && !w.app && html`<p class="mut">The watch app is a separate file, Ledger Watch, because it does not come from the Play Store. The steps to put it on are in the message it came with.</p>`}</div></${Sec}>`;
}
