// Reads what a watch recorded: files saved from Samsung Health, Garmin Connect, Google Health (once Fitbit), Google Fit, Apple Health and Oura, and Health Connect in the Android app.
// Everything is read on the phone. Times are kept as local clock time, written as if it were UTC, so a night never shifts.
import { fromDay } from './dates.js';
import { exerciseId } from './muscles.js';
import { isApple, readApple } from './apple.js';
import { isOura, readOura } from './oura.js';
import { item, mealFrom, diaryOf, samsungMeals, planFood, ownFood } from './foodin.js';
import { isTracks, readTracks } from './tracks.js';
const DAY = 864e5, MIN = 6e4, num = v => { if (v === '' || v == null) return null; const n = +v; return Number.isFinite(n) ? n : null; };
export const dateOf = ms => fromDay(Math.floor(ms / DAY)), okDate = d => /^(19|20|21)\d\d-\d\d-\d\d$/.test(d || '') && d > '2005-01-01';
/* ---------- files ---------- */
const u16 = (d, o) => d.getUint16(o, true), u32 = (d, o) => d.getUint32(o, true), u64 = (d, o) => Number(d.getBigUint64(o, true));
/** The start of a file, enough to tell what it is without reading it all. */
async function first(f, n = 4000) { const g = (await f.stream()).getReader(), dec = new TextDecoder(); let s = ''; while (s.length < n) { const { value, done } = await g.read(); if (done) break; s += dec.decode(value, { stream: true }); } g.cancel().catch(() => {}); return s.slice(0, n); }
/** The files in a zip, each read only when asked for, so a very large export does not have to fit in memory. */
export async function unzip(blob) {
  const bad = () => new Error('That zip file could not be opened. Download it again, or unzip it and choose the files inside.'), view = async (a, n) => new DataView(await blob.slice(a, a + n).arrayBuffer());
  const len = Math.min(blob.size, 65557 + 20), at = blob.size - len, end = await view(at, len); let p = len - 22; while (p >= 0 && u32(end, p) !== 0x06054b50) p--; if (p < 0) throw bad();
  let n = u16(end, p + 10), size = u32(end, p + 12), from = u32(end, p + 16);
  if ((n === 0xffff || from === 0xffffffff || size === 0xffffffff) && p >= 20 && u32(end, p - 20) === 0x07064b50) { const z = await view(u64(end, p - 12), 56); if (u32(z, 0) !== 0x06064b50) throw bad(); n = u64(z, 32); size = u64(z, 40); from = u64(z, 48); }
  const dir = await view(from, size), out = []; let o = 0;
  while (o + 46 <= dir.byteLength && u32(dir, o) === 0x02014b50) {
    const how = u16(dir, o + 10), nl = u16(dir, o + 28), xl = u16(dir, o + 30), cl = u16(dir, o + 32), name = new TextDecoder().decode(new Uint8Array(dir.buffer, o + 46, nl)); let c = u32(dir, o + 20), full = u32(dir, o + 24), start = u32(dir, o + 42);
    for (let x = o + 46 + nl; x + 4 <= o + 46 + nl + xl;) { const id = u16(dir, x), l = u16(dir, x + 2); if (id === 1) { let q = x + 4; if (full === 0xffffffff) { full = u64(dir, q); q += 8; } if (c === 0xffffffff) { c = u64(dir, q); q += 8; } if (start === 0xffffffff) start = u64(dir, q); } x += 4 + l; }
    if (!name.endsWith('/')) out.push({ name, size: full, text() { return this.blob().then(b => b.text()); }, blob() { return this.raw().then(b => how ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : b); }, stream() { return this.raw().then(b => how ? b.stream().pipeThrough(new DecompressionStream('deflate-raw')) : b.stream()); }, head() { return first(this); }, raw: async () => {
      if (how !== 0 && how !== 8) throw bad(); const h = await view(start, 30); if (u32(h, 0) !== 0x04034b50) throw bad(); const a = start + 30 + u16(h, 26) + u16(h, 28), body = blob.slice(a, a + c); return body; } });
    o += 46 + nl + xl + cl;
  }
  if (!out.length) throw bad(); return out;
}
/** Splits CSV text into rows of fields. */
export function* csvRows(text, sep = ',') {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; const n = text.length;
  while (i < n) {
    const row = [];
    for (;;) {
      if (text[i] === '"') { let s = ''; i++; for (;;) { const q = text.indexOf('"', i); if (q < 0) { s += text.slice(i); i = n; break; } s += text.slice(i, q); i = q + 1; if (text[i] === '"') { s += '"'; i++; } else break; } row.push(s); while (i < n && text[i] !== sep && text[i] !== '\n') i++; }
      else { let e = i; while (e < n && text[e] !== sep && text[e] !== '\n') e++; row.push(text.slice(i, text[e - 1] === '\r' && e > i ? e - 1 : e)); i = e; }
      if (text[i] === sep) { i++; continue; } i++; break;
    }
    if (row.length > 1 || row[0]) yield row;
  }
}
/** Calls back with a getter for each row. Samsung puts a line about the file first, and long names in front of some columns. */
export function eachRow(text, cols, fn) {
  let at = null; for (const r of csvRows(text)) {
    if (!at) { if (/^com\.samsung/.test(r[0]) && /^\d+$/.test(r[1] || '')) continue; at = Object.fromEntries(cols.map(c => { let i = r.indexOf(c); if (i < 0) i = r.findIndex(h => h.endsWith('.' + c)); return [c, i]; })); continue; }
    fn(Object.fromEntries(cols.map(c => [c, at[c] < 0 ? '' : r[at[c]] ?? '']))); }
  return at;
}
/* ---------- time ---------- */
/** "UTC+0100" as minutes. */
export const offset = s => { if (/^-?\d+$/.test(s) && +s % 9e5 === 0 && Math.abs(s) <= 14 * 36e5) return +s / MIN; /* Older Samsung files give it in milliseconds. */ const m = /^UTC([+-])(\d\d):?(\d\d)$/.exec(String(s || '').trim()); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : null; };
/** A moment as UTC milliseconds, from "2026-05-01 22:31:00.000", with or without a zone, or from a plain number. */
export function moment(v) {
  if (typeof v === 'number') return v; v = String(v || '').trim(); if (/^\d{12,14}$/.test(v)) return +v; const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d(?::\d\d)?)(?:\.\d+)?\s*(Z|[+-]\d\d:?\d\d)?$/.exec(v); if (!m) return null;
  const t = Date.parse(`${m[1]}T${m[2]}${m[2].length === 5 ? ':00' : ''}Z`); if (Number.isNaN(t)) return null; const z = m[3] && m[3] !== 'Z' ? offset('UTC' + m[3]) : 0; return t - z * MIN;
}
export const here = ms => -new Date(ms).getTimezoneOffset();
const local = (v, off) => { const t = moment(v); if (t == null) return null; return t + (offset(off) ?? here(t)) * MIN; };
/** A calendar day, from epoch milliseconds, "2026-05-01", or Garmin's older "Nov 20, 2026 12:00:00 AM". */
export function dayName(v) {
  if (v && typeof v === 'object') return dayName(v.date); const s = String(v ?? ''); let d = '';
  if (/^\d{12,14}$/.test(s)) d = dateOf(+s); else if (/^\d{4}-\d\d-\d\d/.test(s)) d = s.slice(0, 10); else { const m = /^([A-Z][a-z]{2})\w*\s+(\d{1,2}),\s*(\d{4})/.exec(s), k = m && 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[1]); if (m && k >= 0) d = `${m[3]}-${String(k / 3 + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`; }
  return okDate(d) ? d : null;
}
/* ---------- nights ---------- */
export const STAGES = ['Awake', 'REM', 'Light', 'Deep'];
const asleep = s => s.st?.length ? s.st.reduce((a, [k, x, y]) => a + (k ? y - x : 0), 0) : s.tot ? (s.tot[1] + s.tot[2] + s.tot[3]) * MIN : s.e - s.s;
/** Sessions of sleep, {s, e, st: [[stage, from, to]], tot, score, hr}, turned into one night for each morning. */
export function nights(list) {
  const kept = [];
  for (const x of list.filter(x => x.s && x.e > x.s && x.e - x.s >= 10 * MIN && x.e - x.s < 20 * 36e5).sort((a, b) => a.s - b.s)) {
    // Phones and watches often record the same night twice. Keep the fuller record.
    const i = kept.findIndex(y => Math.min(x.e, y.e) - Math.max(x.s, y.s) > .5 * Math.min(x.e - x.s, y.e - y.s)); if (i < 0) { kept.push(x); continue; }
    const rich = z => (z.st?.length ? 2e9 : z.tot ? 1e9 : 0) + (z.e - z.s); const hr = x.hr || kept[i].hr, score = x.score || kept[i].score; if (rich(x) > rich(kept[i])) kept[i] = x; if ((hr && !kept[i].hr) || (score && !kept[i].score)) kept[i] = { ...kept[i], ...(hr && { hr }), ...(score && { score }) };
  }
  const runs = []; for (const x of kept.sort((a, b) => a.s - b.s)) { const r = runs.at(-1); if (r && x.s - r.at(-1).e <= 90 * MIN) r.push(x); else runs.push([x]); }
  const by = new Map(); for (const r of runs) { const d = dateOf(r.at(-1).e); (by.get(d) || by.set(d, []).get(d)).push(r); }
  const out = new Map();
  for (const [date, rs] of by) {
    if (!okDate(date)) continue; const size = r => r.reduce((a, x) => a + asleep(x), 0), main = rs.sort((a, b) => size(b) - size(a))[0], s = main[0].s, e = main.at(-1).e, zero = Date.parse(date + 'T00:00:00Z'), sg = [], tot = [0, 0, 0, 0]; let staged = main.every(x => x.st?.length);
    main.forEach((x, i) => {
      if (staged) { let at = i ? main[i - 1].e : s; for (const [k, a, b] of [...x.st].sort((p, q) => p[1] - q[1])) { const from = Math.max(a, at); if (b <= from) continue; if (from - at > MIN && (i || sg.length)) sg.push([0, at, from]); const l = sg.at(-1); if (l && l[0] === k && from - l[2] < MIN) l[2] = b; else sg.push([k, from, b]); at = b; } }
      else if (x.st?.length) x.st.forEach(([k, a, b]) => tot[k] += (b - a) / MIN); else if (x.tot) x.tot.forEach((v, k) => tot[k] += v);
      if (!staged && i) tot[0] += (x.s - main[i - 1].e) / MIN;
    });
    if (staged) sg.forEach(([k, a, b]) => tot[k] += (b - a) / MIN); const T = tot.map(Math.round), known = T[1] + T[2] + T[3] > 0 && main.every(x => x.st?.length || x.tot), mins = known ? tot[1] + tot[2] + tot[3] : size(main) / MIN, night = { on: Math.round((s - zero) / MIN), off: Math.round((e - zero) / MIN) };
    if (known) night.st = T; if (staged) night.sg = sg.map(([k, a, b]) => [k, Math.round((a - s) / MIN), Math.max(1, Math.round((b - a) / MIN))]); const sc = main.map(x => x.score).find(v => v > 0 && v <= 100); if (sc) night.score = Math.round(sc);
    const nap = Math.round(rs.slice(1).reduce((a, r) => a + size(r), 0) / MIN); if (nap) night.nap = nap; const hr = main.map(x => x.hr).find(Boolean);
    out.set(date, { sleep: Math.round(mins / 60 * 100) / 100, night, ...(hr && { nhr: Math.round(hr) }) });
  }
  return out;
}
/* ---------- workouts ---------- */
const NAMES = { run: 'Running (Outdoor)', tread: 'Running (Treadmill)', walk: 'Walking', hike: 'Hiking', bike: 'Cycling (Outdoor)', spin: 'Stationary Bike', ell: 'Elliptical Trainer', row: 'Rowing Machine', stair: 'Stair Climber', swim: 'Swimming', skip: 'Skipping Rope' };
const SAMSUNG = { 1001: 'walk', 1002: 'run', 10002: 'skip', 11007: 'bike', 13001: 'hike', 13003: 'hike', 13004: 'bike', 14001: 'swim', 15001: 'stair', 15003: 'spin', 15004: 'row', 15005: 'tread', 15006: 'ell', 14010: 'row' };
export function kindFrom(name) { const n = String(name || '').toLowerCase().replace(/_/g, ' '); return /treadmill|indoor run/.test(n) ? 'tread' : /run/.test(n) ? 'run' : /hik/.test(n) ? 'hike' : /walk/.test(n) ? 'walk' : /(indoor|virtual|stationary|spin).*(cycl|bik|\brid)|(cycl|bik)\w* stationary/.test(n) ? 'spin' : /cycl|bik|\brid(e|ing)\b/.test(n) && !/horse|motor/.test(n) ? 'bike' : /ellip/.test(n) ? 'ell' : /row/.test(n) ? 'row' : /stair/.test(n) ? 'stair' : /swim/.test(n) ? 'swim' : /jump rope|skipping/.test(n) ? 'skip' : null; }
/** A session from a watch as a Ledger workout, or null for kinds Ledger does not time. o: {id, kind, s, e (UTC), off, secs, km, kcal, hr, src} */
export function session(o) {
  const ex = NAMES[o.kind], secs = Math.round(o.secs || (o.e - o.s) / 1000); if (!ex || !o.s || secs < 300 || secs > 86400) return null; const date = dateOf(o.s + o.off * MIN); if (!okDate(date)) return null;
  const said = [o.hr > 30 && `average heart rate ${Math.round(o.hr)}`, o.kcal > 0 && `${Math.round(o.kcal)} kcal`].filter(Boolean).join(', '), km = o.km > .05 ? Math.round(o.km * 100) / 100 : 0;
  return { id: `wt-${o.id || o.s}`, date, name: ex, note: `From ${o.src}${said ? `: ${said}` : ''}`, start: o.s, end: o.e || o.s + secs * 1000, watch: o.kind, entries: [{ id: 'e' + (o.id || o.s), ex: exerciseId(ex), note: '', sets: [{ w: 0, r: 0, t: secs, ...(km && { d: km }) }] }] };
}
const SIGN = ['spo2', 'br', 'vo2', 'fat', 'act', 'burn', 'floors', 'smm', 'lean', 'bw', 'bone', 'bmr', 'skin', 'sys', 'dia', 'sen', 'sls', 'apnea', 'irr', 'bb', 'str'];
export const RANGE = { bb: [0, 101, 0], str: [0, 101, 0], skin: [20, 42, 1], sys: [60, 260, 0], dia: [30, 160, 0], sen: [0, 101, 0], sls: [0, 101, 0], apnea: [0, 3, 0], irr: [0, 2, 0], smm: [5, 90, 1], lean: [18, 200, 1], bw: [10, 130, 1], bone: [.4, 9, 1], bmr: [600, 5000, 0], spo2: [60, 100.5, 0], br: [5, 50, 1], vo2: [10, 95, 1], fat: [2, 75, 1], act: [0, 12000, 0], burn: [500, 15000, 0], floors: [0, 1000, 0] };
/** Keeps a reading if it is one a person could have. */
export const sign = (r, d, k, v) => { const [lo, hi, n] = RANGE[k]; if (d && v > lo && v < hi && +v.toFixed(n)) put(r, d, { [k]: Math.min(k === 'spo2' ? 100 : hi, +v.toFixed(n)) }); };
export const blank = src => ({ src, sleep: [], days: new Map(), weights: new Map(), workouts: [], food: new Map() }), put = (r, d, o) => { if (d) r.days.set(d, { ...r.days.get(d), ...o }); };
export const finish = r => { for (const [d, n] of nights(r.sleep)) put(r, d, n); r.found = { nights: [...r.days.values()].filter(d => d.night).length, steps: [...r.days.values()].filter(d => d.steps).length, heart: [...r.days.values()].filter(d => d.rhr || d.nhr || d.hrv).length, weights: r.weights.size, signs: [...r.days.values()].filter(d => SIGN.some(k => d[k])).length, workouts: r.workouts.filter(w => w.watch !== 'walk').length, walks: r.workouts.filter(w => w.watch === 'walk').length, food: r.food?.size || 0 }; const all = [...r.days.keys(), ...(r.food?.keys() || []), ...r.weights.keys(), ...r.workouts.map(w => w.date)].sort(); r.from = all[0]; r.to = all.at(-1); return r; };
/* ---------- Samsung Health ---------- */
const SAM = [['sleep', /(shealth|samsung\.health)\.sleep(_data)?\.\d*\.?csv$/], ['joint', /shealth\.sleep_combined\.\d*\.?csv$/], ['stage', /health\.sleep_stage\.\d*\.?csv$/], ['steps', /shealth\.step_daily_trend\.\d*\.?csv$/], ['old', /tracker\.pedometer_day_summary\.\d*\.?csv$/], ['hr', /(tracker|samsung\.health)\.heart_rate\.\d*\.?csv$/], ['kg', /health\.weight\.\d*\.?csv$/], ['ex', /(shealth|samsung\.health)\.exercise\.\d*\.?csv$/], ['ox', /tracker\.oxygen_saturation\.\d*\.?csv$/], ['br', /health\.respiratory_rate\.\d*\.?csv$/], ['floor', /health\.floors_climbed\.\d*\.?csv$/], ['skin', /health\.skin_temperature\.\d*\.?csv$/], ['bp', /health\.blood_pressure\.\d*\.?csv$/], ['vital', /shealth\.vitality_score\.\d*\.?csv$/], ['kcal', /shealth\.calories_burned\.details\.\d*\.?csv$/], ['meal', /health\.nutrition\.\d*\.?csv$/], ['eaten', /health\.food_intake\.\d*\.?csv$/], ['foods', /health\.food_info\.\d*\.?csv$/]];
const samKind = n => /(^|\/)(jsons|files)\//.test(n) ? null : SAM.find(([, re]) => re.test(n.toLowerCase().replace(/ ?\(\d+\)/, '')))?.[0];
async function readSamsung(files, say) {
  const r = blank('Samsung Health'), by = {}; for (const f of files) { const k = samKind(f.name); if (k) (by[k] ||= []).push(f); } const each = async (k, cols, fn, what) => { for (const f of by[k] || []) { say?.(what); eachRow(await f.text(), cols, fn); } };
  // Samsung also writes how long each stage lasted beside the night itself, which stands in when the stage file has nothing for it.
  const TOTS = ['total_rem_duration', 'total_light_duration', 'factor_02', 'factor_05'], tots = x => { const [m, l, d, a] = TOTS.map(k => num(x[k]) || 0); return m + l > 0 && m + l + d < 1200 ? [a, m, l, d] : null; };
  const ids = new Map(), night = keep => x => { const s = local(x.start_time, x.time_offset), e = local(x.end_time, x.time_offset); if (!s || !e) return; const tot = tots(x), o = { s, e, st: [], ...(tot && { tot }), score: num(x.sleep_score), off: (s - moment(x.start_time)) / MIN }; r.sleep.push(o); if (keep && x.datauuid) ids.set(x.datauuid, o); };
  const COLS = ['datauuid', 'start_time', 'end_time', 'time_offset', 'sleep_score', ...TOTS]; await each('sleep', COLS, night(true), 'Reading your nights'); await each('joint', COLS, night(false), 'Reading your nights');
  // Some nights from years ago have stages and no night to go with them, so the night is put together from those.
  const lone = new Map(); await each('stage', ['sleep_id', 'stage', 'start_time', 'end_time', 'time_offset'], x => { const k = +x.stage - 40001; if (!x.sleep_id || !(k >= 0 && k < 4)) return; const a = moment(x.start_time), b = moment(x.end_time); if (!a || !(b > a)) return; let o = ids.get(x.sleep_id); if (!o) { o = lone.get(x.sleep_id); if (!o) lone.set(x.sleep_id, o = { s: Infinity, e: 0, st: [], off: offset(x.time_offset) ?? here(a) }); o.s = Math.min(o.s, a + o.off * MIN); o.e = Math.max(o.e, b + o.off * MIN); } o.st.push([[0, 2, 3, 1][k], a + o.off * MIN, b + o.off * MIN]); }, 'Reading sleep stages'); r.sleep.push(...lone.values());
  // One row for each device and one for all of them together. Use the joint row, or the largest, never the sum.
  const best = new Map(), step = (d, n, joint) => { if (!d || !(n > 0) || n > 2e5) return; const w = best.get(d); if (!w || (joint && !w.joint) || (joint === w.joint && n > w.n)) best.set(d, { n, joint }); };
  await each('steps', ['day_time', 'count', 'source_type', 'deviceuuid'], x => step(dayName(x.day_time), num(x.count), +x.source_type === -2 || x.deviceuuid === 'VfS0qUERdZ'), 'Reading your steps');
  if (!best.size) await each('old', ['day_time', 'step_count', 'deviceuuid'], x => step(dayName(x.day_time), num(x.step_count), x.deviceuuid === 'VfS0qUERdZ'), 'Reading your steps');
  for (const [d, { n }] of best) put(r, d, { steps: Math.round(n) });
  if (by.hr && r.sleep.length) { // Heart rate while asleep: the readings that fall inside a night.
    const N = [...r.sleep].sort((a, b) => a.s - b.s).map(o => Object.assign(o, { n: 0, sum: 0 })), find = t => { let a = 0, b = N.length - 1, hit = null; while (a <= b) { const m = a + b >> 1; if (N[m].s <= t) { hit = N[m]; a = m + 1; } else b = m - 1; } return hit && t <= hit.e ? hit : null; };
    await each('hr', ['start_time', 'time_offset', 'heart_rate'], x => { const v = num(x.heart_rate); if (!(v > 25 && v < 220)) return; const t = local(x.start_time, x.time_offset), o = t && find(t); if (o) { o.n++; o.sum += v; } }, 'Reading your heart rate'); for (const o of N) if (o.n >= 3) o.hr = o.sum / o.n;
  }
  await each('kg', ['start_time', 'time_offset', 'weight', 'body_fat', 'body_fat_mass', 'skeletal_muscle_mass', 'skeletal_muscle', 'fat_free_mass', 'total_body_water', 'basal_metabolic_rate'], x => { const v = num(x.weight), t = local(x.start_time, x.time_offset); if (t) { const d = dateOf(t), f = num(x.body_fat) || (v > 25 ? num(x.body_fat_mass) / v * 100 : 0); /* Older files give muscle only as a share of weight. */ for (const [k, y] of [['fat', f], ['smm', num(x.skeletal_muscle_mass) || (v > 25 ? num(x.skeletal_muscle) / 100 * v : 0)], ['lean', num(x.fat_free_mass)], ['bw', num(x.total_body_water)], ['bmr', num(x.basal_metabolic_rate)]]) if (y > 0) sign(r, d, k, y); } if (v > 25 && v < 400 && t && okDate(dateOf(t))) r.weights.set(dateOf(t), Math.round(v * 100) / 100); }, 'Reading your weight');
  await each('ex', ['datauuid', 'start_time', 'end_time', 'time_offset', 'exercise_type', 'duration', 'distance', 'total_calorie', 'calorie', 'mean_heart_rate', 'vo2_max'], x => { const s = moment(x.start_time); if (!s) return; sign(r, dateOf(s + (offset(x.time_offset) ?? here(s)) * MIN), 'vo2', num(x.vo2_max)); const w = session({ id: 's' + (x.datauuid || s), kind: SAMSUNG[+x.exercise_type], s, e: moment(x.end_time), off: offset(x.time_offset) ?? here(s), secs: num(x.duration) / 1000, km: num(x.distance) / 1000, kcal: num(x.calorie) || num(x.total_calorie), hr: num(x.mean_heart_rate), src: 'Samsung Health' }); if (w) r.workouts.push(w); }, 'Reading your workouts');
  for (const [k, col, key, how] of [['ox', 'spo2', 'spo2', 'mean'], ['br', 'average', 'br', 'mean'], ['floor', 'floor', 'floors', 'sum'], ['skin', 'temperature', 'skin', 'mean'], ['bp', 'systolic', 'sys', 'mean'], ['bp', 'diastolic', 'dia', 'mean']]) { const by = new Map(); await each(k, ['start_time', 'time_offset', col], x => { const v = num(x[col]), t = local(x.start_time, x.time_offset); if (v > 0 && t) { const o = by.get(dateOf(t)) || [0, 0]; o[0] += v; o[1]++; by.set(dateOf(t), o); } }, 'Reading everything else'); for (const [d, [a, n]] of by) if (okDate(d)) sign(r, d, key, how === 'sum' ? a : a / n); }
  await each('vital', ['day_time', 'total_score', 'shrv_value'], x => { const d = dayName(x.day_time), h = num(x.shrv_value); if (!d) return; sign(r, d, 'sen', num(x.total_score)); if (h > 3 && h < 300) put(r, d, { hrv: Math.round(h) }); }, 'Reading everything else');
  const FOOD = ['calorie', 'total_fat', 'saturated_fat', 'carbohydrate', 'sugar', 'dietary_fiber', 'protein', 'sodium'], made = x => ({ kcal: num(x.calorie), fat: num(x.total_fat), sat: num(x.saturated_fat), carb: num(x.carbohydrate), sug: num(x.sugar), fib: num(x.dietary_fiber), prot: num(x.protein), na: num(x.sodium) }), sums = [], plate = [], info = new Map();
  const when = x => { const t = local(x.start_time, x.time_offset), date = t && dateOf(t); return okDate(date) ? { date, hour: new Date(t).getUTCHours(), type: x.meal_type } : null; };
  await each('meal', ['datauuid', 'start_time', 'time_offset', 'meal_type', 'title', ...FOOD], x => { const w = when(x); if (w) sums.push({ ...w, ...made(x), id: x.datauuid || `${w.date}${w.type}${sums.length}`, title: x.title }); }, 'Reading your food diary');
  await each('eaten', ['datauuid', 'start_time', 'time_offset', 'meal_type', 'name', 'food_info_id', 'calorie'], x => { const w = when(x); if (w) plate.push({ ...w, id: x.datauuid || `${w.date}${w.type}f${plate.length}`, name: x.name, info: x.food_info_id, kcal: num(x.calorie) }); }, 'Reading your food diary');
  if (plate.length) await each('foods', ['datauuid', 'name', ...FOOD], x => info.set(x.datauuid, { name: x.name, ...made(x) }), 'Reading your food diary');
  r.food = diaryOf([samsungMeals(sums, plate, info)]);
  const act = new Map(); await each('kcal', ['day_time', 'active_calorie', 'rest_calorie', 'tef_calorie'], x => { const d = dayName(x.day_time), a = num(x.active_calorie); if (d && a > (act.get(d)?.[0] || 0)) act.set(d, [a, a + (num(x.rest_calorie) || 0) + (num(x.tef_calorie) || 0), num(x.rest_calorie) > 0]); }, 'Reading everything else'); for (const [d, [a, all, rest]] of act) { sign(r, d, 'act', a); if (rest) sign(r, d, 'burn', all); }
  return finish(r);
}
/* ---------- Garmin ---------- */
const GAR = [['sleep', /sleepdata[^/]*\.json$/i], ['day', /udsfile[^/]*\.json$/i], ['hrv', /healthstatusdata[^/]*\.json$/i], ['ex', /summarizedactivities[^/]*\.json$/i], ['vo2', /metricsmaxmet[^/]*\.json$/i]], garKind = n => GAR.find(([, re]) => re.test(n))?.[0];
const records = t => { let j; try { j = JSON.parse(t); } catch { return []; } return (Array.isArray(j) ? j : [j]).flatMap(x => { const v = x && typeof x === 'object' ? Object.values(x) : []; return v.length === 1 && Array.isArray(v[0]) ? v[0] : [x]; }).filter(x => x && typeof x === 'object'); };
async function readGarmin(files, say) {
  const r = blank('Garmin'); for (const f of files) { const k = garKind(f.name); if (!k) continue; say?.({ sleep: 'Reading your nights', day: 'Reading steps and heart rate', hrv: 'Reading heart rate variability', ex: 'Reading your workouts', vo2: 'Reading everything else' }[k]);
    for (const x of records(await f.text())) {
      if (k === 'day') { const d = dayName(x.calendarDate), n = num(x.totalSteps), h = num(x.restingHeartRate) || num(x.currentDayRestingHeartRate); if (d) { if (n > 0 && n < 2e5) put(r, d, { steps: Math.round(n) }); if (h > 25 && h < 150) put(r, d, { rhr: Math.round(h) }); sign(r, d, 'act', num(x.activeKilocalories)); sign(r, d, 'burn', num(x.totalKilocalories)); sign(r, d, 'floors', num(x.floorsAscendedInMeters) / 3.048); } }
      else if (k === 'vo2') sign(r, dayName(x.calendarDate), 'vo2', num(x.vo2MaxValue));
      else if (k === 'sleep') {
        const q = ['awakeSleepSeconds', 'remSleepSeconds', 'lightSleepSeconds', 'deepSleepSeconds'].map(n => (num(x[n]) || 0) / 60), len = q[1] + q[2] + q[3], day = dayName(x.calendarDate); if (len < 10) continue; sign(r, day, 'br', num(x.averageRespiration)); sign(r, day, 'spo2', num(x.spo2SleepSummary?.averageSPO2)); let a = moment(x.sleepStartTimestampGMT), b = moment(x.sleepEndTimestampGMT);
        // Without its times, a night still counts towards hours asleep.
        if (!a || !(b > a)) { if (day && !r.days.get(day)?.sleep) put(r, day, { sleep: Math.round(len / 60 * 100) / 100 }); continue; } a += here(a) * MIN; b += here(b) * MIN; r.sleep.push({ s: a, e: b, tot: q, score: num(x.sleepScores?.overallScore) || num(x.sleepScores?.overall?.value) });
      } else if (k === 'hrv') { const d = dayName(x.calendarDate), m = (x.metrics || []).find(m => m?.type === 'HRV'), v = num(m?.value); if (d && v > 5 && v < 300) put(r, d, { hrv: Math.round(v) }); }
      else { // This file gives milliseconds and centimetres.
        const s = moment(x.startTimeGmt ?? x.beginTimestamp), loc = num(x.startTimeLocal), ms = num(x.duration), cm = num(x.distance); if (!s || !ms) continue; const type = typeof x.activityType === 'object' ? x.activityType?.typeKey : x.activityType, w = session({ id: 'g' + (x.activityId || s), kind: kindFrom(type), s, off: loc ? Math.round((loc - s) / MIN) : here(s), secs: ms / 1000, km: cm / 1e5, hr: num(x.avgHr), src: 'Garmin' }); if (w) r.workouts.push(w); }
    } }
  return finish(r);
}
/* ---------- Google: Takeout, with Google Health (once Fitbit) and Google Fit ---------- */
const GOO = [['sleep', /(^|\/)sleep-\d[^/]*\.json$/i], ['steps', /(^|\/)steps-\d[^/]*\.json$/i], ['rhr', /(^|\/)resting_heart_rate-\d[^/]*\.json$/i], ['kg', /(^|\/)weight-\d[^/]*\.json$/i], ['ex', /(^|\/)exercise-\d[^/]*\.json$/i], ['hrv', /daily heart rate variability summary[^/]*\.csv$/i], ['ox', /daily spo2[^/]*\.csv$/i], ['br', /daily respiratory rate summary[^/]*\.csv$/i], ['fit', /(^|\/)daily activity metrics\.csv$/i], ['ses', /all sessions\/[^/]*\.json$/i]], gooKind = n => GOO.find(([, re]) => re.test(n))?.[0];
/** "03/20/24 23:55:00", which Fitbit's files write in UTC, or an ISO time. */
const fbTime = v => { const m = /^(\d\d)\/(\d\d)\/(\d\d)(?:\s+(\d\d:\d\d(?::\d\d)?))?$/.exec(String(v || '').trim()); return m ? moment(`20${m[3]}-${m[1]}-${m[2]} ${m[4] || '00:00:00'}`) : moment(v); };
/** Weight has no unit in the file. With its BMI the height gives it away: read in kilograms, pounds would make someone over 2.2 m. */
export const fbKg = (w, bmi) => bmi > 5 && w / bmi < 4.9 ? w : w / 2.2046226218;
async function readGoogle(files, say) {
  const r = blank(files.some(f => !['fit', 'ses', undefined].includes(gooKind(f.name))) ? 'Google Health' : 'Google Fit'), LV = { wake: 0, awake: 0, restless: 0, rem: 1, light: 2, asleep: 2, deep: 3 }, steps = new Map(), ids = new Set();
  for (const f of files) { const k = gooKind(f.name); if (!k) continue; say?.({ sleep: 'Reading your nights', steps: 'Reading your steps', ex: 'Reading your workouts', ses: 'Reading your workouts' }[k] || 'Reading everything else'); const t = await f.text();
    const csv = (cols, fn) => eachRow(t, cols, fn);
    if (k === 'hrv') csv(['timestamp', 'rmssd'], x => { const v = num(x.rmssd), d = dayName(x.timestamp); if (d && v > 3 && v < 300) put(r, d, { hrv: Math.round(v) }); });
    else if (k === 'ox') csv(['timestamp', 'average_value'], x => sign(r, dayName(x.timestamp), 'spo2', num(x.average_value)));
    else if (k === 'br') csv(['timestamp', 'daily_respiratory_rate'], x => sign(r, dayName(x.timestamp), 'br', num(x.daily_respiratory_rate)));
    else if (k === 'fit') csv(['Date', 'Step count', 'Average weight (kg)', 'Calories (kcal)'], x => { const d = dayName(x.Date), n = num(x['Step count']), w = num(x['Average weight (kg)']); if (!d) return; if (n > 0 && n < 2e5 && !r.days.get(d)?.steps) put(r, d, { steps: Math.round(n) }); if (w > 25 && w < 400 && !r.weights.has(d)) r.weights.set(d, Math.round(w * 100) / 100); });
    else for (const x of records(t)) {
      if (k === 'sleep') { if (ids.has(x.logId)) continue; ids.add(x.logId); const s = moment(x.startTime), e = moment(x.endTime); if (!s || !(e > s)) continue; const st = (x.levels?.data || []).map(p => { const a = moment(p.dateTime); return [LV[p.level] ?? 2, a, a + (num(p.seconds) || 0) * 1000]; }).filter(p => p[1] && p[2] > p[1]), real = x.type === 'stages' || (x.levels?.data || []).some(p => p.level === 'deep'), m = num(x.minutesAsleep); r.sleep.push({ s, e, st: real ? st : [], ...(!real && m > 0 && { tot: [Math.max(0, (e - s) / MIN - m), 0, m, 0] }) }); }
      else if (k === 'steps') { const a = fbTime(x.dateTime), v = num(x.value); if (a && v > 0) { const d = dateOf(a + here(a) * MIN); steps.set(d, (steps.get(d) || 0) + v); } }
      else if (k === 'rhr') { const d = fbTime(x.value?.date || x.dateTime), v = num(x.value?.value); if (d && v > 25 && v < 150 && okDate(dateOf(d))) put(r, dateOf(d), { rhr: Math.round(v) }); }
      else if (k === 'kg') { const d = fbTime(x.date), v = fbKg(num(x.weight), num(x.bmi)); if (d && okDate(dateOf(d))) { if (v > 25 && v < 400) r.weights.set(dateOf(d), Math.round(v * 100) / 100); sign(r, dateOf(d), 'fat', num(x.fat)); } }
      else if (k === 'ex') { const s = fbTime(x.startTime); if (!s || ids.has('x' + x.logId)) continue; ids.add('x' + x.logId); const ms = num(x.activeDuration) || num(x.duration), km = (num(x.distance) || 0) * (/mile/i.test(x.distanceUnit) ? 1.609344 : 1), w = session({ id: 'b' + (x.logId || s), kind: kindFrom(x.activityName), s, off: here(s), secs: ms / 1000, km, kcal: num(x.calories), hr: num(x.averageHeartRate), src: 'Google Health' }); if (w) r.workouts.push(w); sign(r, dateOf(s + here(s) * MIN), 'vo2', num(x.vo2Max?.vo2Max)); }
      else { const s = moment(x.startTime), e = moment(x.endTime), agg = n => { const a = (x.aggregate || []).find(a => String(a.metricName).includes(n)); return num(a?.floatValue) ?? num(a?.intValue); }; if (!s) continue; const w = session({ id: 'f' + s, kind: kindFrom(x.fitnessActivity), s, e, off: here(s), secs: parseFloat(x.duration) || 0, km: agg('distance') / 1000, kcal: agg('calories'), src: 'Google Fit' }); if (w) r.workouts.push(w); }
    } }
  for (const [d, n] of steps) if (okDate(d) && n < 2e5) put(r, d, { steps: Math.round(n) });
  return finish(r);
}
/* ---------- Health Connect, sent over by the Android app ---------- */
/** Readings of the body by the day, which arrive the same way from Health Connect and from Samsung Health itself. */
function bodily(r, j) {
  for (const k of SIGN) for (const [d, v] of j[k] || []) if (okDate(d)) sign(r, d, k, v);
  for (const [d, o] of j.comp || []) if (okDate(d) && o) { for (const [k, v] of [['fat', o.fat], ['lean', o.lean], ['smm', o.muscle], ['bw', o.water], ['bone', o.bone], ['bmr', o.bmr]]) if (num(v) > 0) sign(r, d, k, num(v)); if (o.kg > 25 && o.kg < 400 && !r.weights.has(d)) r.weights.set(d, Math.round(o.kg * 100) / 100); }
  return r;
}
const zoned = (t, off) => t + (off ?? here(t)) * MIN, asNight = x => ({ s: zoned(x.s, x.off), e: zoned(x.e, x.off), st: (x.st || []).map(([k, a, b]) => [k, zoned(a, x.off), zoned(b, x.off)]), hr: num(x.hr), score: num(x.score) });
const byDay = (r, j, l) => { for (const [k, lo, hi] of l) for (const [d, v] of j[k] || []) if (okDate(d) && v > lo && v < hi) put(r, d, { [k]: Math.round(v) }); };
const outings = (r, j, id, src) => { for (const x of j.ex || []) { const w = session({ ...x, id: id + x.id, kind: kindFrom(x.type), off: x.off ?? here(x.s), src: x.app || src }); if (w && !r.workouts.some(o => o.watch === w.watch && Math.abs(o.start - w.start) < 5 * MIN)) r.workouts.push(w); } };
/** What Samsung Health gave Ledger directly. With `state`, days that already have a figure from somewhere else keep it, so the two never take turns to overwrite each other. A night without stages gives way to the same night with them. */
const plates = (j, id, src) => (j.food || []).flatMap(x => { const t = zoned(x.s, x.off), d = dateOf(t), i = okDate(d) && item({ ...x, id: id + x.id, meal: mealFrom(x.meal, new Date(t).getUTCHours()), app: x.app || src }); return i ? [[d, i]] : []; });
export function readSam(j, state) {
  const r = bodily(blank('Samsung Health'), { ...j, sls: j.score }); byDay(r, j, [['steps', 0, 2e5]]); r.sleep = (j.sleep || []).map(asNight); outings(r, j, 'm', 'Samsung Health'); r.food = diaryOf([plates(j, 'm', 'Samsung Health')]);
  if (state) { finish(r); for (const [d, x] of r.days) { const was = state.days[d] || {}, fuller = x.night?.sg && was.from?.sleep && !was.night?.sg, o = Object.fromEntries(Object.entries(x).filter(([k]) => k === 'sleep' || k === 'night' ? !was.sleep || fuller : !(was[k] > 0))); if (Object.keys(o).length) r.days.set(d, o); else r.days.delete(d); } for (const b of state.bodyweight) r.weights.delete(b.date); r.sleep = []; }
  return finish(r);
}
/** `sam` fills in what Samsung Health keeps back from Health Connect. Where both have a figure, Health Connect's stands. Of two records of one night, the fuller one does. */
export function readBridge(j, sam) {
  const r = blank('Health Connect'); r.sleep = (j.sleep || []).map(asNight); byDay(r, j, [['steps', 0, 2e5], ['rhr', 25, 150], ['hrv', 3, 300]]);
  for (const [d, v] of j.weight || []) if (okDate(d) && v > 25 && v < 400) r.weights.set(d, Math.round(v * 100) / 100);
  outings(r, j, 'h', 'Health Connect'); bodily(r, j); r.food = diaryOf([plates(j, 'h', 'Health Connect'), ...(sam ? [plates(sam, 'm', 'Samsung Health')] : [])]);
  if (sam) { const s = readSam({ ...sam, sleep: null }); for (const [d, x] of s.days) r.days.set(d, { ...x, ...r.days.get(d) }); for (const [d, v] of s.weights) if (!r.weights.has(d)) r.weights.set(d, v); r.sleep.push(...(sam.sleep || []).map(asNight)); outings(r, sam, 'm', 'Samsung Health'); }
  return finish(r);
}
/** Several stretches of one history as if they had been read in one go. */
export function joinedUp(list) { const out = {}; for (const j of list) for (const [k, v] of Object.entries(j || {})) if (Array.isArray(v)) out[k] = (out[k] || []).concat(v); return out; }
/** How many nights, or days with steps, each year has, newest first, with how many days that year could have had. */
export function coverage(days, key, now) {
  const n = {}; for (const [d, x] of days) if (x[key] > 0 && d <= now) n[d.slice(0, 4)] = (n[d.slice(0, 4)] || 0) + 1; const ys = Object.keys(n).sort(); if (!ys.length) return []; const out = [];
  for (let y = +now.slice(0, 4); y >= +ys[0]; y--) { const all = Math.round((Date.parse(y === +now.slice(0, 4) ? now : `${y}-12-31`) - Date.parse(`${y}-01-01`)) / 864e5) + 1; out.push({ y: String(y), n: n[y] || 0, all }); } return out;
}
/** Works out what the chosen files are and reads them. Files need a name, and text() that gives what is inside. */
export async function readFiles(chosen, say) {
  let files = []; for (const f of chosen) files.push(...(/\.zip$/i.test(f.name) || f.type === 'application/zip' ? await unzip(f) : [{ name: f.webkitRelativePath || f.name, size: f.size, text: () => f.text(), blob: async () => f, stream: async () => f.stream(), head: () => f.slice(0, 4000).text() }]));
  const sam = files.some(f => samKind(f.name)), gar = files.some(f => garKind(f.name)), goo = files.some(f => gooKind(f.name));
  if (!sam && !gar && !goo && isTracks(files)) return readTracks(files, say);
  let apple = null, oura = false; if (!sam && !gar && !goo) { for (const f of files) if (!apple && await isApple(f)) apple = f; if (!apple) for (const f of files) if (!oura && await isOura(f)) oura = true; }
  if (!sam && !gar && !goo && !apple && !oura) throw new Error(files.some(f => /samsung/i.test(f.name)) ? 'Those Samsung files hold nothing Ledger uses. Choose the ones with sleep, sleep_stage, step_daily_trend, heart_rate, weight, exercise, nutrition or food in the name.' : 'Ledger did not recognise those files. Choose the files saved by Samsung Health, the zip from Garmin, Google, Apple Health, Oura or Strava, or an activity file ending in gpx, tcx or fit.');
  const r = apple ? await readApple(apple, say) : oura ? await readOura(files, say) : sam ? await readSamsung(files, say) : gar ? await readGarmin(files, say) : await readGoogle(files, say); if (!r.from) throw new Error('Those files are the right kind, but there was nothing in them to add.'); return r;
}
/* ---------- into the log ---------- */
export const PARTS = [['nights', 'Sleep', 'nights'], ['steps', 'Steps', 'days'], ['heart', 'Heart rate', 'days'], ['signs', 'Body scan, energy and fitness', 'days'], ['weights', 'Weight', 'days'], ['workouts', 'Runs, rides and swims', 'sessions'], ['walks', 'Walks', 'walks'], ['food', 'Food diary', 'days']];
const HEART = ['rhr', 'nhr', 'hrv'];
/** What would change. Figures typed in by hand stay as they are unless `over` is set. Nothing is saved here. */
export function plan(state, r, want, over = false) {
  const days = [], n = { nights: 0, steps: 0, heart: 0, signs: 0, weights: 0, workouts: 0, walks: 0, food: 0 }, kept = new Set();
  for (const [date, x] of r.days) {
    const was = state.days[date], d = { ...was, date, from: { ...was?.from } }; let hit = false; const set = (key, vals) => { for (const [k, v] of Object.entries(vals)) if (v == null) delete d[k]; else d[k] = v; d.from[key] = r.src; hit = true; };
    if (want.nights && x.sleep) { if (was?.sleep && !was.from?.sleep && !over) kept.add(date); else { if (was?.sleep !== x.sleep || JSON.stringify(was?.night) !== JSON.stringify(x.night)) n.nights++; set('sleep', { sleep: x.sleep, night: x.night || null }); } }
    if (want.steps && x.steps) { if (was?.steps && !was.from?.steps && !over) kept.add(date); else { if (was?.steps !== x.steps) n.steps++; set('steps', { steps: x.steps }); } }
    if (want.heart && HEART.some(k => x[k])) { if (HEART.some(k => x[k] && was?.[k] !== x[k])) n.heart++; set('heart', Object.fromEntries(HEART.filter(k => x[k]).map(k => [k, x[k]]))); }
    // Readings typed in by hand are listed in `own`.
    const S2 = SIGN.filter(k => x[k] && (over || !was?.own?.includes(k))); if (want.signs && S2.length) { if (S2.some(k => was?.[k] !== x[k])) n.signs++; set('signs', Object.fromEntries(S2.map(k => [k, x[k]]))); if (over && d.own) { d.own = d.own.filter(k => !S2.includes(k)); if (!d.own.length) delete d.own; } }
    if (hit && JSON.stringify(d) !== JSON.stringify(was)) days.push(d);
  }
  let bodyweight = state.bodyweight; if (want.weights) { const by = new Map(bodyweight.map(b => [b.date, b])); for (const [date, v] of r.weights) { const b = by.get(date); if (b && !b.src && !over) { kept.add(date); continue; } if (b?.v !== v) n.weights++; by.set(date, { date, v, src: r.src }); } if (n.weights) bodyweight = [...by.values()].sort((a, b) => a.date < b.date ? -1 : 1); }
  // A run logged by hand, or guided by Ledger, is not added a second time.
  const ids = new Set(state.workouts.map(w => w.id)), clash = w => state.workouts.some(o => o.date === w.date && !String(o.id).startsWith('wt-') && ((o.start && o.end && o.start < w.end && o.end > w.start) || o.entries.some(e => e.ex === w.entries[0].ex)));
  // The same run can arrive from a file and from Health Connect, or from two apps that both share it.
  const seen = state.workouts.filter(o => o.watch), same = w => seen.some(o => o.watch === w.watch && Math.abs(o.start - w.start) < 5 * MIN) || !seen.push(w);
  // A route or a heart rate trace joins the workout already there, whoever recorded it. Nothing else about that workout changes.
  const more = [], left = r.workouts.filter(w => { if (!w.track && !w.pulse) return true; const o = state.workouts.find(o => o.start && o.entries.length === 1 && o.entries[0].ex === w.entries[0].ex && Math.abs(o.start - w.start) < 5 * MIN && !more.some(m => m.id === o.id)); if (!o) return true; const add = { ...(w.track && !o.track && { track: w.track }), ...(w.pulse && !o.pulse && { pulse: w.pulse }) }; if (Object.keys(add).length && want[w.watch === 'walk' ? 'walks' : 'workouts']) more.push({ ...o, ...add }); return false; });
  const workouts = left.filter(w => want[w.watch === 'walk' ? 'walks' : 'workouts'] && !ids.has(w.id) && !clash(w) && !same(w)); workouts.push(...more); for (const w of workouts) n[w.watch === 'walk' || w.entries[0].ex === 'walking' ? 'walks' : 'workouts']++;
  const ate = want.food && r.food?.size ? planFood(state.diary || {}, r.food) : { diary: [], n: 0 }; n.food = ate.n;
  return { diary: ate.diary, days, bodyweight: n.weights ? bodyweight : null, workouts, n, kept: kept.size, total: Object.values(n).reduce((a, b) => a + b, 0) };
}
/** The same log with everything a watch added taken out. */
export function without(state) {
  const days = [], gone = []; for (const d of Object.values(state.days)) if (d.from && Object.keys(d.from).length) { const { from, ...x } = d; if (from.sleep) { delete x.sleep; delete x.night; } if (from.steps) delete x.steps; if (from.heart) HEART.forEach(k => delete x[k]); if (from.signs) SIGN.forEach(k => { if (!x.own?.includes(k)) delete x[k]; }); if (Object.keys(x).length > 1) days.push(x); else gone.push(d.date); }
  return { diary: ownFood(state.diary || {}), days, gone, workouts: state.workouts.filter(w => ((w.pulse && !w.pulse.live) || w.track) && !String(w.id).startsWith('wt-')).map(({ track, pulse, ...w }) => ({ ...w, ...(pulse?.live && { pulse }), ...(track?.live && { track }) })), bodyweight: state.bodyweight.filter(b => !b.src), drop: state.workouts.filter(w => String(w.id).startsWith('wt-')).map(w => w.id) };
}

