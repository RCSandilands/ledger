// What is different about the good ones: best days, best nights and best workouts, each against the rest.
import { addDays } from './dates.js';
import { totals } from './food.js';
import { prs } from './insights.js';
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, sd = l => { const m = mean(l); return Math.sqrt(mean(l.map(v => (v - m) ** 2))); };
export const LENSES = [['mood', 'Days'], ['sleep', 'Nights'], ['lift', 'Workouts']];
/** What each lens looks at: [key, how it reads, which day it comes from]. 0 is the same day and -1 the one before. A night belongs to the morning it ends. */
const LOOK = { mood: [['sleep', 'Sleep the night before', 0], ['bed', 'Bedtime the night before', 0], ['train', 'Trained that day', 0], ['steps', 'Steps', 0], ['prot', 'Protein', 0], ['water', 'Water', 0]], sleep: [['bed', 'Bedtime', 0], ['train', 'Trained the day before', -1], ['steps', 'Steps the day before', -1], ['prot', 'Protein the day before', -1], ['water', 'Water the day before', -1], ['mood', 'Mood the day before', -1]], lift: [['sleep', 'Sleep the night before', 0], ['bed', 'Bedtime the night before', 0], ['gap', 'Days since the last workout', 0], ['steps', 'Steps the day before', -1], ['prot', 'Protein the day before', -1], ['rhr', 'Resting heart rate', 0]] };
export function goodDays(S, exMap, index, lens, now, span = 730) {
  const from = addDays(now, -span), trained = new Set(S.workouts.map(w => w.date)), food = new Map(); let good = [], rest = [];
  const get = (k, d) => { const x = S.days[d]; if (k === 'bed') return x?.night ? x.night.on : null; if (k === 'train') return trained.has(d) ? 1 : 0; if (k === 'gap') { for (let i = 1; i <= 21; i++) if (trained.has(addDays(d, -i))) return i; return null; } if (k === 'prot') { if (!food.has(d)) food.set(d, S.diary[d]?.items?.length ? totals(S.diary[d].items)[6] : null); return food.get(d) || null; } return x?.[k] || null; };
  const list = Object.values(S.days).filter(d => d.date > from && d.date <= now);
  if (lens === 'mood') { const l = list.filter(d => d.mood); good = l.filter(d => d.mood >= 4).map(d => d.date); rest = l.filter(d => d.mood < 4).map(d => d.date); }
  else if (lens === 'sleep') { const l = list.filter(d => d.sleep > 1).sort((a, b) => b.sleep - a.sleep), n = Math.floor(l.length / 4); good = l.slice(0, n).map(d => d.date); rest = l.slice(n).map(d => d.date); }
  else { const won = new Set(prs(index, exMap, from, now).map(p => p.date)); for (const d of trained) if (d > from && d <= now) (won.has(d) ? good : rest).push(d); }
  const first = S.workouts.length ? [...trained].sort()[0] : '9', rows = [];
  for (const [k, name, off] of LOOK[lens]) { const vals = l => l.map(d => addDays(d, off)).filter(d => k !== 'train' || d >= first).map(d => get(k, d)).filter(v => v != null), a = vals(good), b = vals(rest); if (a.length < 5 || b.length < 5) continue; const w = sd([...a, ...b]), x = mean(a), y = mean(b); if (!w) continue; rows.push({ k, name, a: x, b: y, n: [a.length, b.length], size: (x - y) / w, sd: w }); }
  return { good: good.length, rest: rest.length, ok: good.length >= 5 && rest.length >= 5, rows: rows.sort((x, y) => Math.abs(y.size) - Math.abs(x.size)) };
}
/** Big enough to be worth a mention, and not just the luck of a few days. */
export const stands = r => Math.abs(r.size) >= .25 && Math.abs(r.size) * Math.sqrt(r.n[0] * r.n[1] / (r.n[0] + r.n[1])) >= 2;
