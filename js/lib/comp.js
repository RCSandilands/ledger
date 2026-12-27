// What the body is made of: readings from a watch, smart scales or typed in, put side by side with weight.
import { addDays, daysBetween } from './dates.js';
import { targets, bmi } from './food.js';
/** [key, name, unit, digits, note]. kg and bmi come from the scales, fatkg from the two together. */
export const MEASURES = [
  ['kg', 'Weight', 'kg', 1, 'Food and water move it by a kilo or two from day to day, so follow the line and not the last number.'],
  ['fat', 'Body fat', '%', 1, 'Worked out from a tiny electric current. How much you have drunk and eaten moves it, so scan at the same time of day.'],
  ['fatkg', 'Fat', 'kg', 1, 'Your weight times your body fat. When this falls and muscle holds, a diet is going well.'],
  ['smm', 'Skeletal muscle', 'kg', 1, 'The muscle you train, without the heart and gut. It changes slowly: a few hundred grams a month is good going.'],
  ['lean', 'Lean mass', 'kg', 1, 'Everything that is not fat: muscle, bone, organs and water.'],
  ['bw', 'Body water', 'kg', 1, 'Most of it is inside your muscles, so it is part of the figures above and not on top of them. A drop often just means you are short of a drink.'],
  ['bone', 'Bone', 'kg', 1, 'The mineral in your bones. Scales guess at it, so treat it as a rough figure.'],
  ['bmr', 'Energy at rest', 'kcal', 0, 'What your body uses in a day lying still. More muscle nudges it up.'],
  ['bmi', 'BMI', '', 1, 'Weight against height. For most adults 18.5 to 25 is the healthy range, or up to 23 with a South Asian, Chinese, Black African, African-Caribbean or Middle Eastern background. It cannot tell muscle from fat.'],
];
export const TYPED = ['fat', 'smm', 'bw', 'bmr'];
/** The reading closest to a day. The list is in date order, so years of it can be searched quickly. */
const near = (list, d, within = 7) => { let a = 0, b = list.length; while (a < b) { const m = a + b >> 1; if (list[m].date < d) a = m + 1; else b = m; } let hit = null, best = within + 1; for (const x of [list[a - 1], list[a]]) if (x) { const n = Math.abs(daysBetween(x.date, d)); if (n < best) { hit = x; best = n; } } return hit?.v; };
const r1 = v => Math.round(v * 10) / 10;
/** Every reading of one measure, oldest first. */
export function readings(S, k, from = '0', to = '9') {
  const kgs = S.bodyweight, cm = S.profile?.body?.cm, on = d => d >= from && d <= to;
  if (k === 'kg') return kgs.filter(b => on(b.date)).map(b => ({ date: b.date, v: b.v }));
  if (k === 'bmi') return cm ? kgs.filter(b => on(b.date)).map(b => ({ date: b.date, v: r1(bmi(b.v, cm)) })) : [];
  const out = [], has = Object.values(S.days).filter(d => on(d.date) && (d[k] > 0 || ((k === 'fatkg' || k === 'lean') && d.fat > 0))).sort((a, b) => a.date < b.date ? -1 : 1);
  for (const d of has) { if (d[k] > 0) { out.push({ date: d.date, v: d[k] }); continue; } const kg = near(kgs, d.date); if (kg) out.push({ date: d.date, v: r1(k === 'fatkg' ? kg * d.fat / 100 : kg * (1 - d.fat / 100)) }); }
  return out;
}
/** How a measure has moved over about a month: the average of the last week with readings, against the readings three to six weeks before. */
export function moved(list) {
  const last = list.at(-1); if (!last) return null; const mean = l => l.reduce((a, x) => a + x.v, 0) / l.length, now = list.filter(x => x.date > addDays(last.date, -7)), was = list.filter(x => x.date >= addDays(last.date, -42) && x.date <= addDays(last.date, -21));
  return was.length ? mean(now) - mean(was) : null;
}
/** The latest scan as parts that add up to the weight. */
export function split(S) {
  const f = readings(S, 'fatkg').at(-1); if (!f) return null; const kg = near(S.bodyweight, f.date); if (!kg) return null;
  const m = S.days[f.date]?.smm || near(readings(S, 'smm'), f.date, 14) || null, rest = kg - f.v - (m || 0); if (rest < 0) return null;
  return { date: f.date, kg, parts: [...(m ? [['smm', 'Muscle', m]] : []), ['fatkg', 'Fat', f.v], ['rest', m ? 'Bone, organs and the rest' : 'Lean mass', r1(rest)]] };
}
/** Every scan as a row for the table, newest first. */
export const scans = S => Object.values(S.days).filter(d => TYPED.some(k => d[k] > 0) || d.lean > 0).sort((a, b) => a.date < b.date ? 1 : -1).map(d => ({ date: d.date, kg: S.bodyweight.find(b => b.date === d.date)?.v, ...Object.fromEntries(['fat', 'smm', 'bw', 'bmr', 'lean'].map(k => [k, d[k]])) }));
/** The resting energy from a scan in the last two months. */
export const restOf = (S, now) => { const l = readings(S, 'bmr', addDays(now, -60), now).slice(-3); return l.length ? Math.round(l.reduce((a, x) => a + x.v, 0) / l.length) : null; };
/** New food targets, when the body they were worked out for has changed enough to matter. */
export function refresh(S, now) {
  const p = S.profile, b = p.body, t = p.target; if (!t || t.by !== 'calc' || t.burn || !b?.born || !b.cm || b.care) return null;
  const l = readings(S, 'kg', addDays(now, -10), now); if (!l.length) return null; const kg = l.reduce((a, x) => a + x.v, 0) / l.length, rest = b.scan ? restOf(S, now) : null, was = p.keptAt || t.kg;
  if (was && Math.abs(kg - was) < 1.5 && !(rest && t.rest && Math.abs(rest - t.rest) >= 60)) return null;
  const n = targets({ ...b, age: +now.slice(0, 4) - b.born, kg, rest }); if (n.stop || Math.abs(n.kcal - t.kcal) < 40 && Math.abs(n.prot - t.prot) < 5) return null;
  return { kg: r1(kg), kcal: n.kcal, prot: n.prot, fat: n.fat, carb: n.carb, fib: n.fib, salt: n.salt, by: 'calc', ...(rest && { rest }), was: t };
}
