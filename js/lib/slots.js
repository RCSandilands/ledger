// When in the day someone trains: Monday evening, Tuesday morning, Sunday afternoon.
import { addDays, daysBetween, weekStart, fWeekday } from './dates.js';
/** [key, name, when it starts unless someone says otherwise] */
export const SLOTS = [['am', 'Morning', '07:00'], ['pm', 'Afternoon', '13:00'], ['eve', 'Evening', '18:00']];
export const DAYS7 = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const KEYS = SLOTS.map(s => s[0]), good = k => KEYS.includes(k) ? k : null, wd = d => daysBetween(weekStart(d), d);
/** Only what makes sense, so a file from elsewhere cannot upset anything. */
export const tidyAt = at => Object.fromEntries(Object.entries(at || {}).filter(([d, k]) => /^[0-6]$/.test(d) && good(k)));
/** The time of day for a session: set for that one alone, then for the plan, then the usual one for that weekday. */
export const slotOf = (p, profile, date, k) => good(p?.slots?.[k]) || good(p?.at7?.[wd(date)]) || good(profile?.at7?.[wd(date)]);
export const atOf = (p, profile) => ({ ...tidyAt(profile?.at7), ...tidyAt(p?.at7) });
export const startOf = (slot, profile) => /^\d\d:\d\d$/.test(profile?.hours?.[slot] || '') ? profile.hours[slot] : SLOTS.find(s => s[0] === slot)?.[2] || null;
/** For sorting a day. Sessions with no time come last. */
export const rank = slot => { const i = KEYS.indexOf(slot); return i < 0 ? 9 : i; };
export const word = slot => SLOTS.find(s => s[0] === slot)?.[1].toLowerCase() || '';
/** "This evening", "Tomorrow morning", "Sunday afternoon", or just the day. */
export function whenIs(date, slot, now) {
  const w = word(slot), day = date === now ? 'Today' : date === addDays(now, 1) ? 'Tomorrow' : fWeekday(date);
  return !w ? day : date === now ? `This ${w}` : `${day} ${w}`;
}
/** The same inside a sentence: "this evening", "tomorrow morning", "on Sunday afternoon" loses nothing, so only today and tomorrow change. */
export const whenLow = (date, slot, now) => whenIs(date, slot, now).replace(/^(This|Today|Tomorrow)/, m => m.toLowerCase());
/** "Mon, Wed and Fri evenings", or each with its own. */
export function daysLine(on7, at) {
  const d = i => DAYS7[i].slice(0, 3), l = on7.map(i => good(at?.[i])); if (!l.some(Boolean)) return on7.map(d).join(', ');
  return l.length > 1 && l.every(k => k === l[0]) ? `${on7.map(d).join(', ')}, ${word(l[0])}s` : on7.map((i, n) => d(i) + (l[n] ? ' ' + word(l[n]) : '')).join(', ');
}
/** The days someone said they train, when there are as many as a plan needs. */
export const usualDays = (profile, n, other) => { const l = profile?.on7; return Array.isArray(l) && l.length === n ? [...l].sort((a, b) => a - b) : other; };
/** Minutes before a session that a reminder comes. */
export const LEAD = 30;
export const before = (time, mins = LEAD) => { const [h, m] = time.split(':').map(Number), t = Math.max(0, h * 60 + m - mins); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
