// Backups that look after themselves: what the phone sends away, how often to ask, and the copies kept here.
import { html, useState, useEffect, Icon, Sec, Seg, Toggle, toast, sendFile, confirmSheet, openSheet, closeSheet } from '../ui/kit.js';
import { S, saveProfile } from '../lib/store.js';
import { native } from '../lib/native.js';
import { today, iso, ago, fFull } from '../lib/dates.js';
import { many } from '../lib/stats.js';
import * as K from '../lib/safe.js';
import { restoreText, saved } from './settings.js';
export function useAuto() { const [, set] = useState(0); useEffect(() => K.onAuto(() => set(n => n + 1)), []); return K.auto; }
const on = ms => ago(iso(new Date(ms)));
/** One line on how safe the log is right now. */
export function safety(p, a) {
  if (a?.lost) return 'The backup folder is gone';
  if (K.covered(a)) return a.folder && Date.now() - a.put < 4 * 864e5 ? `Copied to ${a.folder} ${on(a.put)}` : `Your phone backed it up ${on(a.taken)}`;
  return p.lastBackup ? `Last backup ${ago(p.lastBackup)}${p.sinceBackup ? `, ${many(p.sinceBackup, 'workout')} since` : ''}` : 'Not backed up yet';
}
/** Android only: the two ways copies leave Ledger without being asked. */
export function Auto() {
  const a = useAuto(), [busy, set] = useState(false); if (!native?.keep || !a) return null;
  const run = async (f, ok) => { set(true); try { const r = await f(); K.setAuto(r); if (ok(r)) { await K.copyNow({ force: true }); toast('Done. The first copy is made.'); } } catch (e) { toast(e.message, { ms: 7000 }); native.keep.state().then(K.setAuto, () => {}); } set(false); };
  return html`<${Sec} title="Automatic backups"><${Toggle} key=${'p' + a.phone + busy} label="In your phone’s own backup" sub=${a.phone ? a.taken ? `Last taken ${on(a.taken)}` : 'Waiting for your phone to take it, usually overnight while charging' : 'Comes back by itself when you set up a new Android phone'} on=${a.phone} onChange=${v => run(() => native.keep.phone(v), r => r.phone)} />
    ${a.phone && html`<p class="note pad-x">${a.locked ? 'Your phone encrypts it before it goes to your Google account. Check that backup is switched on: open your phone’s settings and search for “backup”.' : 'Your phone needs a screen lock for this. Without one it cannot encrypt the copy, so it is not sent.'}</p>`}
    <button class="src conn" disabled=${busy} onClick=${() => run(() => native.keep.folder(true), r => r.folder && r.folder !== a.folder)}><span class="lk"><${Icon} n="save" /></span><span class="grow"><b>${a.folder ? `In the folder ${a.folder}` : a.lost ? 'The backup folder is gone' : 'In a folder'}</b><small>${a.folder ? `${a.put ? `Last copy ${on(a.put)}. ` : ''}The newest seven days are kept` : a.lost ? 'It was moved or deleted. Tap to choose another' : 'A file each day. Pick a memory card or a synced folder, so it is safe if the phone is not'}</small></span><${Icon} n="next" s="18" /></button>
    ${(a.folder || a.lost) && html`<div class="pad"><button class="btn" disabled=${busy} onClick=${() => run(() => native.keep.folder(false), () => false)}>Stop using ${a.folder ? 'this folder' : 'a folder'}</button></div>`}</${Sec}>`;
}
export const Every = ({ p }) => html`<div class="pad-x"><div class="field"><span>Remind me to save a backup</span><${Seg} label="Remind me to save a backup" value=${p.backEvery || 14} options=${[[7, 'Weekly'], [14, '2 weeks'], [30, 'Monthly']]} onChange=${backEvery => saveProfile({ backEvery })} /></div></div>`;
const about = c => `${many(c.n, 'workout')}${c.food ? ` and ${many(c.food, 'day')} of food` : ''}`, title = c => c.why || `${fFull(c.day)}, ${new Date(c.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
/** Copies kept on this phone, for undoing something that went wrong. */
export function Copies() {
  const [l, set] = useState(null), load = () => K.copies().then(set, () => set([])); useEffect(() => { load(); }, [S.workouts.length]);
  const open = c => openSheet(() => html`<div class="pad"><h2>${title(c)}</h2><p class="mut">${about(c)}. ${c.why ? `Made on ${fFull(c.day)}.` : ''}</p><div class="stack"><button class="btn primary" onClick=${() => closeSheet(async () => { try { await restoreText(await K.textOf(c)); } catch { toast('That copy could not be read. Choose another.'); } })}>Go back to this copy</button><button class="btn" onClick=${() => closeSheet(async () => { if (await sendFile(await K.textOf(c), `ledger-backup-${c.day}.json`, 'application/json')) { if (c.day === today() && !c.why) saved(); toast('Copy saved as a file.'); } })}>Save it as a file</button></div></div>`, { label: 'A copy on this phone' });
  return html`<${Sec} title="Copies on this phone"><p class="note pad-x">Ledger makes one after each workout and once a day. They undo mistakes. They do not help if the phone is lost.</p>${l?.map(c => html`<button class="pick" onClick=${() => open(c)}><span class="grow"><span>${title(c)}</span><small>${about(c)}</small></span><${Icon} n="next" s="18" /></button>`)}${l && !l.length && html`<p class="note pad">The first one is made a few seconds after you log something.</p>`}</${Sec}>`;
}
/** Shown on a new phone whose backup brought a copy back. */
export function Found() {
  const [c, set] = useState(null); useEffect(() => { native?.keep?.found().then(t => { if (t) { const b = JSON.parse(t); set({ t, b }); } }).catch(() => {}); }, []); if (!c) return null;
  return html`<div class="card"><h2>Your log is here</h2><p class="mut">Your phone’s backup brought back a copy from ${fFull(c.b.saved.slice(0, 10))}, with ${many(c.b.workouts?.length || 0, 'workout')}.</p><button type="button" class="btn primary xl" onClick=${async () => { if (await restoreText(c.t, false)) native.keep.phone(true).then(K.setAuto, () => {}); }}>Bring it back</button></div>`;
}
