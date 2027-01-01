// What Ledger sends to Samsung Health and the other health apps on this phone. They all meet in Health Connect.
import { html, useState, useStore, Icon, Head, Sec, Toggle, Fold, go, toast, confirmSheet } from '../ui/kit.js';
import { S, saveProfile } from '../lib/store.js';
import { GIVES } from '../lib/health.js';
import { thousands } from '../lib/stats.js';
import { native } from '../lib/native.js';
import { push, forget } from './sync.js';
export const canGive = () => !!native?.askGive;
/** What is being sent, in a few words. */
export const giveLine = () => { const on = S.profile.give || {}, l = GIVES.filter(([k]) => on[k]).map(([, n]) => n); return !l.length ? 'Off. Workouts, food, weight and water' : `${l.map((n, i) => i ? n.toLowerCase() : n).join(', ').replace(/, ([^,]*)$/, ' and $1')}, sent as you log them`; };
const sentence = r => r?.done.length ? `${thousands(r.done.length)} ${r.done.length === 1 ? 'entry' : 'entries'} sent` : 'On. New entries are sent as you log them.';
export function Give() {
  useStore(); const on = S.profile.give || {}, state = native?.health(), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), [key, setKey] = useState(0), main = !!on.workouts && !!on.food, any = Object.values(on).some(Boolean);
  /** Health Connect asks about each kind in turn. What is allowed goes on, even if the next one is not. */
  const turnOn = async kinds => { setBad(''); setBusy(true); const got = []; try { for (const k of kinds) if (await native.askGive(k)) { got.push(k); saveProfile({ give: { ...S.profile.give, [k]: true }, gave: true }); } setKey(n => n + 1); if (!got.length) setBad('Health Connect did not give permission, so nothing was sent. You can allow it there, under App permissions, Ledger.'); else { const r = await push(); toast(sentence(r)); } } catch (e) { setKey(n => n + 1); setBad(e.message); } setBusy(false); };
  const flip = (k, v) => v ? turnOn([k]) : saveProfile({ give: { ...on, [k]: false } });
  const back = () => confirmSheet({ title: 'Take back what Ledger shared?', body: 'Every workout, weight, drink and meal that Ledger added to Health Connect is removed from it, and sharing is switched off. Your log in Ledger stays as it is. Samsung Health and other apps may keep a copy they already made.', yes: 'Take it back', danger: true, run: async () => { try { await native.takeBack(); forget(); saveProfile({ give: null, gave: null }); toast('Taken back'); } catch (e) { setBad(e.message); } } });
  const open = (w, name) => () => native.open?.(w) || toast(`${name} could not be opened. Look for it among your apps.`);
  const head = html`<${Head} back="devices" title="Send to Samsung Health" />`;
  if (!canGive() || state === 'none') return html`<main>${head}<div class="pad"><p>${native ? 'This phone does not have Health Connect, which is how health apps on Android pass things to each other.' : 'This needs the Ledger app for Android. A web page is not allowed to write to Samsung Health, or to Apple Health on an iPhone.'}</p><p class="mut">Everything you log is still kept in Ledger.</p></div></main>`;
  if (state === 'update') return html`<main>${head}<div class="pad"><p>Health Connect needs an update before Ledger can use it. Open the Play Store, search for Health Connect, and update it. Then come back here.</p></div></main>`;
  return html`<main>${head}
    ${bad && html`<div class="pad-x"><p class="err" role="alert">${bad}</p></div>`}
    <section class="card hlink"><h2>${main ? 'Workouts and food are on' : 'Send your workouts and food'}</h2><p>${main ? 'They go across as you log them. If you change or delete one in Ledger, it changes there too.' : 'What you log in Ledger goes to Health Connect on this phone, and Samsung Health picks it up from there.'}</p>${!main && html`<button class="btn primary xl" disabled=${busy} onClick=${() => turnOn(['workouts', 'food'].filter(k => !on[k]))}>${busy ? 'Turning on' : 'Turn on workouts and food'}</button>`}</section>
    <section class="gset"><h2>What is sent</h2><div class="gbox">${GIVES.map(([k, name, sub]) => html`<${Toggle} key=${k + key} label=${name} sub=${sub} on=${!!on[k]} onChange=${v => flip(k, v)} />`)}</div></section>
    <${Sec} title="Let Samsung Health read it" note="You do this once, in Samsung Health itself."><ol class="method howu"><li>Open Samsung Health, tap the three dots at the top right, then Settings.</li><li>Tap Health Connect. If it offers Get started, tap that.</li><li>Under what Samsung Health may read, allow Exercise and Nutrition, or allow everything.</li><li>Open Samsung Health again after you log something, and give it a minute to catch up.</li></ol><div class="pad stack"><button class="btn" onClick=${open('samsung', 'Samsung Health')}>Open Samsung Health</button><button class="btn ghost" onClick=${open('hc', 'Health Connect')}>Open Health Connect</button></div></${Sec}>
    <${Fold} title="Good to know"><div class="pad-x"><p>The last 30 days go across when you first turn it on.</p><p>Nothing is sent twice. A workout your Galaxy Watch also recorded in Samsung Health is left to the watch, and food that came from Samsung Health is not sent back.</p><p>Samsung Health shows a workout’s name, time and distance, and a meal’s calories and nutrients. It has nowhere to put your sets, reps and weights, so those stay in Ledger.</p><p>Samsung decides what it shows from other apps. If something is in Health Connect but not in Samsung Health, it is Samsung Health that has not picked it up.</p><p>Google Health, Strava and any other app you allow can read it from Health Connect too.</p></div></${Fold}>
    ${S.profile.gave && html`<div class="pad mt"><button class="btn ghost" onClick=${back}>Take back what was shared</button></div>`}
    ${!any && html`<p class="note pad-x mt">Nothing is sent until you turn it on, and it never leaves this phone by way of Ledger.</p>`}</main>`;
}
export const GiveCard = () => html`<button class="card linkcard" onClick=${() => go('give')}><span class="lk"><${Icon} n="share" /></span><span class="grow"><h2>Send to Samsung Health</h2><span class="mut">${giveLine()}</span></span><${Icon} n="next" /></button>`;
