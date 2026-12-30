// A cheaper version of this week's meals: which to change, what each saves, and what the shopping comes to after.
import { html, useState, useMemo, Icon, openSheet, closeSheet, toast } from '../ui/kit.js';
import { S, saveEat, clone } from '../lib/store.js';
import { today, addDays, daysBetween, fWeekday } from '../lib/dates.js';
import { cheaper, trade, ahead, shopping } from '../lib/eat.js';
import * as C from '../lib/cost.js';
import { own } from '../lib/prices.js';
import { targetFor } from './daytarget.js';
const SLOT = { b: 'breakfast', l: 'lunch', d: 'dinner', s: 'snack' };
/** What a set of days comes to at the till, with anything already ticked off left out. */
const till = (book, prices) => { const e = S.eat, people = e.opts?.people || 1, picks = (e.picks || []).filter(p => book.map.has(p.r)).map(p => ({ r: p.r, x: p.x / people })); return days => shopping([...days, picks], book.recipes, book.ing, book.aisles, { people }).groups.flatMap(g => g.rows).reduce((a, r) => a + (e.ticks?.[r.k] ? 0 : C.rowCost(r.k, r.g, book.ing, prices, own())), 0); };
function Cheaper({ book, prices }) {
  const e = S.eat, now = today(), off = Math.max(0, daysBetween(e.start, now)), base = e.start > now ? e.start : now, days = useMemo(() => ahead(e, now), []), total = useMemo(() => till(book, prices), []), before = useMemo(() => total(days), []), b = S.profile.budget, wk = b?.goal > 0 ? C.weekSpend(b, now) : null;
  const l = useMemo(() => cheaper({ days, recipes: book.recipes, opts: e.opts || {}, per: r => C.portion(r, book.ing, prices, own()), total, target: d => targetFor(addDays(base, d)), max: 8 }), []), [no, setNo] = useState([]), on = l.filter((_, i) => !no.includes(i)), after = useMemo(() => total(trade(days, on)), [no]);
  if (!l.length) return html`<div class="pad"><h2>About as cheap as it gets</h2><p class="mut">Nothing else that suits you would bring this week’s shopping down by much. The list comes to about ${C.pounds(before, true)}.</p><button class="btn primary" onClick=${() => closeSheet()}>Done</button></div>`;
  const save = () => closeSheet(() => { const was = clone(S.eat), q = clone(S.eat), left = trade(days, on); left.forEach((d, k) => { let n = 0; q.days[off + k] = q.days[off + k].map(m => !k && off && m.left ? m : d[n++]); }); saveEat(q); toast(`${on.length} ${on.length === 1 ? 'meal' : 'meals'} changed`, { action: 'Undo', run: () => saveEat(was) }); });
  return html`<div class="pad flat"><h2>A cheaper week</h2><div class="big2 cheap2"><div><b>${C.pounds(after, true)}</b><span>to buy, with these changes</span></div><div><b>${C.pounds(before, true)}</b><span>as it is now</span></div></div>${wk && html`<p class="mut">${wk.left >= after ? `That fits the ${C.pounds(wk.left, true)} left in this week’s budget.` : wk.left > 0 ? `You have ${C.pounds(wk.left, true)} left in this week’s budget, so it is still ${C.pounds(after - wk.left, true)} over.` : 'This week’s budget is already spent.'}</p>`}</div>
    <div class="blk">${l.map((s, i) => { const a = book.map.get(s.was), z = book.map.get(s.r), yes = !no.includes(i); return html`<button class=${'cheapr' + (yes ? ' on' : '')} key=${s.d + '-' + s.i} role="checkbox" aria-checked=${yes} onClick=${() => setNo(yes ? [...no, i] : no.filter(x => x !== i))}><i><${Icon} n="check" s="18" /></i><span class="grow"><small>${fWeekday(addDays(base, s.d))} ${SLOT[days[s.d][s.i].slot]}</small><b>${z.name}</b><small>Instead of ${a.name.charAt(0).toLowerCase() + a.name.slice(1)}</small></span><span class="num">${C.pounds(s.save)} less</span></button>`; })}</div>
    <p class="note pad-x">Each one suits how you eat and has at least most of the protein. Savings are at average UK prices.</p><div class="foot"><button class="btn primary" disabled=${!on.length} onClick=${save}>${on.length ? `Change ${on.length} ${on.length === 1 ? 'meal' : 'meals'}` : 'Pick a meal to change'}</button></div>`;
}
export const cheaperSheet = (book, prices) => openSheet(() => html`<${Cheaper} book=${book} prices=${prices} />`, { label: 'A cheaper week' });
/** Offered only when there is a week to change. */
export const CheaperButton = ({ book, prices }) => book && prices && S.eat?.days && ahead(S.eat, today()).length > 0 ? html`<div class="pad-x"><button class="btn" onClick=${() => cheaperSheet(book, prices)}><${Icon} n="repeat" s="20" />Make this week cheaper</button></div>` : '';
