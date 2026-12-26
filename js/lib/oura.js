// Reads what Oura's Membership Hub exports. Oura has changed the files more than once, so they are known by their column names: today's files, the older one-row-a-day table, and JSON.
import { blank, put, sign, finish, session, kindFrom, dateOf, okDate, csvRows, moment, dayName, here } from './watch.js';
const MIN = 6e4, num = v => { if (v === '' || v == null) return null; const n = +v; return Number.isFinite(n) ? n : null; }, key = s => String(s).replace(/^\ufeff/, '').trim().toLowerCase().replace(/[\s-]+/g, '_');
/** What a table holds, from its columns. */
export function ouraKind(cols) {
  const has = (...l) => l.every(c => cols.includes(c)), day = cols.includes('day') || cols.includes('date');
  return has('bedtime_start', 'bedtime_end') || (day && has('total_sleep_duration')) ? 'night' : day && has('steps') && ['active_calories', 'total_calories', 'activity_burn', 'total_burn', 'cal_active', 'cal_total'].some(c => cols.includes(c)) ? 'day' : has('start_datetime', 'end_datetime', 'activity') ? 'ex' : day && has('spo2_percentage') ? 'ox' : day && has('vo2_max') ? 'vo2' : day && has('score', 'contributors') ? 'score' : null;
}
const sepOf = line => (line.match(/;/g) || []).length > (line.match(/,/g) || []).length ? ';' : ',';
const lists = j => Array.isArray(j) ? [['', j]] : j && typeof j === 'object' ? Object.entries(j).flatMap(([k, v]) => Array.isArray(v) ? [[k, v]] : v && Array.isArray(v.data) ? [[k, v.data]] : []) : [];
export async function isOura(f) {
  if (/\.csv$/i.test(f.name)) { const line = (await f.head()).split('\n')[0]; return !!ouraKind(line.split(sepOf(line)).map(c => key(c.replace(/"/g, '')))); }
  if (/oura[^/]*\.json$/i.test(f.name)) return true; return /\.json$/i.test(f.name) && /"bedtime_start"|"sleep_phase_5_min"|"spo2_percentage"|"readiness"/.test(await f.head());
}
/** A time as [clock time written as UTC, minutes ahead of UTC]. Times given in UTC take this phone's own zone. */
function clock(v) { const t = moment(v); if (t == null) return null; const z = /([+-])(\d\d):?(\d\d)$/.exec(String(v).slice(16)), off = z ? (z[1] === '-' ? -1 : 1) * (+z[2] * 60 + +z[3]) : 0; if (off) return [t + off * MIN, off]; const h = z || /Z$/.test(v) ? here(t) : 0; return [t + h * MIN, h]; }
const CODE = { 1: 3, 2: 2, 3: 1, 4: 0 };
/** Stages from Oura's run of digits, one for each five minutes. Used only if they add up to the totals beside them. */
export function phases(run, s, tot) {
  run = String(run || '').replace(/[^1-4]/g, ''); if (run.length < 6) return []; const n = [0, 0, 0, 0], st = []; [...run].forEach((c, i) => { const k = CODE[c], a = s + i * 5 * MIN, l = st.at(-1); n[k] += 5; if (l && l[0] === k) l[2] += 5 * MIN; else st.push([k, a, a + 5 * MIN]); });
  return [1, 2, 3].every(k => Math.abs(n[k] - tot[k]) <= 25) ? st : [];
}
export async function readOura(files, say) {
  const r = blank('Oura'), scores = new Map(), best = new Map(), seen = new Set(), pick = (x, ...l) => { for (const k of l) { const v = num(x[k]); if (v != null) return v; } return null; };
  const row = (x, kind, what) => {
    const d = dayName(x.day || x.date);
    if (kind === 'night') {
      if (/^(deleted|rest)$/.test(x.type)) return; const secs = ['awake_time', 'rem_sleep_duration', 'light_sleep_duration', 'deep_sleep_duration'].map(k => pick(x, k, k.replace('_duration', '')) || 0), tot = secs.map(v => v / 60), len = (pick(x, 'total_sleep_duration') || secs[1] + secs[2] + secs[3]) / 60, a = clock(x.bedtime_start), b = clock(x.bedtime_end); if (len < 10) return;
      const id = `${x.bedtime_start || d}`; if (seen.has(id)) return; seen.add(id);
      if (a && b && b[0] > a[0]) { const known = tot[1] + tot[2] + tot[3] > 0, st = known ? phases(x.sleep_phase_5_min, a[0], tot) : []; r.sleep.push({ s: a[0], e: st.length ? Math.max(b[0], st.at(-1)[2]) : b[0], st, tot: known ? tot : [Math.max(0, (b[0] - a[0]) / MIN - len), 0, len, 0], hr: pick(x, 'average_heart_rate', 'average_resting_heart_rate', 'hr_average') }); }
      else if (d) put(r, d, { sleep: Math.round(len / 60 * 100) / 100 });
      const day = d || (b && dateOf(b[0])); if (pick(x, 'sleep_score') > 0) scores.set(day, pick(x, 'sleep_score')); if (!okDate(day) || best.get(day) >= len) return; best.set(day, len);
      const low = pick(x, 'lowest_heart_rate', 'lowest_resting_heart_rate', 'hr_lowest'), v = pick(x, 'average_hrv', 'rmssd'); if (low > 25 && low < 150) put(r, day, { rhr: Math.round(low) }); if (v > 3 && v < 300) put(r, day, { hrv: Math.round(v) }); sign(r, day, 'br', pick(x, 'average_breath', 'respiratory_rate', 'breath_average'));
    } else if (kind === 'ex') { const a = clock(x.start_datetime), b = clock(x.end_datetime); if (!a || !b) return; const s = a[0] - a[1] * MIN, w = session({ id: 'o' + (x.id || s), kind: kindFrom(x.activity), s, e: b[0] - b[1] * MIN, off: a[1], km: num(x.distance) / 1000, kcal: num(x.calories), src: 'Oura' }); if (w && !seen.has(w.id)) { seen.add(w.id); r.workouts.push(w); } }
    else if (kind === 'ox') { let v = x.spo2_percentage; if (typeof v === 'string') try { v = JSON.parse(v); } catch { v = null; } sign(r, d, 'spo2', num(typeof v === 'object' ? v?.average : v)); }
    else if (kind === 'vo2') sign(r, d, 'vo2', num(x.vo2_max));
    else if (kind === 'score' && /sleep/i.test(what) && num(x.score) > 0) scores.set(d, num(x.score));
    // The older table has the night and the day in the same row.
    if ((kind === 'day' || (kind === 'night' && 'steps' in x)) && d) { const n = pick(x, 'steps'); if (n > 0 && n < 2e5) put(r, d, { steps: Math.round(n) }); sign(r, d, 'act', pick(x, 'active_calories', 'activity_burn', 'cal_active')); sign(r, d, 'burn', pick(x, 'total_calories', 'total_burn', 'cal_total')); }
  };
  say?.('Reading your Oura data');
  for (const f of files) {
    if (/\.csv$/i.test(f.name)) { if (!await isOura(f)) continue; let cols = null, kind; const t = await f.text(); for (const l of csvRows(t, sepOf(t.slice(0, t.indexOf('\n'))))) { if (!cols) { cols = l.map(key); kind = ouraKind(cols); continue; } row(Object.fromEntries(cols.map((c, i) => [c, l[i] ?? ''])), kind, f.name); } }
    else if (/\.json$/i.test(f.name) && await isOura(f)) { let j; try { j = JSON.parse(await f.text()); } catch { continue; } for (const [k, l] of lists(j)) for (const x of l) if (x && typeof x === 'object') row(x, ouraKind(Object.keys(x)), k || f.name); }
  }
  for (const o of r.sleep) { const v = scores.get(dateOf(o.e)); if (v && best.get(dateOf(o.e)) > 0) o.score = v; }
  return finish(r);
}
