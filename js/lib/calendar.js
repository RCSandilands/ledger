// The training plan as calendar entries: a file any calendar can open, or a list for the Android app to put in the phone's own calendar.
import { addDays, weekStart } from './dates.js';
import { weekOf } from './week.js';
/** Every session planned from today, for a number of weeks: [{id, date, name, mins, day}]. `day` is true for an event, which takes the whole day. */
export function sessions(S, now, weeks = 8, title) {
  const out = []; for (let i = 0; i < weeks; i++) for (const d of weekOf(S, addDays(weekStart(now), i * 7), now, title)) if (d.date >= now && !(d.date === now && d.done.length)) for (const x of d.due) out.push({ id: `${x.pid}-${x.k}`, date: d.date, name: x.name, mins: Math.max(10, x.mins || 0), day: x.icon === 'flag', ...(x.time && { time: x.time }) });
  return out;
}
const at = (date, time) => { const [h, m] = time.split(':').map(Number); return new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8), h, m).getTime(); };
/** With start and end times. A session with its own time of day keeps it; two that would overlap follow each other. */
export function timed(list, time) { const next = {}; const of = x => x.day ? '' : x.time || time; return [...list].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : of(a) < of(b) ? -1 : of(a) > of(b) ? 1 : 0).map(x => { if (x.day) return { ...x, s: Date.parse(x.date + 'T00:00:00Z'), e: Date.parse(addDays(x.date, 1) + 'T00:00:00Z') }; const s = Math.max(next[x.date] || 0, at(x.date, x.time || time)), e = s + x.mins * 6e4; next[x.date] = e; return { ...x, s, e }; }); }
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'), utc = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
/** Lines may be 75 bytes long at most, and carry on after a space. */
export function fold(s) { const e = new TextEncoder(), out = []; let l = '', n = 0; for (const c of s) { const b = e.encode(c).length; if (n + b > 74) { out.push(l); l = ' '; n = 1; } l += c; n += b; } out.push(l); return out.join('\r\n'); }
export const NOTE = 'From your plan in Ledger. If you move or miss a session, Ledger is the one to go by.';
/** The same session keeps the same UID, so opening a newer file updates calendars that support it. */
export function toIcs(list, { time = '18:00', remind = 30, stamp = Date.now() } = {}) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ledger//Training plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Ledger training'];
  for (const x of timed(list, time)) L.push('BEGIN:VEVENT', `UID:${x.id.replace(/[^\w-]/g, '')}@ledger.training`, `DTSTAMP:${utc(stamp)}`, `SEQUENCE:${Math.floor(stamp / 6e4) % 2147483647}`, ...(x.day ? [`DTSTART;VALUE=DATE:${x.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(x.date, 1).replace(/-/g, '')}`] : [`DTSTART:${utc(x.s)}`, `DTEND:${utc(x.e)}`]), `SUMMARY:${esc(x.name)}`, `DESCRIPTION:${esc(NOTE)}`, ...(remind > 0 && !x.day ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(x.name)}`, `TRIGGER:-PT${remind}M`, 'END:VALARM'] : []), 'END:VEVENT');
  L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n';
}
