// Things one phone hands to another: a programme, a recipe or a class, as a small file or a piece of text.
// Whatever arrives came from outside, so it is rebuilt field by field. Nothing in it is trusted or run.
import { makeExercise, exerciseId, CATEGORIES } from './muscles.js';
import { DO, CLASSES } from './classes.js';
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n) : '', num = (v, lo, hi, d) => { const n = typeof v === 'number' ? v : NaN; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; }, int = (...a) => Math.round(num(...a)), list = (v, n) => Array.isArray(v) ? v.slice(0, n) : [], pick = (v, ok, d) => ok.includes(v) ? v : d;
const wrap = (kind, name, data) => JSON.stringify({ app: 'ledger', kind, version: 1, name, ...data });
/** Lift goals, runs and events are worked out from one person’s own numbers, so they are not for passing on. */
export const canPass = p => !p.kind && !p.goal && !p.goals && !p.days.some(d => d.items.some(i => i.role));
export function passPlan(p, exMap) {
  const ids = [...new Set(p.days.flatMap(d => d.items.map(i => i.ex)))], at = new Map(ids.map((x, i) => [x, i])), { name, weeks, aim, level, prog, classes, mins, easy, kit, phases, on7 } = p;
  return wrap('plan', name, { plan: { weeks, aim, level, prog, classes, mins, easy, kit, phases, on7, days: p.days.map(d => ({ name: d.name, cls: d.cls, then: d.then, items: d.items.map(({ ex, sets, lo, hi, rest, mins, pair, slot, wk, ph, end }) => ({ x: at.get(ex), sets, lo, hi, rest, mins, pair, slot, wk, ph, end })) })) }, exercises: ids.map(id => ({ name: exMap.get(id)?.name || id, category: exMap.get(id)?.category || 'Other' })) });
}
export const passRecipe = f => wrap('recipe', f.name, { recipe: { per: f.per, v5: f.v5, unit: f.unit, rec: { portions: f.rec.portions, steps: f.rec.steps, print: f.rec.print, items: f.rec.items.map(i => ({ g: i.g, f: { name: i.f.name, per: i.f.per, unit: i.f.unit, veg: i.f.veg } })) } } });
export const passClass = c => wrap('class', c.name, { class: { kind: c.kind, level: c.level, sub: c.sub, about: c.about, blocks: c.blocks } });
/** Someone else's half of a workout done on this phone, and this person's latest weights for training on another. */
const named = (l, exMap) => l.map(e => ({ name: exMap.get(e.ex)?.name || e.ex, category: exMap.get(e.ex)?.category || 'Other', ...(e.date && { date: e.date }), sets: e.sets.map(({ w, r, d, t, warm, left }) => ({ w, r, d, t, warm, left })) }));
export const passWorkout = (t, exMap) => wrap('workout', t.name || 'Workout', { workout: { id: t.id, date: t.date, start: t.start, end: t.end, entries: named(t.entries, exMap) } });
/** Portions of a batch someone else cooked, for the days they will be eaten. */
export const passMeals = p => wrap('meals', p.name, { food: { rid: p.f.rid, per: p.f.per, v5: p.f.v5 }, pot: p.id, meals: p.meals.map(m => ({ date: m.date, meal: m.meal, g: p.g })) });
export const passNumbers = (n, exMap) => wrap('numbers', n.name, { list: named(n.list, exMap) });
const day = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
const someSets = l => list(l, 30).filter(s => s && typeof s === 'object').map(s => ({ w: num(s.w, 0, 1000, 0), r: int(s.r, 0, 1000, 0), ...(s.d > 0 && { d: num(s.d, 0, 1000, 0) }), ...(s.t > 0 && { t: int(s.t, 0, 86400, 0) }), ...(s.warm === true && { warm: true }), ...(typeof s.left === 'number' && { left: int(s.left, 0, 4, 0) }) }));
const dose = i => { const o = { sets: int(i.sets, 1, 20, 3), lo: int(i.lo, 1, 100, 8), hi: int(i.hi, 1, 100, 12), rest: int(i.rest, 0, 600, 90) }; if (o.hi < o.lo) o.hi = o.lo; if (i.mins != null) o.mins = int(i.mins, 1, 180, 10); if (i.pair) o.pair = true; return o; };
export function cleanClass(c, name) {
  const blocks = list(c?.blocks, 12).filter(Array.isArray).map(b => [str(b[0], 40) || 'Block', int(b[1], 1, 10, 1), int(b[2], 10, 300, 40), int(b[3], 0, 120, 10), str(b[4], 400).split(' ').filter(m => Object.hasOwn(DO, m)).slice(0, 20).join(' ')]).filter(b => b[4]);
  return blocks.length ? { name: str(name, 40) || 'Class', kind: pick(c.kind, ['low', 'move', 'sweat', 'finish'], 'low'), level: pick(c.level, ['new', 'some', 'lots'], 'some'), sub: str(c.sub, 60), about: str(c.about, 300), blocks } : null;
}
const per8 = v => Array.isArray(v) && v.length >= 8 ? v.slice(0, 40).map(x => num(x, 0, 1e4, 0)) : null;
const NOPE = 'That is not something shared from Ledger. Ask for the file or text again, and copy all of it.';
/** Reads a shared file or pasted text. Gives { kind, name, value, added } or throws a message fit to show. */
export function readPass(text, exercises) {
  let b; try { b = JSON.parse(String(text).trim().replace(/^[^{]*(?=\{)/, '').replace(/[^}]*$/, '')); } catch { throw new Error(NOPE); }
  if (b?.app !== 'ledger') throw new Error(NOPE); if (b.kind === 'backup') throw new Error('That is a full backup, not something shared. Use “Restore a backup” in your settings instead.');
  if (b.version > 1) throw new Error('This came from a newer version of Ledger. Update the app, then open it again.');
  const name = str(b.name, 60) || 'Shared with you', none = { added: [] };
  if (b.kind === 'class') { const c = cleanClass(b.class, name); if (!c) throw new Error('That class has no moves this version of Ledger knows.'); return { ...none, kind: 'class', name: c.name, value: c }; }
  if (b.kind === 'recipe') {
    const r = b.recipe, per = per8, p = per(r?.per); if (!p || !r.rec) throw new Error('That recipe is incomplete, so it was not added. Ask for it again.');
    return { ...none, kind: 'recipe', name, value: { name, src: 'm', brand: '', unit: 'portion', per: p, v5: num(r.v5, 0, 20, 0), rec: { portions: num(r.rec.portions, .5, 50, 1), steps: typeof r.rec.steps === 'string' ? r.rec.steps.slice(0, 8000) : '', ...(per(r.rec.print) && { print: per(r.rec.print) }), items: list(r.rec.items, 60).filter(i => i?.f && str(i.f.name, 80) && per(i.f.per)).map((i, n) => ({ g: num(i.g, 0, 2e4, 0), f: { id: `s${n}`, src: 'c', name: str(i.f.name, 80), per: per(i.f.per), unit: pick(i.f.unit, ['g', 'ml', 'portion'], 'g'), ...(i.f.veg && { veg: 1 }) } })) } } };
  }
  if (b.kind === 'plan') {
    const q = b.plan, by = new Map(), added = []; for (const e of exercises) { by.set(e.id, e); by.set(exerciseId(e.name), e); (e.aliases || []).forEach(a => by.set(a, e)); }
    const ids = list(b.exercises, 200).map(x => { const n = str(x?.name, 80); if (!n) return null; let e = by.get(exerciseId(n)); if (!e) { e = makeExercise(n, CATEGORIES.includes(x.category) ? x.category : 'Other'); added.push(e); by.set(e.id, e); } return e.id; });
    const weeks = int(q?.weeks, 1, 52, 8), known = l => { const m = list(l, 52).map(k => CLASSES.some(c => c.id === k) ? k : ''); return m.some(Boolean) ? m : null; };
    const days = list(q?.days, 7).map(d => ({ name: str(d?.name, 40) || 'Session', ...(known(d?.cls) && { cls: known(d.cls) }), ...(known(d?.then) && { then: known(d.then) }), items: list(d?.items, 30).filter(i => i && ids[i.x]).map(i => ({ ex: ids[i.x], ...dose(i), ...(i.slot && { slot: str(i.slot, 20) }), ...(Array.isArray(i.wk) && i.wk.length && { wk: i.wk.slice(0, 52).map(v => Array.isArray(v) ? [int(v[0], 1, 20, 3), int(v[1], 1, 100, 8), ...(typeof v[2] === 'number' ? [num(v[2], 0, 1.2, .7)] : [])] : null) }), ...(Array.isArray(i.ph) && i.ph.length && { ph: i.ph.slice(0, 8).filter(Boolean).map(h => ({ from: int(h.from, 0, 51, 0), to: int(h.to, 0, 51, weeks - 1), ...dose(h) })), end: int(i.end, 0, 51, weeks - 1) }) })) })).filter(d => d.items.length || d.cls);
    if (!days.length) throw new Error('That programme has no sessions in it, so it was not added.');
    const phases = list(q.phases, 8).filter(Boolean).map(h => ({ name: str(h.name, 30) || 'Phase', note: str(h.note, 200), from: int(h.from, 0, 51, 0), to: int(h.to, 0, 51, weeks - 1) }));
    return { kind: 'plan', name, added, value: { name, weeks, aim: pick(q.aim, ['muscle', 'strength', 'lean', 'fit'], 'fit'), level: pick(q.level, ['new', 'some', 'lots'], 'some'), ...(q.classes && { classes: true }), ...(q.mins && { mins: int(q.mins, 5, 180, 45) }), ...(Array.isArray(q.easy) && { easy: list(q.easy, 52).map(n => int(n, 0, 51, 0)) }), ...(phases.length && { phases }), kit: list(q.kit, 10).map(k => str(k, 20)).filter(Boolean), focus: [], skip: [], on7: [...new Set(list(q.on7, 7).map(n => int(n, 0, 6, 0)))].sort(), days } };
  }
  if (b.kind === 'meals') {
    const p = per8(b.food?.per), meals = list(b.meals, 30).filter(m => m && day(m.date) && ['b', 'l', 'd', 's'].includes(m.meal)).map(m => ({ date: m.date, meal: m.meal, g: num(m.g, 25, 1000, 100) })); if (!p || !meals.length) throw new Error('There are no meals in that, so nothing was added.');
    const rid = str(b.food.rid, 60).replace(/[^a-z0-9-]/g, ''); return { kind: 'meals', name, added: [], value: { pot: str(b.pot, 40).replace(/[^\w-]/g, ''), meals, f: { id: 'r' + rid, src: 'r', rid, name, brand: '', per: p, unit: 'portion', v5: num(b.food.v5, 0, 20, 0) } } };
  }
  if (b.kind === 'workout' || b.kind === 'numbers') {
    const by = new Map(), added = []; for (const e of exercises) { by.set(e.id, e); by.set(exerciseId(e.name), e); (e.aliases || []).forEach(a => by.set(a, e)); }
    const entries = list(b.kind === 'workout' ? b.workout?.entries : b.list, 200).map(x => { const n = str(x?.name, 80), sets = someSets(x?.sets); if (!n || !sets.length) return null; let e = by.get(exerciseId(n)); if (!e) { e = makeExercise(n, CATEGORIES.includes(x.category) ? x.category : 'Other'); added.push(e); by.set(e.id, e); } return { ex: e.id, sets, date: day(x.date) }; }).filter(Boolean);
    if (!entries.length) throw new Error('There are no sets in that, so nothing was added.');
    if (b.kind === 'numbers') return { kind: 'numbers', name, added, value: Object.fromEntries(entries.map(e => [e.ex, { date: e.date || '2000-01-01', sets: e.sets }])) };
    const date = day(b.workout.date); if (!date) throw new Error('That workout has no date, so it was not added.'); const start = num(b.workout.start, 0, 4e12, 0), end = num(b.workout.end, 0, 4e12, 0);
    return { kind: 'workout', name, added, value: { id: str(b.workout.id, 40).replace(/[^\w-]/g, ''), date, ...(start && end > start && end - start < 432e5 && { start, end }), name: name === 'Workout' ? '' : name, note: '', src: 'ledger', entries: entries.map(({ ex, sets }) => ({ ex, sets, note: '' })) } };
  }
  if (b.kind === 'routine') return { ...none, kind: 'routine', name, value: null };
  throw new Error(NOPE);
}
