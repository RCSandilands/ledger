// Dates in plain words: "last week", "in March 2024", "the last 3 months", "since June". Shared by asking and logging.
import { addDays, weekStart, daysBetween, fDayMonth, fFull, fMonth, toDay } from './dates.js';
export const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], p2 = n => String(n).padStart(2, '0'), NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const MON = `(${MONTHS.map(m => m.slice(0, 3) + `(?:${m.slice(3)})?`).join('|').replace('may(?:)?', 'may').replace('sep(?:tember)?', 'sept?(?:ember)?')})`, monthOf = s => MONTHS.findIndex(m => m.startsWith(s.slice(0, 3)));
const endOf = (y, m) => new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10), back = (d, n) => { const t = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 - n, y = Math.floor(t / 12), m = t % 12, e = endOf(y, m); return `${e.slice(0, 8)}${p2(Math.min(+d.slice(8), +e.slice(8)))}`; };
/** The first stretch of time named, as { from, to, name, text }. `text` is the words that said it. */
export function period(s, now) {
  const y = +now.slice(0, 4), mo = +now.slice(5, 7) - 1, cut = x => x > now ? now : x; let m;
  const out = (from, to, name) => ({ from, to: cut(to), name, text: m[0] });
  if (m = s.match(/\b(?:all time|ever|in total|altogether|overall|so far)\b/)) return { from: null, to: now, name: 'ever', text: m[0] };
  if (m = s.match(new RegExp(`\\bsince (?:(\\d{1,2})(?:st|nd|rd|th)? )?(?:${MON}(?: (\\d{4}))?|(\\d{4}))\\b`))) { if (m[4]) return out(`${m[4]}-01-01`, now, `since ${m[4]}`); const k = monthOf(m[2]), yy = +m[3] || (k > mo ? y - 1 : y), f = `${yy}-${p2(k + 1)}-${p2(m[1] || 1)}`; return out(f, now, `since ${m[1] ? fFull(f) : fMonth(f)}`); }
  if (m = s.match(/\b(?:in |over |for )?(?:the )?(?:last|past|previous) (\d+|two|three|four|five|six|seven|eight|nine|ten|twelve) (day|night|week|month|year)s?\b/)) { const n = +m[1] || NUM[m[1]], u = m[2], f = u === 'month' ? addDays(back(now, n), 1) : u === 'year' ? addDays(back(now, n * 12), 1) : addDays(now, 1 - n * (u === 'week' ? 7 : 1)); return out(f, now, `in the last ${n} ${u}${n === 1 ? '' : 's'}`); }
  if (m = s.match(/\btoday\b|\btonight\b/)) return out(now, now, 'today'); if (m = s.match(/\byesterday\b/)) return out(addDays(now, -1), addDays(now, -1), 'yesterday'); if (m = s.match(/\blast night\b/)) return out(now, now, 'last night');
  if (m = s.match(/\b(this|last) (week|month|year)\b/)) { const l = m[1] === 'last'; if (m[2] === 'week') { const w = addDays(weekStart(now), l ? -7 : 0); return out(w, addDays(w, 6), m[0]); } if (m[2] === 'year') return out(`${y - l}-01-01`, `${y - l}-12-31`, l ? `in ${y - 1}` : 'this year'); const d = l ? back(now.slice(0, 8) + '01', 1) : now.slice(0, 8) + '01'; return out(d, endOf(+d.slice(0, 4), +d.slice(5, 7) - 1), m[0]); }
  if (m = s.match(new RegExp(`\\b(?:(?:in|for|during|on) )?(?:last )?${MON}(?: (\\d{4}))?\\b(?! \\d)`))) if (monthOf(m[1]) !== 4 || /\b(in|for|during|last) may\b|may \d{4}/.test(s)) { const k = monthOf(m[1]), yy = +m[2] || (k > mo ? y - 1 : y), f = `${yy}-${p2(k + 1)}-01`; return out(f, endOf(yy, k), `in ${fMonth(f)}`); }
  if (m = s.match(/\b(?:in |during )?((?:19|20)\d\d)\b/)) return out(`${m[1]}-01-01`, `${m[1]}-12-31`, `in ${m[1]}`);
  return null;
}
/** One day that is not today, for logging: "yesterday", "on Monday", "on 3 March", "2 days ago". */
export function dayIn(s, now) {
  let m; if (m = s.match(/\byesterday\b/)) return { date: addDays(now, -1), text: m[0] }; if (m = s.match(/\btoday\b|\bthis morning\b|\btonight\b|\bjust now\b/)) return { date: now, text: m[0] };
  if (m = s.match(/\b(\d+|two|three|four|five|six) days ago\b/)) return { date: addDays(now, -(+m[1] || NUM[m[1]])), text: m[0] };
  if (m = s.match(new RegExp(`\\b(?:on )?(?:last )?(${DAYS.join('|')})\\b`))) { const n = (toDay(now) + 3) % 7 - DAYS.indexOf(m[1]); return { date: addDays(now, -(n <= 0 ? n + 7 : n)), text: m[0] }; }
  if (m = s.match(new RegExp(`\\b(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MON}(?: (\\d{4}))?\\b`))) { const k = monthOf(m[2]); let d = `${m[3] || now.slice(0, 4)}-${p2(k + 1)}-${p2(m[1])}`; if (+m[1] < 1 || d > `${d.slice(0, 8)}${endOf(+d.slice(0, 4), k).slice(8)}`) return null; if (d > now && !m[3]) d = `${+now.slice(0, 4) - 1}${d.slice(4)}`; return d > now ? null : { date: d, text: m[0] }; }
  return null;
}
/** The stretch just before one, of the same length. A calendar month goes with the month before it. */
export function before(p) { if (!p.from) return null; if (/-01-01$/.test(p.from) && p.to.slice(0, 4) === p.from.slice(0, 4) && p.to.slice(5) > '01-31') { const y = +p.from.slice(0, 4) - 1, full = p.to.endsWith('12-31'), to = `${y}${p.to.slice(4).replace('02-29', '02-28')}`; return { from: `${y}-01-01`, to, name: full ? `in ${y}` : `by this point in ${y}` }; } if (/-01$/.test(p.from) && p.to.slice(0, 7) === p.from.slice(0, 7)) { const f = back(p.from, 1), e = endOf(+f.slice(0, 4), +f.slice(5, 7) - 1), full = p.to === endOf(+p.from.slice(0, 4), +p.from.slice(5, 7) - 1), to = full ? e : `${f.slice(0, 8)}${p2(Math.min(+p.to.slice(8), +e.slice(8)))}`; return { from: f, to, name: full ? `in ${fMonth(f)}` : `by ${fDayMonth(to)}` }; } const n = daysBetween(p.from, p.to) + 1; return { from: addDays(p.from, -n), to: addDays(p.from, -1), name: n === 1 ? 'the day before' : n === 7 ? 'the week before' : `the ${n} days before` }; }
