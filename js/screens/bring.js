// One way in for every file: works out which app it came from, shows what is inside, and asks before keeping it.
import { html, useState, Icon, Seg, Toggle, openSheet, closeSheet, toast, go, pickFiles, confirmSheet } from '../ui/kit.js';
import { S, ex, exMap, applyImport, dropWorkouts, saveProfile } from '../lib/store.js';
import { readFiles, unzip } from '../lib/watch.js';
import { isGym, readGym, planMove } from '../lib/moving.js';
import { readFitNotes, mergeImport } from '../lib/model.js';
import { thousands } from '../lib/stats.js';
import { fFull } from '../lib/dates.js';
import { openText } from './pass.js';
import { restoreText } from './settings.js';
export const ACCEPT = '.csv,.json,.zip,.xml,.gpx,.tcx,.fit,.gz,.txt,text/csv,application/json,application/zip,application/xml,text/xml,application/gzip,application/octet-stream,application/gpx+xml,application/vnd.garmin.tcx+xml,text/plain';
/** What a file from a watch held, waiting for the page that shows it. */
export const inbox = { r: null, take() { const r = this.r; this.r = null; return r; } };
const plural = (n, w) => `${thousands(n)} ${w}${n === 1 ? '' : 's'}`;
function MoveSheet({ text, first, then }) {
  const [unit, setUnit] = useState('kg'), [match, setMatch] = useState(true), [busy, setBusy] = useState(false), g = unit === 'kg' ? first : readGym(text, unit), p = planMove(g, S.exercises, S.workouts, match), n = p.workouts.length, name = g.app;
  const run = async () => { setBusy(true); try { await applyImport(p); closeSheet(() => { toast(`${plural(n, 'workout')} brought in`, { action: 'Undo', run: () => dropWorkouts(p.workouts.map(w => w.id)) }); then ? then() : go('history'); }); } catch { setBusy(false); toast('Your phone refused to save it, often because it is out of space. Nothing was changed.', { ms: 7000 }); } };
  return html`<div class="pad"><h2>${name === 'your file' ? 'Found in your file' : `Found in ${name}`}</h2><p class="mut">${`${plural(g.workouts.length, 'workout')} with ${plural(g.sets, 'set')}, ${fFull(g.workouts[0].date)} to ${fFull(g.workouts.at(-1).date)}. Nothing is saved yet.`}</p>
    ${g.ask && html`<div class="field"><span>The file does not say. What were your weights in?</span><${Seg} label="Weights in" value=${unit} onChange=${setUnit} options=${[['kg', 'Kilograms'], ['lb', 'Pounds']]} /></div>`}
    ${p.known > 0 && html`<p>${`${plural(p.known, 'workout')} already here from last time.`}</p>`}${p.kept > 0 && html`<p>${`${plural(p.kept, 'workout')} left out, because Ledger already has training on ${p.kept === 1 ? 'that day' : 'those days'}.`}</p>`}</div>
    <${Toggle} label="Use Ledger’s exercises" sub="So the moving diagrams, muscles and records join up" on=${match} onChange=${setMatch} />
    <div class="pad">${match && p.pairs.length > 0 && html`<details class="older"><summary>${`${plural(p.pairs.length, 'name')} matched`}</summary><div class="pairs">${p.pairs.map(([a, id]) => html`<p key=${a}><span>${a}</span><b>${S.exercises.find(e => e.id === id)?.name || p.exercises.find(e => e.id === id)?.name || id}</b></p>`)}</div></details>`}${p.fresh.length > 0 && html`<details class="older"><summary>${`${plural(p.fresh.length, 'exercise')} added as new`}</summary><p class="note flush">${p.fresh.map(e => e.name).join(', ')}. You can merge one into another from its page in Exercises.</p></details>`}
    <div class="stack mt"><button class="btn primary xl" disabled=${!n || busy} onClick=${run}>${busy ? 'Saving' : n ? `Bring in ${plural(n, 'workout')}` : 'Nothing new to add'}</button><button class="btn ghost" onClick=${() => closeSheet()}>Cancel</button></div></div>`;
}
async function fitNotes(text, then) {
  const p = readFitNotes(text), r = mergeImport(p, S.exercises, S.workouts); await applyImport(r); const n = r.added + r.refreshed;
  toast(n ? `${thousands(r.added)} training days imported${r.refreshed ? `, ${r.refreshed} updated` : ''}${r.kept ? `. ${r.kept} days already in Ledger were left as they are` : ''}` : 'Everything in this file is already in Ledger.', { ms: 6000 }); if (p.skipped) toast(`${p.skipped} rows had no date or exercise and were skipped.`); then?.();
}
/** `then` runs after gym history is saved. `say` is told what is happening. */
export async function bring(files, { then, say } = {}) {
  if (!files.length) return; const one = files.length === 1 ? files[0] : null;
  try {
    if (one && one.size < 6e7 && /\.(csv|txt|json|tsv)$/i.test(one.name)) {
      const text = await one.text(), t = text.trimStart();
      if (t[0] === '{' && /"app"\s*:\s*"ledger"/.test(t.slice(0, 200))) { if (/"kind"\s*:\s*"backup"/.test(t.slice(0, 300))) await restoreText(text, !!S.profile); else openText(text); return; }
      if (isGym(text)) { const first = readGym(text); openSheet(() => html`<${MoveSheet} text=${text} first=${first} then=${then} />`, { label: 'Bring in your workouts' }); return; }
      if (/^\ufeff?"?date"?,"?exercise"?,"?category/i.test(text)) return void await fitNotes(text, then);
    }
    // A gym app's file may arrive inside a zip.
    if (one && /\.zip$/i.test(one.name) && one.size < 5e7) { const l = await unzip(one); if (l.length < 4) for (const f of l) if (/\.csv$/i.test(f.name) && isGym(await f.head())) return bring([new File([await f.text()], f.name)], { then, say }); }
    inbox.r = await readFiles(files, say); if (!S.profile) then?.(); go('devices');
  } catch (e) { toast(e.message || 'That file could not be read. Nothing was changed.', { ms: 8000 }); }
  finally { say?.(''); }
}
export const choose = o => pickFiles(ACCEPT).then(l => bring(l, o));
export const moved = () => S.workouts.filter(w => w.src === 'moved');
export const removeMoved = () => { const l = moved(); confirmSheet({ title: 'Take these workouts out?', body: `${plural(l.length, 'workout')} brought in from ${[...new Set(l.map(w => w.from))].join(' and ')} will be removed. Any you have edited since stay, and so do the exercises.`, yes: 'Take them out', run: () => dropWorkouts(l.map(w => w.id)).then(() => toast('Taken out')) }); };
