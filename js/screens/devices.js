// Watches and health data: Samsung Health, Garmin, Google Health and Oura, through Health Connect in the Android app, or from files, which is also how Apple Health works.
import { html, useState, useEffect, useStore, Icon, Head, Sec, Seg, Toggle, Fold, go, toast, pickFiles, confirmSheet, openSheet, closeSheet } from '../ui/kit.js';
import { S, saveProfile, applyWatch } from '../lib/store.js';
import { today, fFull, ago, iso } from '../lib/dates.js';
import { readFiles, coverage, plan, without, PARTS } from '../lib/watch.js';
import { GIVES } from '../lib/health.js';
import { thousands } from '../lib/stats.js';
import { native } from '../lib/native.js';
import { want, pull, push, pulses, forget, sam, everything, garAll, garPull, garMissed } from './sync.js';
import { WHY as GARWHY } from '../lib/garmin.js';
import { inbox, ACCEPT } from './bring.js';
const BRANDS = [['samsung', 'Samsung'], ['garmin', 'Garmin'], ['google', 'Google'], ['apple', 'Apple'], ['oura', 'Oura'], ['strava', 'Strava'], ['polar', 'Polar']], IPHONE = /iPhone|iPad/.test(navigator.userAgent);
/** live: how to switch on the link inside the maker's own app. file: how to save the older history. */
const HOW = {
  samsung: { app: 'Samsung Health', for: 'Galaxy Watch, Galaxy Ring and Galaxy Fit, or just the phone.',
    live: ['Open Samsung Health and go to Settings, then Health Connect.', 'Go to App permissions, then Samsung Health, and allow everything.', 'Pull down on the Samsung Health home screen so your watch sends its latest.'],
    know: 'It works both ways: Samsung Health can also read what you share from Ledger below. Samsung decides which kinds it shows. It keeps some back, such as skeletal muscle and skin temperature. Those have a section of their own on this page, or for a body scan you can share a screenshot of it to Ledger.',
    file: ['Open Samsung Health and pull down on the home screen, so your watch sends its latest.', 'Tap the three dots at the top right, then Settings.', 'Scroll down to Download personal data and tap Download. It saves a folder to your phone, usually in Download, then Samsung Health.', 'Come back here, tap Choose files, open that folder, and select all the files. A zip of the folder works too.'],
    folder: 'Come back here and tap Choose folder. If it opens on Samsung Health, tap Use this folder, then Allow. If not, open Download, then Samsung Health first. Ledger finds the newest download by itself.' },
  garmin: { app: 'Garmin Connect', for: 'Any Garmin watch that syncs to Garmin Connect.',
    live: ['Open Garmin Connect and tap More, then Settings.', 'Open Connected Apps, then Health Connect.', 'Allow everything on the list, then sync your watch.'],
    know: 'It only goes one way: Garmin sends, and does not read what you share from Ledger. Heart rate variability, Body Battery, stress and routes stay in Garmin’s app this way.',
    web: IPHONE ? 'Your iPhone can already gather most of this. In Garmin Connect, go to More, Settings, Connected Apps, then Apple Health, and allow everything. After that, choose Apple above and bring in that one file. A web page is not allowed to link to Garmin by itself, so there is no live link on iPhone.' : 'The Ledger app for Android can link to Garmin directly and keep itself up to date. A web page is not allowed to, so here it comes in as a file.',
    file: ['On a computer or phone browser, sign in at garmin.com and open Account, then Data Management.', 'Choose Export Your Data, then Request Data Export.', 'Garmin emails you a link, which can take from an hour to a few days. Download the zip.', 'Come back here, tap Choose files, and pick that zip. There is no need to open it.'] },
  google: { app: 'Google Health', for: 'Fitbit and Pixel Watch. Google Health is the new name for the Fitbit app.',
    live: ['Open Google Health and go to Connections, then Partner apps.', 'Under Add connections, choose Set up and pick what to share. Allow both reading and writing.', 'Wait for it to say Synced, then come back here.'],
    know: 'Google is replacing Google Fit with this app. If you still use Google Fit, it has its own Health Connect switch in its settings.',
    file: ['In a browser, open takeout.google.com and sign in.', 'Choose Deselect all, then tick Google Health. It may still say Fitbit. Tick Fit as well if you used Google Fit.', 'Create the export and download the zip when Google emails you.', 'Come back here, tap Choose files, and pick that zip. There is no need to open it.'] },
  apple: { app: 'Apple Health', for: 'Apple Watch and iPhone, and anything else that saves to the Health app.',
    know: 'Apple only lets iPhone apps read Health directly, so here it comes in as a file.',
    file: ['On the iPhone, open Health and tap your picture at the top right.', 'Scroll to the bottom, tap Export All Health Data, then Export. It can take a few minutes.', 'Choose Save to Files.', 'Come back here, tap Choose files, and pick that zip. If your phone opened it into a folder, pick the larger file inside that ends in xml.'] },
  oura: { app: 'Oura', for: 'Oura Ring.',
    live: ['Open Oura, tap the menu at the top left, then Settings.', 'Look under data sharing for Health Connect and switch it on.', 'Allow everything on the list, then come back here.'],
    know: 'Oura decides what it shares, and its sleep score is not included. The file below has more, with your sleep score and heart rate variability.',
    file: ['In a browser, sign in to Oura’s Membership Hub at membership.ouraring.com.', 'Choose Export data, then Request your data. Oura says it can take up to 10 days, and emails you when it is ready.', 'Download the zip from the same page.', 'Come back here, tap Choose files, and pick that zip. There is no need to open it.'] },
  strava: { app: 'Strava', for: 'Runs, rides, walks and swims, with the route, each kilometre and heart rate.',
    live: ['Open Strava, tap You at the bottom, then the cog at the top.', 'Tap Manage Apps and Devices, then Health Connect.', 'Allow what it asks for, then come back here.'],
    know: 'Strava sends the time, distance and calories of activities with GPS. It keeps the route to itself, so use the file below for those: a route joins the run already here and nothing is added twice.',
    file: ['In a browser, sign in at strava.com and open Settings, then My Account.', 'Find the part about downloading or deleting your account and choose to get started. Nothing is deleted by asking for a download.', 'Press Request download. Strava emails you a link, which can take a few hours.', 'Download the zip, tap Choose files here, and pick it. There is no need to open it.', 'For one activity, open it on the website and choose Export GPX from its menu, then pick that file here.'] },
  polar: { app: 'Polar Flow', for: 'Polar watches. A Polar chest strap can also link straight to Ledger while you train.',
    live: ['Open Polar Flow and go to General settings.', 'Switch on Health Connect and allow what it asks for.', 'Sync your watch, then come back here.'],
    know: 'Routes stay in Polar Flow. The file below has them, one session at a time.',
    file: ['In a browser, sign in at flow.polar.com and open a training session.', 'Choose to export the session, as TCX or GPX.', 'Come back here, tap Choose files, and pick what you saved. You can choose several at once.'] },
};
const Steps = ({ l }) => html`<ol class="method flushm">${l.map(s => html`<li>${s}</li>`)}</ol>`;
async function save(p, src, once) {
  const undo = await applyWatch(p), was = S.profile.watch; if (!once) saveProfile({ watch: { ...was, src, last: today() } });
  toast(`${thousands(p.total)} ${p.total === 1 ? 'entry' : 'entries'} added from ${src}`, { action: 'Undo', run: () => undo().then(() => once || saveProfile({ watch: was || null })).catch(() => toast('That could not be undone. Use Remove watch data instead.')), ms: 8000 });
}
function Preview({ r, done }) {
  const [w, setW] = useState(() => r.tracks ? { ...want(), workouts: true, walks: true } : want()), [over, setOver] = useState(false), [busy, setBusy] = useState(false), all = plan(S, r, Object.fromEntries(PARTS.map(([k]) => [k, true])), over), p = plan(S, r, w, over);
  const run = async () => { setBusy(true); try { if (!r.tracks) saveProfile({ watch: { ...S.profile.watch, want: w } }); await save(p, r.src, r.tracks || r.direct); if (r.src === 'Health Connect') pulses(r.from).catch(e => console.error('Health Connect', e)); done(); go(!r.tracks ? p.n.food && p.n.food === p.total ? 'food' : 'ready' : p.workouts.length === 1 ? 'workout/' + p.workouts[0].id : 'history'); } catch { setBusy(false); toast('Your phone refused to save it, often because it is out of space. Nothing was changed.', { ms: 7000 }); } };
  return html`<${Sec} title=${r.gar ? 'Found in Garmin Connect' : r.direct ? 'Found in Samsung Health' : r.src === 'Health Connect' ? 'Found in Health Connect' : 'Found in your files'} note=${`${r.src[0].toUpperCase()}${r.src.slice(1)}, ${fFull(r.from)}${r.to !== r.from ? ` to ${fFull(r.to)}` : ''}. Nothing is saved yet.`}>${PARTS.map(([k, name, unit]) => r.found[k] > 0 && html`<${Toggle} key=${k} label=${name} sub=${`${thousands(r.found[k])} ${r.found[k] === 1 ? unit.replace(/s$/, '') : unit}${all.n[k] < r.found[k] ? all.n[k] ? `, ${thousands(all.n[k])} new` : ', already in Ledger' : ''}`} on=${w[k]} onChange=${v => setW({ ...w, [k]: v })} />`)}
    ${all.kept > 0 || over ? html`<${Toggle} label="Replace what I typed in" sub=${over ? 'The watch’s figures are used for every day' : `Off keeps your own figures on ${thousands(all.kept)} ${all.kept === 1 ? 'day' : 'days'}`} on=${over} onChange=${setOver} />` : ''}
    ${r.found.nights > 60 && html`<div class="pad"><p class="note flush">Nights found in each year</p><div class="mt"><${Cover} days=${r.days} k="sleep" /></div></div>`}${r.found.food > 0 && html`<div class="pad"><p class="note flush">Days with food in each year</p><div class="mt"><${Cover} days=${[...r.food].map(([d, l]) => [d, { food: l.length }])} k="food" /></div><p class="note flush mt">Meals you logged in Ledger stay as they are.</p></div>`}${r.missed?.length > 0 && html`<p class="note pad-x" role="status">${`${listed(r.missed.map(String))} could not be read this time. Add these, then try again later for the rest.`}</p>`}
    <div class="pad stack"><button class="btn primary xl" disabled=${!p.total || busy} onClick=${run}>${busy ? 'Saving' : p.total ? `Add ${thousands(p.total)} ${p.total === 1 ? 'entry' : 'entries'}` : 'Nothing new to add'}</button><button class="btn ghost" onClick=${done}>Cancel</button></div>
    ${r.left > 0 && html`<p class="note pad-x">${`${thousands(r.left)} left out: shorter than five minutes, or a kind Ledger does not time, such as weights or skiing.`}</p>`}${!r.tracks && r.found.walks > 0 && html`<p class="note pad-x">Walks count as training days once added, so they start switched off.</p>`}</${Sec}>`;
}
/** How much of each year there is, so that a thin or missing one is plain to see. */
const HUES = { sleep: '#9085E9', steps: '#199E70', food: '#BF9310' };
function Cover({ days, k }) {
  const l = coverage(days, k, today()), unit = k === 'sleep' ? 'night' : 'day'; if (!l.length) return html`<p class="note flush">${`No ${unit}s yet.`}</p>`;
  return html`<div class="covl" style=${`--c:${HUES[k]}`}>${l.map(({ y, n, all }) => html`<div key=${y}><b>${y}</b><i aria-hidden="true"><span style=${`width:${n ? Math.max(3, Math.min(100, n / all * 100)) : 0}%`}></span></i><small>${n ? `${n} ${n === 1 ? unit : unit + 's'}` : 'None'}</small></div>`)}</div>`;
}
/** Every year in Ledger, and one button to ask for all of them again. */
function Held({ bring }) {
  const [k, setK] = useState('sleep'), ate = Object.values(S.diary).map(d => [d.date, { food: d.items.length }]), days = k === 'food' ? ate : Object.entries(S.days); if (!ate.length && !days.some(([, d]) => d.sleep || d.steps) && !bring) return null;
  return html`<${Sec} title="Your years so far"><div class="pad-x"><${Seg} label="Show" value=${k} options=${[['sleep', 'Sleep'], ['steps', 'Steps'], ['food', 'Food']]} onChange=${setK} /><div class="mt"><${Cover} days=${days} k=${k} /></div></div>
    ${bring && html`<div class="pad"><button class="btn primary xl" onClick=${bring}>Bring in all my years</button></div>`}
    <${Fold} title="A year missing or thin?" sub="Where the older nights are"><${Steps} l=${['Look in Samsung Health first. Open Sleep and go back to that year. If the nights are not there, Samsung no longer has them, and Ledger cannot get them either.', native?.sam ? 'If they are there, use Straight from Samsung Health, further down this page. Samsung Health mostly passes on only recent days to Health Connect.' : 'If they are there, Samsung Health may not have passed them on. It mostly shares only recent days with other apps.', 'If that does not work, download your data from Samsung Health and choose the folder here. It holds every night and meal Samsung has. The steps are under Samsung, in Bring in older history from a file.']} /></${Fold}></${Sec}>`;
}
const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '', lower = s => /^VO2/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
const when = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 120 ? 'an hour ago' : m < 1440 && iso(new Date(t)) === today() ? `${Math.floor(m / 60)} hours ago` : ago(iso(new Date(t))); };
/** Who has sent what in the last two weeks, grouped by app. */
function Sources({ c, allow }) {
  const by = new Map(); for (const f of c.from) { const a = by.get(f.app) || { l: [], t: 0 }; a.l.push(f.k); a.t = Math.max(a.t, f.t); by.set(f.app, a); }
  return html`${[...by].sort((a, b) => b[1].t - a[1].t).map(([app, a]) => html`<div class="src" key=${app}><span class="lk"><${Icon} n="watch" /></span><span class="grow"><b>${app}</b><small>${listed(a.l.map((k, i) => i ? lower(k) : k))}</small></span><small class="srct">${when(a.t)}</small></div>`)}
    ${!by.size && html`<p class="pad-x">Connected, but no app has sent anything in the last two weeks. Follow the steps for your watch below, then check again.</p>`}
    ${c.no.length > 0 && html`<div class="pad-x"><div class="need"><p>${`Ledger is not allowed to read ${listed(c.no.map(lower))}.`}</p><button class="btn sm" onClick=${allow}>Allow</button></div></div>`}
    ${!c.old && html`<p class="note pad-x">Ledger can see the last 30 days. Allow past data in Health Connect to go back further.</p>`}`;
}
function Live({ setR, setBad, setSay }) {
  const w = S.profile.watch, [c, setC] = useState(null), [busy, setBusy] = useState(false), linked = !!(w?.auto != null || w?.src === 'Health Connect'), state = native.health();
  const look = () => native.check && linked && state === 'ready' ? native.check().then(setC, () => setC(null)) : null; useEffect(() => { look(); }, [linked]);
  const connect = async () => { setBad(''); try { if (!await native.ask()) return setBad('Health Connect did not give permission, so nothing was read. You can allow it in Health Connect, under App permissions, Ledger.'); saveProfile({ watch: { ...S.profile.watch, auto: true } }); const r = await everything(setSay); if (r.from) setR(r); else { look(); toast('Connected. There is nothing in Health Connect yet.'); } } catch (e) { setBad(e.message); } setSay(''); };
  const now = async () => { setBusy(true); setBad(''); try { const n = await pull(), h = await pulses(), s = await push(); await look(); toast(n || h ? `${thousands(n + h)} new ${n + h === 1 ? 'entry' : 'entries'}${s?.done.length ? `, ${thousands(s.done.length)} sent` : ''}` : s?.done.length ? `${thousands(s.done.length)} sent` : 'Already up to date'); } catch (e) { setBad(e.message); } setBusy(false); };
  if (state === 'none') return html`<${Sec} title="Health Connect"><p class="pad-x mut">This phone does not have Health Connect.</p></${Sec}>`;
  if (state === 'update') return html`<${Sec} title="Health Connect"><p class="pad-x">Health Connect needs an update before Ledger can use it. Open the Play Store, search for Health Connect, and update it.</p></${Sec}>`;
  if (!linked) return html`<section class="card hlink"><h2>Connect your watch</h2><p>Ledger reads your sleep, steps, heart rate and workouts from Health Connect, where Samsung Health, Garmin Connect, Google Health, Oura, Strava and Polar Flow leave them. It stays on this phone.</p><button class="btn primary xl" onClick=${connect}>Connect</button></section>`;
  return html`<${Sec} title="Connected" right=${html`<button class="link" disabled=${busy} onClick=${now}>${busy ? 'Checking' : 'Check now'}</button>`} note="What has reached Health Connect in the last two weeks.">${c ? html`<${Sources} c=${c} allow=${connect} />` : ''}
      <${Toggle} label="Update when Ledger opens" on=${!!w?.auto} onChange=${auto => saveProfile({ watch: { ...S.profile.watch, auto } })} />
      ${native.open && html`<div class="pad"><button class="btn" onClick=${() => native.open('hc') || toast('Health Connect could not be opened. Look for it in your phone’s Settings.')}>Open Health Connect</button></div>`}</${Sec}>`;
}
const WHY = {
  closed: 'Samsung Health did not let Ledger in. Check that its developer mode is on, and that Developer Mode for Data Read is on inside it, then connect again.',
  no: 'Samsung Health was not given permission, so nothing was read. Connect again and allow what you are happy to share.',
  app: 'Samsung Health is not on this phone. Get it from the Play Store or Galaxy Store, set it up, then connect.',
  old: 'Samsung Health needs an update first. Update it in the Play Store or Galaxy Store, then connect again.',
  start: 'Open Samsung Health, finish setting it up and accept its terms, then connect again.',
  child: 'Samsung does not share readings from a child’s account.',
  busy: 'Samsung Health did not answer. Open it once, then try again in a minute.',
};
/** What Samsung Health does not pass to Health Connect, read from Samsung Health itself. */
function Straight({ setR, setSay }) {
  const on = !!S.profile.watch?.sam, [why, setWhy] = useState(on ? sam.why : ''), state = native.sam.state(), box = v => saveProfile({ watch: { ...S.profile.watch, sam: v } });
  const connect = async () => {
    setWhy(''); let j; try { j = await native.sam.ask(); if (j.ok) { box(true); const r = await everything(setSay); setSay(''); if (sam.why) { if (!on) box(false); return setWhy(WHY[sam.why] ? sam.why : 'busy'); } if (r.from) setR(r); else toast('Connected. There is nothing new in Samsung Health yet.'); return; } } catch (e) { console.error('Samsung Health', e); j = { why: 'busy' }; }
    setSay(''); sam.why = WHY[j.why] ? j.why : 'busy'; setWhy(sam.why);
  };
  return html`<${Sec} title="Straight from Samsung Health"><div class="pad-x says"><p>${on ? 'Connected. Ledger reads these each time it opens, apart from your food diary, which comes in when you ask for all your years.' : 'Samsung Health passes on recent days to Health Connect, but not your older years. Ledger can ask Samsung Health itself for every night with its stages, your steps, floors, workouts and food diary, and for what it keeps back: skeletal muscle, skin temperature, blood pressure, its energy and sleep scores, and what it has noticed about sleep apnoea or heart rhythm.'}</p>
      ${!on && html`<p class="mut">Samsung only opens this to apps it has approved, or to someone testing their own app with developer mode on. It could change that at any time. The rest of Ledger does not depend on it.</p>`}</div>
    ${(!on || why) && html`<${Fold} title="Turn on developer mode in Samsung Health" sub="Once, before you connect"><${Steps} l=${['Open Samsung Health, tap the three dots at the top right, then Settings.', 'Tap About Samsung Health, at the bottom.', 'Tap the version number quickly, ten times or more, until a developer mode button for the Samsung Health Data SDK appears.', 'Tap that button and agree to the notice.', 'Turn on Developer Mode for Data Read, then come back here.']} /></${Fold}>`}
    ${why && html`<div class="pad-x mt"><p class="err" role="alert">${WHY[why] || WHY.busy}</p></div>`}
    ${on ? html`<${Toggle} label="Read from Samsung Health" on=${on} onChange=${v => { sam.why = ''; setWhy(''); box(v); }} /><div class="pad"><button class="btn" onClick=${connect}>Ask for more kinds, and read every year</button></div>` : html`<div class="pad"><button class="btn primary" onClick=${connect}>${state === 'away' ? 'Get Samsung Health' : 'Connect Samsung Health'}</button></div>`}</${Sec}>`;
}
/* ---------- Garmin Connect, directly ---------- */
const KEYPAGE = 'https://connect.garmin.com/app/settings/personalApiToken';
/** Asks for the key a step at a time. It goes straight to the phone's safe and is never shown again. */
function GarminKey({ ok }) {
  const [v, set] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState('');
  const go2 = async e => { e.preventDefault(); if (busy) return; setBusy(true); setBad(''); let a; try { a = await native.garmin.link(v.trim()); } catch { a = { why: 'busy' }; } setBusy(false); if (!a.ok) return setBad(GARWHY[a.why] || GARWHY.busy); set(''); closeSheet(ok); };
  const paste = navigator.clipboard?.readText && (async () => { try { const t = (await navigator.clipboard.readText()).trim(); if (t) set(t); } catch { toast('Press and hold in the box, then choose Paste.'); } });
  return html`<form class="pad" onSubmit=${go2}><h2>Link Garmin Connect</h2><p class="mut">Garmin gives you a free key of your own that lets an app read your data. You make it once.</p>
    <ol class="method flushm"><li>Open Garmin’s page for personal keys and sign in with your Garmin account.<div class="mt"><a class="btn" href=${KEYPAGE} target="_blank" rel="noopener noreferrer"><${Icon} n="share" s="20" />Open Garmin’s page</a></div></li><li>Make a new key there. Call it Ledger if it asks for a name.</li><li>Copy it, come back here and paste it in.</li></ol>
    <label class="field"><span>Your Garmin key</span><input type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="4000" value=${v} onInput=${e => set(e.target.value)} /></label>${paste && html`<button type="button" class="link" onClick=${paste}>Paste</button>`}
    ${bad && html`<p class="err" role="alert">${bad}</p>`}<button class="btn primary xl" disabled=${v.trim().length < 8 || busy}>${busy ? 'Checking with Garmin' : 'Link'}</button>
    <p class="note">The key is locked away on this phone. It only goes to Garmin, and is left out of backups. Anyone who has it can read your Garmin data, so do not share it. You can delete it on the same page at any time.</p></form>`;
}
function GarminLink({ setR, setBad, setSay }) {
  const G = native.garmin, [on, setOn] = useState(() => G.on()), [busy, setBusy] = useState(false), w = S.profile.watch || {}, why = w.garWhy === 'key';
  const all = async () => { setBad(''); setSay('Reading Garmin Connect'); try { const r = await garAll(setSay); if (r.from) setR({ ...r, gar: true }); else toast('Linked. Garmin has nothing for Ledger yet.'); const m = garMissed(); if (m.length) toast(`Garmin did not share ${listed(m)}. The rest came through.`, { ms: 7000 }); } catch (e) { setBad(GARWHY[e.why] || GARWHY.busy); } setSay(''); };
  const link = () => openSheet(() => html`<${GarminKey} ok=${() => { setOn(true); saveProfile({ watch: { ...S.profile.watch, garAuto: true, garWhy: '' } }); all(); }} />`, { label: 'Link Garmin Connect' });
  const now = async () => { setBusy(true); setBad(''); try { const n = await garPull(); toast(n ? `${thousands(n)} new ${n === 1 ? 'entry' : 'entries'} from Garmin` : 'Already up to date'); } catch (e) { setBad(GARWHY[e.why] || GARWHY.busy); if (e.why === 'key') saveProfile({ watch: { ...S.profile.watch, garWhy: 'key' } }); } setBusy(false); };
  const off = () => confirmSheet({ title: 'Unlink Garmin?', body: 'The key is wiped from this phone and Ledger stops asking Garmin. What it already brought in stays. To be thorough, delete the key on Garmin’s page too.', yes: 'Unlink', run: () => { G.forget(); setOn(false); saveProfile({ watch: { ...S.profile.watch, garAt: null, garWhy: '' } }); toast('Garmin unlinked'); } });
  if (!on) return html`<section class="card hlink"><h2>Link Garmin directly</h2><p>Sleep with its stages, steps, resting heart rate, heart rate variability, Body Battery, stress, VO2 max, weight, and every activity with its route. It updates by itself when you open Ledger.</p><button class="btn primary xl" onClick=${link}>Link Garmin Connect</button><p class="note">Needs a free key from Garmin’s website, which takes a couple of minutes. It stays on this phone.</p></section>`;
  return html`<${Sec} title="Garmin Connect" right=${html`<button class="link" disabled=${busy} onClick=${now}>${busy ? 'Checking' : 'Check now'}</button>`} note=${why ? '' : w.garAt ? `Linked. Last read ${when(w.garAt)}.` : 'Linked.'}>
    ${why && html`<div class="pad-x"><p class="err" role="alert">${GARWHY.key}</p><button class="btn primary mt" onClick=${link}>Put in a new key</button></div>`}
    <${Toggle} label="Update when Ledger opens" sub="At most every half an hour" on=${w.garAuto !== false} onChange=${v => saveProfile({ watch: { ...S.profile.watch, garAuto: v } })} />
    <div class="menu"><button onClick=${all}><${Icon} n="history" /><span>Read every year<small>You choose what to add before anything is saved</small></span></button><button onClick=${off}><${Icon} n="x" /><span>Unlink Garmin</span></button></div></${Sec}>`;
}
/** The other direction: each kind has its own switch and its own permission. */
function Share({ setBad }) {
  const on = S.profile.give || {}, any = Object.values(on).some(Boolean), used = S.profile.gave, [key, setKey] = useState(0);
  const flip = async (k, v) => { setBad(''); if (!v) return saveProfile({ give: { ...on, [k]: false } }); try { if (!await native.askGive(k)) { setKey(key + 1); return toast('Health Connect did not give permission. You can allow it there, under App permissions, Ledger.', { ms: 6000 }); } saveProfile({ give: { ...S.profile.give, [k]: true }, gave: true }); const r = await push(); toast(r?.done.length ? `${thousands(r.done.length)} ${r.done.length === 1 ? 'entry' : 'entries'} shared` : 'On. New entries are shared as you log them.'); } catch (e) { setKey(key + 1); setBad(e.message); } };
  const back = () => confirmSheet({ title: 'Take back what Ledger shared?', body: 'Every workout, weight, drink and meal that Ledger added to Health Connect is removed from it, and sharing is switched off. Your log in Ledger stays as it is. Other apps may keep a copy they already made.', yes: 'Take it back', danger: true, run: async () => { try { await native.takeBack(); forget(); saveProfile({ give: null, gave: null }); toast('Taken back'); } catch (e) { setBad(e.message); } } });
  return html`<${Sec} title="Share from Ledger" note="Adds what you log here to Health Connect, so Samsung Health, Google Health and others can show it.">${GIVES.map(([k, name, sub]) => html`<${Toggle} key=${k + key} label=${name} sub=${sub} on=${!!on[k]} onChange=${v => flip(k, v)} />`)}
    <p class="note pad-x">${any ? 'The last 30 days are shared, and changes follow when you edit or delete. Nothing that came from your watch is sent back, and a workout your watch also recorded is left to the watch.' : 'All off to start with. Apps you allow to read Health Connect can then see what is shared.'}</p>${used && html`<div class="pad"><button class="btn ghost" onClick=${back}>Take back what was shared</button></div>`}</${Sec}>`;
}
export function Devices() {
  useStore(); const [k, setK] = useState(S.profile.watch?.brand || (IPHONE ? 'apple' : 'samsung')), [r, setR] = useState(() => inbox.take()), [say, setSay] = useState(''), [bad, setBad] = useState(''), H = HOW[k], last = S.profile.watch, has = Object.values(S.days).some(d => d.from) || S.workouts.some(w => String(w.id).startsWith('wt-')) || S.bodyweight.some(b => b.src) || S.workouts.some(w => w.track) || Object.values(S.diary).some(d => d.items.some(i => i.from)), ready = native?.health() === 'ready', here = native?.open;
  const pick = async () => { const f = await pickFiles(ACCEPT); if (!f.length) return; setBad(''); setSay('Opening your files'); try { setR(await readFiles(f, setSay)); } catch (e) { setBad(e.message || 'Those files could not be read.'); } setSay(''); };
  const folder = async () => { const f = await pickFiles('application/x-ledger-folder'); if (!f.length) { if (native.bare()) setBad('That folder has nothing from Samsung Health in it. Choose the one called Samsung Health inside Download, or make the download again.'); return; } setBad(''); setSay('Opening your files'); try { setR(await readFiles(f, setSay)); } catch (e) { setBad(e.message || 'Those files could not be read.'); } setSay(''); };
  /** Asks again first, as a newer Ledger may read kinds it was never allowed. Anything already allowed is not asked about. */
  const w0 = S.profile.watch, linked = ready && (w0?.auto != null || w0?.src === 'Health Connect'), direct = !!(native?.sam && w0?.sam);
  const bring = async () => { setBad(''); try { if (linked) await native.ask().catch(() => {}); if (direct) await native.sam.ask().catch(() => {}); const x = await everything(setSay); if (x.from) setR(x); else setBad('Nothing came back. Follow the steps under A year missing or thin.'); } catch (e) { setBad(e.message); } setSay(''); };
  const brand = v => { setK(v); saveProfile({ watch: { ...S.profile.watch, brand: v } }); }, open = () => here(k) || toast(`${H.app} is not on this phone. You can get it from the Play Store.`);
  const remove = () => confirmSheet({ title: 'Remove watch data?', body: 'Routes, nights, steps, heart rate, weights, workouts and meals that came from a watch or another app are taken out. Anything you typed in stays.', yes: 'Remove watch data', run: async () => { const o = without(S); try { await applyWatch({ diary: o.diary, days: o.days, gone: o.gone, bodyweight: o.bodyweight, workouts: o.workouts, drop: o.drop }); native?.garmin?.forget(); saveProfile({ watch: null }); toast('Watch data removed'); } catch { toast('It could not be removed. Nothing was changed.'); } } });
  const tree = H.folder && native?.bare, files = html`<div class="pad-x"><${Steps} l=${tree ? [...H.file.slice(0, -1), H.folder] : H.file} /></div>${tree ? html`<div class="pad stack"><button class="btn primary xl" onClick=${folder}>Choose folder</button><button class="btn ghost" onClick=${pick}>Choose files or a zip</button></div>` : html`<div class="pad"><button class=${native ? 'btn' : 'btn primary xl'} onClick=${pick}>Choose files</button></div>`}<p class="note pad-x">Files are read on this phone and never sent anywhere. Do it again whenever you like: only what is new is added, and figures you typed in stay as they are.</p>`;
  return html`<main><${Head} back="wellbeing" title="Watches and health data" sub=${last?.last ? `${last.src}, updated ${ago(last.last)}` : ''} />
    ${bad && html`<div class="pad-x"><p class="err" role="alert">${bad}</p></div>`}
    ${say ? html`<div class="pad reading" role="status"><span class="spin"></span><b>${say}</b><p class="mut">Years of data can take a few minutes. Keep this page open. It stays on this phone.</p></div>` : r ? html`<${Preview} r=${r} done=${() => setR(null)} />` : html`
    ${native?.garmin && (k === 'garmin' || native.garmin.on()) && html`<${GarminLink} setR=${setR} setBad=${setBad} setSay=${setSay} />`}
    ${native && !(k === 'garmin' && native.garmin && !linked) && html`<${Live} setR=${setR} setBad=${setBad} setSay=${setSay} />`}
    <${Held} bring=${linked || direct ? bring : null} />
    <${Sec} title=${native ? 'Set up your app or watch' : 'Bring your data in'}><div class="pad-x"><div class="chips flush" role="group" aria-label="Which app">${BRANDS.map(([v, t]) => html`<button key=${v} aria-pressed=${v === k} onClick=${() => brand(v)}>${t}</button>`)}</div><p class="note flush mt">${html`<b>${H.app}.</b> ${H.for}`}</p></div>
      ${H.web && !native ? html`<div class="pad-x"><p class="note flush mt">${H.web}</p></div>` : ''}${native?.garmin && k === 'garmin' ? html`<${Fold} title="Through Health Connect instead" sub="No key needed, but it brings less"><${Steps} l=${H.live} /><p class="note flush">${H.know}</p>${!linked && ready !== false && html`<button class="btn" onClick=${async () => { try { if (await native.ask()) { saveProfile({ watch: { ...S.profile.watch, auto: true } }); const x = await everything(setSay); setSay(''); if (x.from) setR(x); else toast('Connected. There is nothing in Health Connect yet.'); } } catch (e) { setSay(''); setBad(e.message); } }}>Connect Health Connect</button>`}</${Fold}><${Fold} title="From a file" sub="Everything Garmin has, but only up to the day you ask"><div class="flushm">${files}</div></${Fold}>` : native && H.live ? html`<div class="pad-x"><${Steps} l=${H.live} /><p class="note flush">${H.know}</p></div>${here && html`<div class="pad"><button class="btn" onClick=${open}>${`Open ${H.app}`}</button></div>`}<details class="older"><summary>Bring in older history from a file</summary>${files}</details>` : html`${H.know && !H.live && !H.web && html`<div class="pad-x"><p class="note flush">${H.know}</p></div>`}${files}`}</${Sec}>
    ${native?.sam && k === 'samsung' && html`<${Straight} setR=${setR} setSay=${setSay} />`}
    ${ready && native.askGive && html`<${Share} setBad=${setBad} />`}
    ${!native && html`<${Sec} title="Can it update by itself?"><p class="pad-x mut">In the Ledger app for Android, yes. It links straight to Garmin Connect, and to Samsung Health, Google Health, Oura, Strava and Polar Flow through Health Connect, updates each time you open it, and can share your workouts and meals back. A web page is not allowed to, on Android or iPhone, so here it is a file every so often.</p></${Sec}>`}
    ${has && html`<div class="pad"><button class="btn ghost" onClick=${remove}>Remove watch data</button></div>`}`}</main>`;
}
