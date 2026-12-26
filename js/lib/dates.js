// Dates are stored as local 'YYYY-MM-DD' strings so a workout never shifts day with the time zone.
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const toDay = s => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5);
export const fromDay = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => toDay(b) - toDay(a);
export const addDays = (s, n) => fromDay(toDay(s) + n);
/** Monday of the week holding this date. */
export const weekStart = s => { const n = toDay(s); return fromDay(n - ((n + 3) % 7)); };
const fmt = o => { const f = new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }); return s => f.format(new Date(s + 'T00:00:00Z')); };
export const fDayMonth = fmt({ day: 'numeric', month: 'short' });
export const fFull = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
export const fLong = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
export const fMonth = fmt({ month: 'long', year: 'numeric' });
export const fMonthShort = fmt({ month: 'short', year: 'numeric' });
export const fWeekday = fmt({ weekday: 'short' });
export const ago = (s, now = today()) => {
  const n = daysBetween(s, now);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 14) return `${n} days ago`;
  if (n < 60) return `${Math.round(n / 7)} weeks ago`;
  if (n < 700) return `${Math.round(n / 30.4)} months ago`;
  return `${Math.floor(n / 365)} years ago`;
};
export const clock = sec => {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
