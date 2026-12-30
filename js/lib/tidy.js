// Finds exercises that are probably the same one written two ways: a slip of the keys, a short form, or the words in another order. Pure, so it can be tested.
const SHORT = { db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight', rdl: 'romanian deadlift', ohp: 'overhead press', sldl: 'stiff legged deadlift', pulldown: 'pull down', pullup: 'pull up', chinup: 'chin up', pushup: 'push up', pushdown: 'push down', situp: 'sit up', benchpress: 'bench press', tricep: 'triceps', bicep: 'biceps', flye: 'fly', flies: 'fly', flyes: 'fly', mc: 'machine' };
const SKIP = new Set(['the', 'with', 'a', 'an', 'and', 'on', 'of', 'for', 'using']);
/** Words that look like a plural but are not one, or that lose their sense without the s. */
const one = w => /(ss|ps|us)$/.test(w) || w.length < 4 ? w : w.replace(/ies$/, 'y').replace(/(sh|ch|x)es$/, '$1').replace(/s$/, '');
export function wordsOf(name) {
  const l = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  return l.flatMap(w => (SHORT[w] || SHORT[one(w)] || w).split(' ')).map(one).filter(w => !SKIP.has(w));
}
/** How many letters apart two words are, counting two swapped letters as one. Stops caring past 3. */
export function apart(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length];
}
/** 'same' for the same words, 'slip' for one misspelt, or null. Two real words that differ, such as incline and decline, are never a slip. */
export function alike(a, b, real) {
  const A = [...a].sort(), B = [...b].sort(); if (!A.length || !B.length) return null; if (A.join(' ') === B.join(' ')) return 'same';
  if (A.join('') === B.join('') || a.join('') === b.join('')) return 'same'; if (A.length !== B.length) return null;
  const x = a.filter(w => !b.includes(w)), y = b.filter(w => !a.includes(w)); if (x.length !== 1 || y.length !== 1) return null; const [p, q] = [x[0], y[0]];
  if (real.has(p) && real.has(q) || /\d/.test(p + q) || Math.min(p.length, q.length) < 4) return null; return apart(p, q) <= (Math.max(p.length, q.length) >= 8 ? 2 : 1) ? 'slip' : null;
}
/**
 * Pairs worth offering to join: [{ from, to, why, n }]. The one kept is Ledger's own where there is one, then the one trained most.
 * exercises: all of them. count: id => sessions. no: pairs already turned down, as 'id|id'.
 */
export function pairs(exercises, count, no = []) {
  const real = new Set(exercises.filter(e => e.lib).flatMap(e => wordsOf(e.name))), done = new Set(no), used = exercises.filter(e => count(e.id) > 0).map(e => ({ e, w: wordsOf(e.name) })), all = exercises.map(e => ({ e, w: wordsOf(e.name) })), out = [], gone = new Set();
  for (const a of used) for (const b of all) {
    if (a.e.id === b.e.id || gone.has(a.e.id) || gone.has(b.e.id)) continue; const nb = count(b.e.id); if (a.e.lib && !b.e.lib || a.e.lib && b.e.lib) continue; if (!a.e.lib && !b.e.lib && (count(a.e.id) > nb || count(a.e.id) === nb && a.e.id < b.e.id)) continue;
    if (done.has(key(a.e.id, b.e.id)) || (a.e.category === 'Cardio') !== (b.e.category === 'Cardio')) continue; const why = alike(a.w, b.w, real); if (!why) continue; gone.add(a.e.id); out.push({ from: a.e, to: b.e, why, n: count(a.e.id) });
  }
  return out.sort((x, y) => y.n - x.n);
}
export const key = (a, b) => [a, b].sort().join('|');
