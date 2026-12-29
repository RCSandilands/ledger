// The strip at the top of an area, so each of its main pages is one tap from the others.
import { html, useRef, useLayoutEffect } from './kit.js';
export const FOOD = [['food', 'Diary'], ['eat', 'Plan'], ['recipes', 'Recipes'], ['shopping', 'Shopping'], ['budget', 'Budget'], ['trends', 'Trends']], TRAIN = [['train', 'Next up'], ['programmes', 'Programmes'], ['classes', 'Classes'], ['exercises', 'Exercises'], ['history', 'History']], WELL = [['wellbeing', 'Today'], ['active', 'Activity'], ['clock', 'Day clock'], ['sleep', 'Sleep'], ['body', 'Body'], ['ready', 'Recovery'], ['review', 'Week'], ['years', 'Years']];
export function Areas({ of, at, label }) {
  const r = useRef(); useLayoutEffect(() => { const e = r.current, b = e?.querySelector('[aria-current]'); if (b) e.scrollLeft = b.offsetLeft - (e.clientWidth - b.offsetWidth) / 2; }, [at]);
  return html`<nav class="areas" ref=${r} aria-label=${label}>${of.map(([k, t]) => html`<a href=${'#/' + k} aria-current=${k === at ? 'page' : undefined} onClick=${e => { e.preventDefault(); if (location.hash !== '#/' + k) location.replace('#/' + k); }}>${t}</a>`)}</nav>`;
}
export const FoodTabs = ({ at }) => html`<${Areas} of=${FOOD} at=${at} label="Food" />`, TrainTabs = ({ at }) => html`<${Areas} of=${TRAIN} at=${at} label="Train" />`, WellTabs = ({ at }) => html`<${Areas} of=${WELL} at=${at} label="Wellbeing" />`;
