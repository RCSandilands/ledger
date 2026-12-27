// Caffeine through the day: what was drunk, how much is likely left at any hour, and whether it shows up in someone's sleep.
// Amounts are the usual UK figures (a mug of instant 100 mg, filter 140, tea 75, a can of cola 40, a 250 ml energy drink 80).
import { addDays } from './dates.js';
import { whenOf } from './dayclock.js';
import { habits, nightList } from './sleep.js';
/** [key, name, mg in one, icon word] */
export const DRINKS = [['instant', 'Instant coffee', 100, 'A mug'], ['filter', 'Filter coffee', 140, 'A mug'], ['espresso', 'Latte or espresso', 75, 'One shot'], ['tea', 'Tea', 75, 'A mug'], ['green', 'Green tea', 50, 'A mug'], ['cola', 'Cola', 40, 'A can'], ['energy', 'Energy drink', 80, '250 ml'], ['bigenergy', 'Large energy drink', 160, '500 ml'], ['pre', 'Pre-workout', 200, 'A scoop']];
/** How long the body takes to clear half of it. It differs a great deal between people. */
export const SPEEDS = [[4, 'Quickly'], [5, 'Typical'], [7, 'Slowly']];
export const DAY_MG = 400, CARE_MG = 200, FEW = 50;
const NOT = /decaf|caffeine.?free|herbal|camomile|chamomile|peppermint|rooibos|redbush|fruit tea|cake|biscuit|yogh?urt|ice cream|powder|whitener|mate\b|beans|ground|pods?\b|capsule|syrup|sauce|chocolate|tea ?cake|liqueur|steak|granola|protein bar/i;
const PER = [[/espresso(?! martini)/i, 1.6], [/latte|cappuccino|flat white|mocha|macchiato|iced coffee|frappe/i, .32], [/filter|americano|infusion|cafeti|cold brew/i, .54], [/coffee/i, .385], [/matcha/i, .27], [/green tea|tea, green|chinese/i, .19], [/\bcola\b|\bcoke\b|pepsi|dr pepper/i, .12], [/energy drink|red bull|monster energy|relentless|prime energy/i, .32], [/\b(tea|chai)\b/i, .29]];
/** Milligrams in an amount of a food, going by its name. Only drinks count. */
export function mgIn(f, g) { const n = `${f.brand || ''} ${f.name}`; if (NOT.test(n) || (f.per?.[0] ?? 0) > 95) return 0; const p = PER.find(([re]) => re.test(n)); return p ? Math.round(p[1] * g * (f.unit === 'portion' ? 2.5 : 1)) : 0; }
/** Everything with caffeine in on a day, in order. `at` is minutes from midnight. Diary drinks count by themselves. */
export function doses(S, date) {
  const mine = (S.days[date]?.caf || []).map(c => ({ ...c, own: true })), items = S.diary[date]?.items || [];
  return [...mine, ...items.map(i => ({ id: i.id, at: whenOf(i, date), n: i.f.name, mg: mgIn(i.f, i.g) })).filter(x => x.mg >= 5)].sort((a, b) => a.at - b.at);
}
const KA = 5; // Most of a drink is taken up within the hour.
/** What is left of one drink some minutes after it. */
export function left(mg, mins, half) { if (mins <= 0) return 0; const ke = Math.LN2 / half, h = mins / 60; return mg * KA / (KA - ke) * (Math.exp(-ke * h) - Math.exp(-KA * h)); }
/** Milligrams in the body at a minute of a day, with the two days before it counted in. Minutes can run past midnight. */
export function level(S, date, m, half = 5, extra = []) { let t = 0; for (const k of [0, 1, 2]) for (const d of doses(S, k ? addDays(date, -k) : date)) t += left(d.mg, m + k * 1440 - d.at, half); for (const d of extra) t += left(d.mg, m - d.at, half); return t; }
/** The same as a curve. Quicker than asking for every point one at a time. */
export function curve(S, date, half = 5, extra = [], from = 300, to = 1740, step = 10) {
  const all = [0, 1, 2].flatMap(k => doses(S, k ? addDays(date, -k) : date).map(d => [d.mg, d.at - k * 1440])).concat(extra.map(d => [d.mg, d.at])), out = [];
  for (let m = from; m <= to; m += step) out.push([m, all.reduce((a, [mg, at]) => a + left(mg, m - at, half), 0)]); return out;
}
/** Usual bedtime in minutes of the day it belongs to, so 23:15 is 1395 and 00:30 is 1470. */
export function bedtime(days, now) { const h = habits(nightList(days, addDays(now, -28), now)); return h.timed >= 3 ? { at: 1440 + Math.round(h.bed), known: true } : { at: 1380, known: false }; }
/** The latest a drink can be had and leave no more than a little at bedtime. Null when what is already in is over that. */
export function lastCall(S, date, mg, bed, half = 5, most = FEW) { const base = level(S, date, bed, half); if (base > most) return null; for (let m = bed; m > bed - 1440; m -= 5) if (base + left(mg, bed - m, half) > most) { while (m > 0 && base + left(mg, bed - m, half) > most) m -= 5; return m > 240 ? m : null; } return bed; }
/** Nights after a lot was left at bedtime beside nights after little. Null until there are enough of each. */
export function onSleep(S, now, half = 5, n = 120) {
  const usual = bedtime(S.days, now).at, hi = [], lo = [];
  for (let i = 1; i <= n; i++) { const d = addDays(now, -i), next = S.days[addDays(d, 1)]; if (!next?.sleep || !doses(S, d).length) continue; const bed = next.night ? 1440 + next.night.on : usual; (level(S, d, bed, half) > FEW ? hi : lo).push(next.sleep); }
  if (hi.length < 7 || lo.length < 7) return { ready: false, hi: hi.length, lo: lo.length };
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length, sd = l => { const m = mean(l); return l.reduce((a, b) => a + (b - m) ** 2, 0) / (l.length - 1); }, a = mean(hi), b = mean(lo), se = Math.sqrt(sd(hi) / hi.length + sd(lo) / lo.length);
  return { ready: true, hi: hi.length, lo: lo.length, a, b, clear: Math.abs(a - b) >= .2 && Math.abs(a - b) > 2 * se };
}

/** Drinks in the order someone has them, most often first, so theirs are the ones to hand. */
export function usual(S, now, n = 60) { const c = {}; for (let i = 0; i < n; i++) for (const d of S.days[addDays(now, -i)]?.caf || []) c[d.k] = (c[d.k] || 0) + 1; return [...DRINKS].sort((a, b) => (c[b[0]] || 0) - (c[a[0]] || 0)); }
/** What was had by this point on the last day anything was, less what has been logged since. Null when there is nothing to repeat. `upTo` is in minutes, past 1440 once it is after midnight. */
export function again(S, date, upTo = 1740) {
  const had = (S.days[date]?.caf || []).length; for (let i = 1; i <= 7; i++) { const d = addDays(date, -i), l = [...(S.days[d]?.caf || [])].sort((a, b) => a.at - b.at); if (l.length) { const r = l.slice(had).filter(x => x.at <= upTo); return r.length ? { date: d, list: r } : null; } }
  return null;
}
