// The strip at the top of an area, so each of its main pages is one tap from the others, and a button for everything else in it.
import { html, useRef, useLayoutEffect, Icon, openSheet, closeSheet, go } from './kit.js';
import { MENU, menuOf } from '../lib/menu.js';
import { S } from '../lib/store.js';
export const FOOD = [['food', 'Diary'], ['eat', 'Plan'], ['recipes', 'Recipes'], ['shopping', 'Shopping'], ['budget', 'Budget'], ['trends', 'Trends']], TRAIN = [['train', 'Next up'], ['run', 'Running'], ['programmes', 'Programmes'], ['classes', 'Classes'], ['exercises', 'Exercises'], ['history', 'History']], WELL = [['wellbeing', 'Overview'], ['health', 'Health'], ['sleep', 'Sleep'], ['active', 'Activity'], ['heat', 'Sauna'], ['body', 'Body'], ['ready', 'Recovery']];
/** Pages with a short name of their own in the strip while they are open. */
const EXTRA = { clock: 'Day clock', review: 'Week', years: 'Years', calm: 'Breathe', good: 'Good days' };
/** Every section of one area, in named groups. */
export const Sections = ({ area, at, on }) => html`${menuOf(area, S.profile).map(([g, l]) => html`<h3 class="menuh">${g}</h3><div class="menug">${l.map(([r, i, t]) => html`<button key=${r} aria-current=${r === at ? 'page' : undefined} onClick=${() => on(r)}><${Icon} n=${i} s="22" /><span>${t}</span></button>`)}</div>`)}`;
const here = () => location.hash.replace(/^#\/?/, '') || 'today';
export const allOf = area => openSheet(() => html`<div class="menus"><h2>${area}</h2><${Sections} area=${area} at=${here()} on=${r => closeSheet(() => go(r))} /><button class="btn menu-s" onClick=${() => closeSheet(() => go('search'))}><${Icon} n="search" s="20" />Search all of Ledger</button><button class="btn ghost" onClick=${() => closeSheet(() => go('help'))}>Help guide</button></div>`, { label: `Everything in ${area}` });
export function Areas({ of: main, at, label }) {
  const of = main.some(x => x[0] === at) || !EXTRA[at] ? main : [...main, [at, EXTRA[at]]];
  const r = useRef(); useLayoutEffect(() => { const e = r.current, b = e?.querySelector('[aria-current]'); if (b) e.scrollLeft = b.offsetLeft - (e.clientWidth - b.offsetWidth) / 2; }, [at]);
  return html`<div class="areaw"><nav class="areas" ref=${r} aria-label=${label}>${of.map(([k, t]) => html`<a key=${k} href=${'#/' + k} aria-current=${k === at ? 'page' : undefined} onClick=${e => { e.preventDefault(); if (location.hash !== '#/' + k) location.replace('#/' + k); }}>${t}</a>`)}</nav>${MENU[label] && html`<button class="areall" aria-label=${`Everything in ${label}`} aria-haspopup="dialog" onClick=${() => allOf(label)}><${Icon} n="grid" s="20" /><span aria-hidden="true">All</span></button>`}</div>`;
}
export const FoodTabs = ({ at }) => html`<${Areas} of=${FOOD} at=${at} label="Food" />`, TrainTabs = ({ at }) => html`<${Areas} of=${TRAIN} at=${at} label="Train" />`, WellTabs = ({ at }) => html`<${Areas} of=${WELL} at=${at} label="Wellbeing" />`;
