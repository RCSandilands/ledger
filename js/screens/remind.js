// Reminders and the home-screen widget. Only the Android app can do these, so nothing shows in a browser.
import { html, useState, useStore, Icon, Sec, Seg, Toggle, toast } from '../ui/kit.js';
import { S, saveProfile } from '../lib/store.js';
import { native } from '../lib/native.js';
import { today } from '../lib/dates.js';
import { reminders } from '../lib/week.js';
import { auto, covered } from '../lib/safe.js';
import { widgetText, takeTaps } from './widgets.js';
import { workoutTitle } from './common.js';
import { sessions, timed, NOTE } from '../lib/calendar.js';
/** Takes in what was tapped on widgets or the watch. They wait for an answer, so one is sent even if nothing changed. */
export const drain = () => { if (takeTaps()) sentG = ''; };
if (native) globalThis.ledgerTapped = () => { drain(); syncPhone(); };
let sent = '', sentG = '', sentC = '', calT, timer;
const calOf = p => ({ time: '18:00', remind: 30, weeks: 8, ...p?.cal });
/** Called after any change. Hands the phone the next fortnight of reminders, and what the widget should say. */
export function syncPhone() {
  if (native?.cal && S.ready && S.profile?.cal?.on) { clearTimeout(calT); calT = setTimeout(() => { try { const c = calOf(S.profile), l = timed(sessions(S, today(), c.weeks, workoutTitle), c.time).map(x => ({ id: x.id, name: x.name, s: x.s, e: x.e, day: x.day, note: NOTE, remind: x.day ? 0 : c.remind })), t = JSON.stringify(l); if (t !== sentC) { sentC = t; native.cal(l).catch(e => { sentC = ''; console.error('Calendar', e); }); } } catch (e) { console.error(e); } }, 1200); } else sentC = '';
  if (!native?.remind || !S.ready || !S.profile) return; clearTimeout(timer);
  timer = setTimeout(async () => { try { drain(); const now = today(), r = JSON.stringify(reminders(S, now, Date.now(), workoutTitle, covered(auto))), g = await widgetText(); if (r !== sent) native.remind(sent = r); if (g !== sentG) native.glance(sentG = g); } catch (e) { console.error(e); } }, 800);
}
const ROWS = [['train', 'Training days', 'Names the session, only when one is planned', '17:30'], ['food', 'Food diary', 'Skipped once you have logged something', '20:30'], ['weigh', 'Weigh in', 'Once a week', '08:00'], ['bed', 'Wind down', 'Before bed', '22:00'], ['check', 'Weekly check-in', 'On Sundays', '18:30'], ['backup', 'Save a backup', 'Only when one is due, and not while your phone saves copies by itself', '19:00']];
const Bare = ({ children }) => html`<div>${children}</div>`;
export function Reminders({ bare }) {
  useStore(); const [no, setNo] = useState(0); if (!native?.remind) return null; const r = S.profile.remind || {}, up = async (k, v) => { if (v && !await native.askNotify().catch(() => false)) return setNo(n => n + 1), toast('Notifications are off for Ledger. Turn them on in your phone’s settings, then try again.', { ms: 7000 }); saveProfile({ remind: { ...S.profile.remind, [k]: v || null } }); };
  const W = bare ? Bare : Sec; return html`<${W} title="Reminders">${ROWS.map(([k, t, s, d]) => html`<${Toggle} key=${k + !!r[k] + no} label=${t} sub=${s} on=${!!r[k]} onChange=${on => up(k, on && d)} />${r[k] && html`<div class="row sub"><label class="grow" for=${'rt' + k}>Time</label><input id=${'rt' + k} type="time" value=${r[k]} onChange=${e => e.target.value && up(k, e.target.value)} /></div>`}${k === 'weigh' && r.weigh && html`<div class="pad-x"><${Seg} label="Day" value=${r.weighDay ?? 0} options=${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x, i) => [i, x])} onChange=${v => saveProfile({ remind: { ...S.profile.remind, weighDay: v } })} /></div>`}`)}
    <${Toggle} key=${'water' + !!r.water + no} label="Water" sub="At 11, 2 and 5, until you reach your goal" on=${!!r.water} onChange=${on => up('water', on)} /><${Toggle} key=${'rest' + !!r.rest + no} label="Rest timer outside Ledger" sub="Counts down in your notifications and buzzes at the end" on=${!!r.rest} onChange=${on => up('rest', on)} />
    <p class="note pad-x">Reminders stop by themselves if you do not open Ledger for two weeks.</p></${W}>`;
}
