// Matches a few answers to the programmes in the app, and says why each one fits.
import { READY, RUNS, RIDES, SWIMS } from './programmes.js';
import { PHASED } from './phased.js';
import { CLASSPLANS, classById, minutesOf } from './classes.js';
export const WANT = [['strength', 'Get stronger', 'Heavier lifts, longer rests'], ['muscle', 'Build muscle', 'Shape and size, wherever you want it'], ['lean', 'Lose fat, keep muscle', 'Lifting plus getting out of breath'], ['fit', 'Feel fitter', 'A bit of everything'], ['low', 'Something gentle', 'Low impact, mat work and stretching'], ['run', 'Run', 'From nothing, or further and faster'], ['ride', 'Cycle', 'Back on the bike, a first 50 km, or faster'], ['swim', 'Swim', 'From single lengths to a mile']];
export const PLACE = [['gym', 'A gym'], ['home', 'Home, with dumbbells'], ['bells', 'Home, with kettlebells'], ['bands', 'Home, with bands'], ['none', 'Home, no kit']];
export const TIME = [[20, '20 minutes'], [30, '30'], [45, '45'], [60, 'An hour']];
const OUT = ['run', 'ride', 'swim'];
const aims = { strength: ['strength'], muscle: ['muscle'], lean: ['lean', 'fit'], fit: ['fit', 'lean'] }, rank = { new: 0, some: 1, lots: 2 };
function pool() {
  const place = r => !r.kit.length ? ['none', 'home', 'bells', 'bands', 'gym'] : r.kit[0] === 'kettlebell' ? ['bells', 'gym'] : r.kit[0] === 'bands' ? ['bands'] : r.kit.length === 1 && r.kit[0] === 'dumbbell' ? ['home', 'gym'] : ['gym'];
  return [...READY.map(r => ({ id: r.id, name: r.name, who: r.who, tag: r.tag, hers: r.hers, later: r.tag === 'later', level: r.level, days: [r.days], mins: r.mins, place: place(r), goals: aims[r.aim] || [r.aim], weeks: r.weeks, to: () => 'programme/' + r.id })),
    ...PHASED.map(r => ({ id: r.id, name: r.name, who: r.who, tag: r.tag, level: r.level, days: [3, 4, 5], mins: r.mins, homeMins: r.homeMins, place: ['gym', 'home'], goals: r.goals, weeks: r.weeks, phased: true, dated: r.dated, to: a => `programme/${r.id}/${Math.max(3, Math.min(5, a.days))}/${a.place === 'home' ? 'home' : 'gym'}` })),
    ...CLASSPLANS.map(c => ({ id: c.id, name: c.name, who: c.who, tag: c.tag, level: c.level, days: [c.days], mins: Math.max(...c.grid.flat().map(k => minutesOf(classById(k)))), place: ['none', 'home', 'bells', 'bands', 'gym'], goals: c.goals, weeks: c.weeks, cls: true, to: () => 'programme/' + c.id })),
    ...[...RUNS, ...RIDES, ...SWIMS].map(r => ({ id: r.id, name: r.name, who: r.who, tag: r.sport || 'run', level: r.easy || { to5k: 'new', to10k: 'some', fast5k: 'lots' }[r.id], days: [3], mins: 45, place: PLACE.map(p => p[0]), goals: [r.sport || 'run'], weeks: r.weeks.length, to: () => 'programme/' + r.id }))];
}
/** a: { want, place, days, mins, level, figure } */
export function find(a, n = 3) {
  return pool().filter(p => p.place.includes(a.place) && (OUT.includes(a.want) ? p.tag === a.want : !OUT.includes(p.tag)) && !(a.want === 'low' && !p.goals.includes('low')) && !(p.tag === 'hers' && a.figure !== 'female') && !(p.tag === 'his' && a.figure === 'female') && !(p.hers && a.figure !== 'female') && p.tag !== 'travel').map(p => {
    const off = Math.min(...p.days.map(d => Math.abs(d - a.days))), mins = a.place === 'home' && p.homeMins || p.mins, over = Math.max(0, mins - a.mins), lv = rank[p.level] - rank[a.level], hit = p.goals.includes(a.want), why = [];
    const s = (hit ? 6 - p.goals.indexOf(a.want) * .8 : 0) - off * 2.2 - over / 6 - Math.max(0, a.mins - mins) / 25 - (lv > 0 ? lv * 2.5 : -lv * 1) + (p.phased && a.level !== 'new' ? .8 : 0) + (a.place === 'none' && p.cls ? .5 : 0) - (p.dated || p.later ? 1 : 0);
    if (hit) why.push({ strength: 'built for strength', muscle: 'built for muscle', lean: 'lifting and conditioning together', fit: 'a mix of everything', low: 'low impact', run: 'guided out loud', ride: 'guided out loud', swim: 'ticked off set by set' }[a.want]);
    why.push(off ? `${p.days.length > 1 ? `${p.days[0]} to ${p.days.at(-1)}` : p.days[0]} days a week rather than ${a.days}` : `${a.days} days a week`); why.push(over > 0 ? `up to ${mins} minutes, a little over what you said` : `${p.cls || OUT.includes(p.tag) ? 'up to ' : 'about '}${mins} minutes`); if (p.phased) why.push('changes every few weeks'); if (!lv && a.level === 'new') why.push('made for starting out');
    return { p, s, why };
  }).sort((x, y) => y.s - x.s).slice(0, n);
}
