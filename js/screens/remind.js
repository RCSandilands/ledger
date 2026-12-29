// Reminders and the home-screen widget. Only the Android app can do these, so nothing shows in a browser.
import { html, useState, useStore, Icon, Sec, Seg, Toggle, toast } from '../ui/kit.js';
import { S, ex, saveProfile } from '../lib/store.js';
import { onLock } from '../lib/session.js';
import { setText } from '../lib/stats.js';
import { native } from '../lib/native.js';
import { today } from '../lib/dates.js';
import { reminders } from '../lib/week.js';
import { auto, covered } from '../lib/safe.js';
import { widgetText, takeTaps, takeRuns } from './widgets.js';
import { workoutTitle } from './common.js';
import { sessions, timed, NOTE } from '../lib/calendar.js';
/** Takes in what was tapped on widgets or the watch. They wait for an answer, so one is sent even if nothing changed. */
export const drain = () => { if (takeTaps()) sentG = ''; takeRuns(); };
if (native) globalThis.ledgerTapped = () => { drain(); syncPhone(); };
let sentW = '', sent = '', sentG = '', sentC = '', calT, timer;
const calOf = p => ({ time: '18:00', remind: 30, weeks: 8, ...p?.cal });
/** Called after any change. Hands the phone the next fortnight of reminders, and what the widget should say. */
export function syncPhone() {
  // The lock screen has to keep up with each set, so this one does not wait.
  if (native?.work && S.ready) { const o = S.profile?.wkNote === false ? null : onLock(S.active, S.rest, id => ex(id).name, setText), t = JSON.stringify(o); if (t !== sentW) { sentW = t; native.work(o); } }
  if (native?.cal && S.ready && S.profile?.cal?.on) { clearTimeout(calT); calT = setTimeout(() => { try { const c = calOf(S.profile), l = timed(sessions(S, today(), c.weeks, workoutTitle), c.time).map(x => ({ id: x.id, name: x.name, s: x.s, e: x.e, day: x.day, note: NOTE, remind: x.day ? 0 : c.remind })), t = JSON.stringify(l); if (t !== sentC) { sentC = t; native.cal(l).catch(e => { sentC = ''; console.error('Calendar', e); }); } } catch (e) { console.error(e); } }, 1200); } else sentC = '';
  if (!native?.remind || !S.ready || !S.profile) return; clearTimeout(timer);
  timer = setTimeout(async () => { try { drain(); const now = today(), r = JSON.stringify(reminders(S, now, Date.now(), workoutTitle, covered(auto))), g = await widgetText(); if (r !== sent) native.remind(sent = r); if (g !== sentG) native.glance(sentG = g); } catch (e) { console.error(e); } }, 800);
}
/** The workout clock and rest countdown outside Ledger. On from the start, once the phone allows notifications. */
export function LockToggle() {
  useStore(); const [n, set] = useState(0), can = !!native?.canNote?.(); if (!native?.work) return null; const on = S.profile.wkNote !== false && can;
  return html`<${Toggle} key=${n + String(on)} label="Workout timer on your lock screen" sub="The clock, your next set and the rest countdown, with buttons to log a set or skip the rest" on=${on} onChange=${async v => { if (v && !await askNote()) return set(n + 1); saveProfile({ wkNote: v }); set(n + 1); }} />`;
}
const askNote = async () => { const ok = await native.askNotify().catch(() => false); if (!ok) toast('Notifications are off for Ledger. Turn them on in your phone’s settings, then try again.', { ms: 7000 }); return ok; };
/** Offered in the first workout, when the phone has not been asked yet. */
export function LockCard() {
  const [n, set] = useState(0); if (!native?.work || S.profile.wkNote === false || S.profile.lockAsk === false || native.canNote?.()) return null;
  return html`<div class="lockc" key=${n}><${Icon} n="lock" s="24" /><span class="grow"><b>See your timer on the lock screen</b><small>Log sets and skip rests without unlocking your phone.</small></span><div><button class="btn sm primary" onClick=${async () => { if (await askNote()) toast('Your timer will show when you lock your phone'); else saveProfile({ lockAsk: false }); set(n + 1); }}>Turn on</button><button class="btn sm ghost" onClick=${() => saveProfile({ lockAsk: false })}>Not now</button></div></div>`;
}
const ROWS = [['train', 'Training days', 'Names the session, only when one is planned', '17:30'], ['food', 'Food diary', 'Skipped once you have logged something', '20:30'], ['weigh', 'Weigh in', 'Once a week', '08:00'], ['bed', 'Wind down', 'Before bed', '22:00'], ['check', 'Weekly check-in', 'On Sundays', '18:30'], ['backup', 'Save a backup', 'Only when one is due, and not while your phone saves copies by itself', '19:00']];
const Bare = ({ children }) => html`<div>${children}</div>`;
export function Reminders({ bare }) {
  useStore(); const [no, setNo] = useState(0); if (!native?.remind) return null; const r = S.profile.remind || {}, up = async (k, v) => { if (v && !await native.askNotify().catch(() => false)) return setNo(n => n + 1), toast('Notifications are off for Ledger. Turn them on in your phone’s settings, then try again.', { ms: 7000 }); saveProfile({ remind: { ...S.profile.remind, [k]: v || null } }); };
  const W = bare ? Bare : Sec; return html`<${W} title="Reminders">${ROWS.map(([k, t, s, d]) => html`<${Toggle} key=${k + !!r[k] + no} label=${t} sub=${s} on=${!!r[k]} onChange=${on => up(k, on && d)} />${r[k] && html`<div class="row sub"><label class="grow" for=${'rt' + k}>Time</label><input id=${'rt' + k} type="time" value=${r[k]} onChange=${e => e.target.value && up(k, e.target.value)} /></div>`}${k === 'weigh' && r.weigh && html`<div class="pad-x"><${Seg} label="Day" value=${r.weighDay ?? 0} options=${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x, i) => [i, x])} onChange=${v => saveProfile({ remind: { ...S.profile.remind, weighDay: v } })} /></div>`}`)}
    <${Toggle} key=${'water' + !!r.water + no} label="Water" sub="At 11, 2 and 5, until you reach your goal" on=${!!r.water} onChange=${on => up('water', on)} />
    <p class="note pad-x">Reminders stop by themselves if you do not open Ledger for two weeks.</p></${W}>`;
}
