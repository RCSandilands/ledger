import { html, useState, useStore, Head, Icon, goBack, go, toast, confirmSheet, sendFile, pickFile } from '../ui/kit.js';
import { S, ex, exMap, saveRoutine, deleteRoutine, uid, saveExercise, clone, index } from '../lib/store.js';
import { makeRoutineFile, readRoutineFile } from '../lib/model.js';
import { pickExercise } from './picker.js';
import { startRoutine } from './common.js';
export async function importRoutine() {
  const f = await pickFile('.json,application/json'); if (!f) return;
  try { const r = readRoutineFile(await f.text(), S.exercises); r.added.forEach(saveExercise); const n = { id: uid(), name: r.name, items: r.items }; saveRoutine(n); go('routine/' + n.id); toast(`${r.name} added to your routines`); } catch (e) { toast(e.message); }
}
export function Routine({ id }) {
  useStore(); const saved = S.routines.find(r => r.id === id), fresh = id === 'new', [d, set] = useState(() => saved ? clone(saved) : { id: uid(), name: '', items: [] });
  if (!saved && !fresh) return html`<main><${Head} title="Routine not found" back="train" /></main>`;
  const up = o => set(v => ({ ...v, ...o })), item = (i, o) => up({ items: d.items.map((x, j) => j === i ? { ...x, ...o } : x) }), dirty = fresh || JSON.stringify(d) !== JSON.stringify(saved), ok = d.name.trim() && d.items.length;
  const move = i => { const a = [...d.items]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; up({ items: a }); }, save = () => { saveRoutine({ ...d, name: d.name.trim() }); toast('Routine saved'); if (fresh) location.replace('#/routine/' + d.id); };
  const Step = ({ v, on, min, max, label }) => html`<span class="stepper"><button aria-label=${`Fewer ${label}`} disabled=${v <= min} onClick=${() => on(v - 1)}>−</button><b>${v}</b><button aria-label=${`More ${label}`} disabled=${v >= max} onClick=${() => on(v + 1)}>+</button><small>${label}</small></span>`;
  return html`<main><${Head} back="train" title=${fresh ? 'New routine' : 'Routine'} right=${dirty ? html`<button class="btn sm primary" disabled=${!ok} onClick=${save}>Save</button>` : html`<button class="btn sm primary" onClick=${() => startRoutine(d)}>Start</button>`} />
    <div class="pad"><label class="field"><span>Name</span><input value=${d.name} placeholder="Push day" maxlength="60" onInput=${e => up({ name: e.target.value })} /></label></div>
    ${d.items.map((it, i) => html`<div class="ritem" key=${it.ex + i}><div class="grow"><span class="t">${ex(it.ex).name}</span><div class="steps"><${Step} v=${it.sets} min=${1} max=${20} label="sets" on=${v => item(i, { sets: v })} /><${Step} v=${it.reps} min=${1} max=${100} label="reps" on=${v => item(i, { reps: v })} /></div></div>
      ${i > 0 && html`<button class="iconbtn" aria-label=${`Move ${ex(it.ex).name} up`} onClick=${() => move(i)}><${Icon} n="up" s="20" /></button>`}<button class="iconbtn" aria-label=${`Remove ${ex(it.ex).name}`} onClick=${() => up({ items: d.items.filter((_, j) => j !== i) })}><${Icon} n="x" s="20" /></button></div>`)}
    <div class="pad stack"><button class="btn" onClick=${() => pickExercise(ids => up({ items: [...d.items, ...ids.map(id => ({ ex: id, sets: index().get(id)?.at(-1).sets.length || 3, reps: index().get(id)?.at(-1).sets.at(-1)?.r || 10 }))] }))}><${Icon} n="plus" />Add exercises</button>
      ${fresh ? html`<button class="btn ghost" onClick=${importRoutine}>Open a shared routine</button>` : html`<button class="btn" onClick=${() => sendFile(makeRoutineFile(d, exMap()), `${d.name.trim().replace(/[^\w -]/g, '') || 'routine'}.ledger.json`, 'application/json')}><${Icon} n="share" s="20" />Share routine</button>
      <button class="btn ghost" onClick=${() => confirmSheet({ title: 'Delete routine?', body: 'Workouts you logged with it stay in your history.', yes: 'Delete routine', run: () => { const r = saved; deleteRoutine(d.id); go('train'); toast('Routine deleted', { action: 'Undo', run: () => saveRoutine(r) }); } })}>Delete routine</button>`}</div>
    <p class="note pad">Weights are filled in from the last time you did each exercise.</p></main>`;
}
