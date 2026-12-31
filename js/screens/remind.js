// Reminders and the home-screen widget. Only the Android app can do these, so nothing shows in a browser.
import { html, useState, useStore, Icon, Sec, Seg, Toggle, Fold, Empty, go, toast } from '../ui/kit.js';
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
import { onLock as heatLock } from '../lib/heat.js';
import { LOCKS } from '../lib/widget.js';
/** Takes in what was tapped on widgets or the watch. They wait for an answer, so one is sent even if nothing changed. */
export const drain = () => { if (takeTaps()) sentG = ''; takeRuns(); };
if (native) globalThis.ledgerTapped = () => { drain(); syncPhone(); };
let sentW = '', sent = '', sentG = '', sentC = '', calT, timer;
const calOf = p => ({ time: '18:00', remind: 30, weeks: 8, ...p?.cal });
/** Called after any change. Hands the phone the next fortnight of reminders, and what the widget should say. */
export function syncPhone() {
  // The lock screen has to keep up with each set, so this one does not wait.
  if (native?.work && S.ready) { const p = S.profile, l = p?.wkNote === false ? null : onLock(S.active, S.rest, id => ex(id).name, setText) || (p?.heatOn ? heatLock(p.heatOn, Date.now()) : null), o = l && { ...l, big: p.lockBig !== false }, t = JSON.stringify(o); if (t !== sentW) { sentW = t; native.work(o); } }
  if (native?.cal && S.ready && S.profile?.cal?.on) { clearTimeout(calT); calT = setTimeout(() => { try { const c = calOf(S.profile), l = timed(sessions(S, today(), c.weeks, workoutTitle), c.time).map(x => ({ id: x.id, name: x.name, s: x.s, e: x.e, day: x.day, note: NOTE, remind: x.day ? 0 : c.remind })), t = JSON.stringify(l); if (t !== sentC) { sentC = t; native.cal(l).catch(e => { sentC = ''; console.error('Calendar', e); }); } } catch (e) { console.error(e); } }, 1200); } else sentC = '';
  if (!native?.remind || !S.ready || !S.profile) return; clearTimeout(timer);
  timer = setTimeout(async () => { try { drain(); const now = today(), r = JSON.stringify(reminders(S, now, Date.now(), workoutTitle, covered(auto))), g = await widgetText(); if (r !== sent) native.remind(sent = r); if (g !== sentG) native.glance(sentG = g); } catch (e) { console.error(e); } }, 800);
}
/** The workout clock and rest countdown outside Ledger. On from the start, once the phone allows notifications. */
export function LockToggle() {
  useStore(); const [n, set] = useState(0), can = !!native?.canNote?.(); if (!native?.work) return null; const on = S.profile.wkNote !== false && can;
  return html`<${Toggle} key=${n + String(on)} label="Workout timer on your lock screen" sub="The clock, your next set and the rest countdown, with buttons to log a set or skip the rest" on=${on} onChange=${async v => { if (v && !await askNote()) return set(n + 1); saveProfile({ wkNote: v }); set(n + 1); }} />`;
}
/** Where phones hide it. Samsung can show small icons only, which leaves out the words and the countdown. */
const Hidden = () => html`<${Fold} title="Can’t see it on your lock screen?" sub="Many Samsung phones show only small icons there"><div class="pad-x"><ol class="method flushm"><li>Open your phone’s Settings and tap Notifications, then Lock screen.</li><li>Under Notification style choose Cards. Icons and Dot leave out the countdown.</li><li>Make sure content is shown, not hidden. It can also be hidden for one app, under Ledger’s own notification settings.</li><li>If Ledger’s icon has a small briefcase, it is in your work profile, and your work may hide what it shows. Put Ledger on the personal side instead.</li></ol>${native?.noteSettings && html`<button class="btn" onClick=${() => native.noteSettings()}>Open Ledger’s notification settings</button>`}</div></${Fold}>`;
/** Everything about the lock screen on one page. */
export function LockPage() {
  useStore(); const [n, set] = useState(0), p = S.profile, d = p.lockDay || {}, show = d.show || ['next', 'water', 'food', 'steps'], on = !!d.on && !!native?.canNote?.();
  return html`<${Sec} title="During a workout"><${LockToggle} /><${Toggle} label="Big countdown when your phone is locked" sub="If you lock your phone with Ledger open, waking it shows a full-screen timer with buttons. Nothing else in Ledger can be opened without unlocking" on=${p.lockBig !== false && p.wkNote !== false} onChange=${v => saveProfile({ lockBig: v, ...(v && { wkNote: true }) })} /><p class="note pad-x">Sauna and cold plunge timers show here too.</p></${Sec}>
    <${Sec} title="The rest of the day"><${Toggle} key=${n + String(on)} label="Today on your lock screen" sub="A quiet notification with the figures you choose. Anyone who sees your phone can read them" on=${on} onChange=${async v => { if (v && !await askNote()) return set(n + 1); saveProfile({ lockDay: { ...d, on: v } }); set(n + 1); }} />
      ${on && html`<div class="pad-x"><div class="field"><span>What it shows</span><div class="chips flush wrap" role="group" aria-label="What it shows">${LOCKS.map(([k, t]) => html`<button aria-pressed=${show.includes(k)} onClick=${() => { const l = show.includes(k) ? show.filter(x => x !== k) : [...show, k]; if (!l.length) return toast('Keep at least one, or turn it off.'); saveProfile({ lockDay: { ...d, show: l } }); }}>${t}</button>`)}</div></div></div>`}</${Sec}><${Hidden} />`;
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
  useStore(); const [no, setNo] = useState(0); if (!native?.remind) return bare ? html`<${Empty} title="Reminders need the Android app" body="A web app on an iPhone cannot send them by itself. Put your sessions in your calendar instead, and let that remind you." action="Open Connections" run=${() => go('connections')} />` : null; const r = S.profile.remind || {}, up = async (k, v) => { if (v && !await native.askNotify().catch(() => false)) return setNo(n => n + 1), toast('Notifications are off for Ledger. Turn them on in your phone’s settings, then try again.', { ms: 7000 }); saveProfile({ remind: { ...S.profile.remind, [k]: v || null } }); };
  const W = bare ? Bare : Sec; return html`<${W} title="Reminders">${ROWS.map(([k, t, s, d]) => html`<${Toggle} key=${k + !!r[k] + no} label=${t} sub=${s} on=${!!r[k]} onChange=${on => up(k, on && d)} />${r[k] && html`<div class="row sub"><label class="grow" for=${'rt' + k}>Time</label><input id=${'rt' + k} type="time" value=${r[k]} onChange=${e => e.target.value && up(k, e.target.value)} /></div>`}${k === 'weigh' && r.weigh && html`<div class="pad-x"><${Seg} label="Day" value=${r.weighDay ?? 0} options=${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x, i) => [i, x])} onChange=${v => saveProfile({ remind: { ...S.profile.remind, weighDay: v } })} /></div>`}`)}
    <${Toggle} key=${'water' + !!r.water + no} label="Water" sub="At 11, 2 and 5, until you reach your goal" on=${!!r.water} onChange=${on => up('water', on)} />
    <p class="note pad-x">Reminders stop by themselves if you do not open Ledger for two weeks.</p></${W}>`;
}
