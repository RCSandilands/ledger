// Reads single activity files, GPX, TCX and FIT, and the zip Strava sends when someone asks for all their data.
// A route is kept as a shape in metres from its first point. Where on earth it was is never saved, so a backup does not show where anyone lives.
import { blank, finish, session, kindFrom, here, csvRows } from './watch.js';
const MIN = 6e4, RAD = Math.PI / 180, num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const isTrack = n => /\.(gpx|tcx|fit)(\.gz)?$/i.test(n), isIndex = n => /(^|\/)activities\.csv$/i.test(n);
export const isTracks = files => files.some(f => isTrack(f.name)) || files.some(f => isIndex(f.name));
export const metres = (a, b) => { const la = (a.la + b.la) / 2 * RAD, x = (b.lo - a.lo) * RAD * Math.cos(la), y = (b.la - a.la) * RAD; return Math.hypot(x, y) * 6371000; };
/* ---------- FIT ---------- */
const FIT0 = 631065600, BASE = { 0: ['Uint8', 1, 255], 1: ['Int8', 1, 127], 2: ['Uint8', 1, 255], 0x83: ['Int16', 2, 0x7fff], 0x84: ['Uint16', 2, 0xffff], 0x85: ['Int32', 4, 0x7fffffff], 0x86: ['Uint32', 4, 0xffffffff], 0x88: ['Float32', 4, NaN], 0x89: ['Float64', 8, NaN], 0x0a: ['Uint8', 1, 0], 0x8b: ['Uint16', 2, 0], 0x8c: ['Uint32', 4, 0], 0x0d: ['Uint8', 1, 255] };
const SPORT = { 1: 'run', 2: 'bike', 5: 'swim', 11: 'walk', 15: 'row', 17: 'hike' }, SUB = { 1: 'tread', 45: 'tread', 5: 'spin', 6: 'spin', 14: 'row', 15: 'ell', 16: 'stair' };
/** The messages Ledger needs from a FIT file, as {message number: [{field number: value}]}. A file cut short gives what came before the cut. */
export function fitMessages(buf) {
  const d = new DataView(buf), bad = () => new Error('not a FIT file'); if (d.byteLength < 14) throw bad(); const head = d.getUint8(0); if (head < 12 || d.getUint32(8, false) !== 0x2e464954) throw bad();
  const end = Math.min(d.byteLength, head + d.getUint32(4, true)), defs = {}, out = { 0: [], 18: [], 20: [], 34: [] }; let p = head, last = 0;
  try { while (p < end) {
    const h = d.getUint8(p++), squeezed = h & 0x80, id = squeezed ? h >> 5 & 3 : h & 15;
    if (!squeezed && h & 0x40) { const little = d.getUint8(p + 1) === 0, n = d.getUint8(p + 4), f = []; const def = { little, no: d.getUint16(p + 2, little), f, dev: 0 }; p += 5; for (let i = 0; i < n; i++, p += 3) f.push([d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2)]); if (h & 0x20) { const k = d.getUint8(p++); for (let i = 0; i < k; i++, p += 3) def.dev += d.getUint8(p + 1); } defs[id] = def; continue; }
    const def = defs[id]; if (!def) throw bad(); const m = {}, want = out[def.no];
    for (const [no, size, type] of def.f) { const b = BASE[type]; if (b && size === b[1]) { const v = d['get' + b[0]](p, def.little); if (v !== b[2] && v === v) m[no] = v; } p += size; if (p > end) throw bad(); } p += def.dev;
    // A time can be squeezed into five bits, counted on from the last full one.
    if (squeezed) { const t = h & 31; last += (t - (last & 31) + 32) & 31; m[253] = last; } else if (m[253]) last = m[253];
    want?.push(m);
  } } catch (e) { if (!out[20].length && !out[18].length) throw bad(); }
  return out;
}
function readFit(buf) {
  const m = fitMessages(buf); if (m[0][0]?.[0] !== undefined && m[0][0][0] !== 4) return []; const at = t => (t + FIT0) * 1000, a = m[34][0], off = a?.[5] && a[253] ? Math.round((a[5] - a[253]) / 900) * 15 : null;
  const pts = m[20].filter(r => r[253]).map(r => ({ t: at(r[253]), ...(r[0] != null && r[1] != null && { la: r[0] * 180 / 2 ** 31, lo: r[1] * 180 / 2 ** 31 }), al: r[78] != null ? r[78] / 5 - 500 : r[2] != null ? r[2] / 5 - 500 : null, hr: r[3] || null, d: r[5] != null ? r[5] / 100 : null }));
  const ses = m[18].length ? m[18] : pts.length ? [{}] : []; return ses.map(s => { const from = s[2] ? at(s[2]) : pts[0]?.t, to = s[2] && s[7] ? from + s[7] : pts.at(-1)?.t; return { kind: SUB[s[6]] || SPORT[s[5]] || null, known: s[5] != null && s[5] !== 0, s: from, e: to, off, secs: s[8] / 1000 || null, km: s[9] / 1e5 || null, kcal: s[11], hr: s[16], up: s[22], pts: ses.length > 1 ? pts.filter(p => p.t >= from && p.t <= to) : pts }; });
}
/* ---------- GPX and TCX ---------- */
const pick = (x, n) => new RegExp(`<(?:[\\w.-]+:)?${n}(?:\\s[^>]*)?>\\s*(?:<!\\[CDATA\\[)?([^<\\]]*)`, 'i').exec(x)?.[1].trim() || '', plain = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '\'').replace(/&amp;/g, '&');
/** Each element called `n`, as [attributes, inside]. */
function* each(x, n) { const re = new RegExp(`<((?:[\\w.-]+:)?${n})(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</\\1>)`, 'g'); for (let m; (m = re.exec(x));) yield [m[2] || '', m[3] || '']; }
// Strava has written both words and its own numbers here.
const OLD = { 1: 'bike', 4: 'hike', 9: 'run', 10: 'walk', 16: 'swim' };
function readGpx(x) {
  return [...each(x, 'trk')].map(([, trk]) => { const pts = []; for (const [a, p] of each(trk, 'trkpt')) { const la = num(/\blat\s*=\s*["']([^"']+)/.exec(a)?.[1]), lo = num(/\blon\s*=\s*["']([^"']+)/.exec(a)?.[1]), t = Date.parse(pick(p, 'time')); if (t && la != null && lo != null) pts.push({ t, la, lo, al: num(pick(p, 'ele')), hr: num(pick(p, 'hr')) }); }
    const outside = trk.replace(/<(?:[\w.-]+:)?trkseg[\s\S]*$/, ''), type = pick(outside, 'type'), name = plain(pick(outside, 'name')); return { kind: OLD[type] || kindFrom(type) || kindFrom(name), known: !!type && !OLD[type] && !kindFrom(type) && !/^\d+$/.test(type), name, s: pts[0]?.t, e: pts.at(-1)?.t, pts }; });
}
function readTcx(x) {
  return [...each(x, 'Activity')].map(([a, act]) => { const pts = []; let secs = 0, m = 0, kcal = 0, first = 0; for (const [la, lap] of each(act, 'Lap')) { first ||= Date.parse(/StartTime\s*=\s*["']([^"']+)/.exec(la)?.[1]) || 0; const top = lap.replace(/<(?:[\w.-]+:)?Track>[\s\S]*$/, ''); secs += num(pick(top, 'TotalTimeSeconds')) || 0; m += num(pick(top, 'DistanceMeters')) || 0; kcal += num(pick(top, 'Calories')) || 0;
      for (const [, p] of each(lap, 'Trackpoint')) { const t = Date.parse(pick(p, 'Time')), lat = num(pick(p, 'LatitudeDegrees')), lo = num(pick(p, 'LongitudeDegrees')), beat = /<(?:[\w.-]+:)?HeartRateBpm[^>]*>([\s\S]*?)<\//i.exec(p)?.[1]; if (t) pts.push({ t, ...(lat != null && lo != null && { la: lat, lo }), al: num(pick(p, 'AltitudeMeters')), d: num(pick(p, 'DistanceMeters')), hr: beat ? num(beat.replace(/<[^>]*>/g, '')) : null }); } }
    const sport = /\bSport\s*=\s*["']([^"']+)/.exec(a)?.[1] || ''; return { kind: kindFrom(sport), known: false, s: first || pts[0]?.t || Date.parse(pick(act, 'Id')), e: pts.at(-1)?.t || 0, secs: secs || null, km: m / 1000 || null, kcal, pts }; });
}
/* ---------- from points to a workout ---------- */
/** Adds d, metres so far, and m, moving seconds so far. Standing still is left out of m. */
function measure(pts) {
  const l = pts.filter((p, i) => !i || p.t > pts[i - 1].t), own = l.filter(p => p.d != null).length > l.length / 2; let d = 0, m = 0, was = null, prev = null; const out = [];
  for (const p of l) {
    let step = 0; if (prev) { if (own) step = p.d != null ? Math.max(0, p.d - d) : 0; else if (p.la != null && was) step = metres(was, p); const dt = (p.t - prev.t) / 1000; if (!own && (step / dt > 40 || p.b)) step = 0; if (step / dt > .3 && !(dt > 30 && step / dt < .6)) m += dt; } else if (own) d = p.d || 0;
    d = own ? p.d ?? d : d + step; if (p.la != null) was = p; prev = p; out.push({ ...p, d, m });
  } const zero = out[0]?.d || 0; for (const p of out) p.d -= zero; return out;
}
/** Metres climbed, counting only rises of three metres or more so that a jumpy reading does not add up to a mountain. */
export function climb(al) { let up = 0, low = al[0], high = al[0]; for (const a of al) { if (a > high) high = a; else if (high - a >= 3) { if (high - low >= 3) up += high - low; low = high = a; } if (a < low) { low = a; high = a; } } return Math.round(up + (high - low >= 3 ? high - low : 0)); }
/** What Ledger keeps of a route: up to `most` evenly spaced points, {km, o: [latitude, longitude] of the start, xy: metres east and north of it, al, e: seconds since the start where stops make that differ from m, m: moving seconds, up, split: seconds for each kilometre, end: [km, seconds]}. */
export function trackOf(points, up, most = 240) {
  const p = measure(points), total = p.at(-1)?.d || 0; if (p.length < 10 || total < 200) return null; const n = Math.min(most, Math.max(20, Math.round(total / 20))), gps = p.filter(q => q.la != null), xy = gps.length > p.length / 2, high = p.filter(q => q.al != null).length > p.length / 2, o = gps[0];
  let i = 0; const at = m => { while (i < p.length - 2 && p[i + 1].d < m) i++; const a = p[i], b = p[i + 1], f = b.d > a.d ? Math.min(1, Math.max(0, (m - a.d) / (b.d - a.d))) : 0; return [a, b, f]; }, mix = (a, b, f) => a == null ? b : b == null ? a : a + (b - a) * f;
  const t = { km: Math.round(total) / 1000, m: [] }; const went = []; if (xy) { t.o = [+o.la.toFixed(5), +o.lo.toFixed(5)]; t.xy = []; } if (high) t.al = []; const cos = xy ? Math.cos(o.la * RAD) : 1; let spot = o;
  for (let k = 0; k < n; k++) { const [a, b, f] = at(total * k / (n - 1)); t.m.push(Math.round(mix(a.m, b.m, f))); went.push(Math.round((mix(a.t, b.t, f) - p[0].t) / 1000)); if (xy) { const la = mix(a.la, b.la, f) ?? spot.la, lo = mix(a.lo, b.lo, f) ?? spot.lo; spot = { la, lo }; t.xy.push(Math.round((lo - o.lo) * RAD * cos * 6371000), Math.round((la - o.la) * RAD * 6371000)); } if (high) t.al.push(Math.round((mix(a.al, b.al, f) ?? t.al.at(-1) ?? 0) * 10) / 10); }
  if (went.some((s, k) => Math.abs(s - t.m[k]) > 5)) t.e = went;
  i = 0; const laps = []; let was = 0; for (let k = 1; k * 1000 <= total && k <= 400; k++) { const [a, b, f] = at(k * 1000), m = mix(a.m, b.m, f); laps.push(Math.round(m - was)); was = m; } t.split = laps; const left = total - laps.length * 1000; if (left >= 100) t.end = [Math.round(left) / 1000, Math.round(p.at(-1).m - was)];
  const rise = up > 0 ? Math.round(up) : high ? climb(p.filter(q => q.al != null).map(q => q.al)) : 0; if (rise) t.up = rise; return t;
}
/** Heart rate through a workout, in the shape Ledger draws. */
export function pulseOf(points, s, e, src, kcal) {
  const l = points.filter(p => p.hr > 30 && p.hr < 240); if (l.length < 5 || e - s < 5 * MIN) return null; const step = Math.max(5, Math.ceil((e - s) / 1000 / 240)), n = Math.ceil((e - s) / 1000 / step), sum = new Float64Array(n), c = new Array(n).fill(0); let top = 0;
  for (const p of l) { const i = Math.min(n - 1, Math.floor((p.t - s) / 1000 / step)); if (i < 0) continue; sum[i] += p.hr; c[i]++; if (p.hr > top) top = p.hr; } if (!top) return null; return { c: c.map((k, i) => k ? Math.round(sum[i] / k) : 0), step, top: Math.round(top), src, ...(kcal > 0 && { kcal: Math.round(kcal) }) };
}
/** One recorded activity as a workout, or null if it is too short or a kind Ledger does not time. */
export function workoutFrom(a, src) {
  if (!a.s) return null; const t = a.pts?.length ? trackOf(a.pts, a.up) : null, last = a.pts?.length ? measure(a.pts).at(-1) : null, e = Math.max(a.e || 0, a.s + (a.secs || 0) * 1000), km = a.km || t?.km || 0, secs = a.secs || last?.m || (e - a.s) / 1000; let { kind } = a, guess = false;
  if (!kind) { if (a.known || !(km > .2)) return null; const v = km * 3600 / secs; kind = v < 7 ? 'walk' : v < 17 ? 'run' : 'bike'; guess = true; }
  const beats = pulseOf(a.pts || [], a.s, e, src, a.kcal), seen = beats?.c.filter(Boolean), w = session({ id: 'a' + Math.round(a.s / 1000), kind, s: a.s, e, off: a.off ?? here(a.s), secs, km, kcal: a.kcal, hr: a.hr || (seen ? seen.reduce((x, y) => x + y, 0) / seen.length : 0), src }); if (!w) return null;
  if (a.name && !/^(untitled|activity)$/i.test(a.name)) w.name = a.name.slice(0, 60); if (guess) w.note += '. The file did not say what it was, so Ledger went by the speed'; if (t) w.track = t; if (beats) w.pulse = beats; return w;
}
/* ---------- Strava's list of activities ---------- */
/** "Feb 3, 2026, 9:10:11 AM", or "3 Feb 2026, 09:10:11". Strava writes these in UTC. */
export function stravaTime(v) {
  const s = String(v || '').replace(/\u202f|\u00a0/g, ' '), m = /^(?:([A-Z][a-z]{2})\w* (\d{1,2}), |(\d{1,2}) ([A-Z][a-z]{2})\w*,? )(\d{4}),? (\d{1,2}):(\d\d)(?::(\d\d))?\s*([AP]M)?$/i.exec(s.trim()); if (!m) return null; const mon = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf((m[1] || m[4]).toLowerCase()); if (mon < 0 || mon % 3) return null;
  let h = +m[6]; if (m[9]) h = h % 12 + (/p/i.test(m[9]) ? 12 : 0); return Date.UTC(+m[5], mon / 3, +(m[2] || m[3]), h, +m[7], +(m[8] || 0));
}
export function readIndex(text) {
  const rows = [...csvRows(text)], head = (rows.shift() || []).map(h => h.trim().toLowerCase()), col = (...n) => { for (const k of n) { const i = head.indexOf(k); if (i >= 0) return i; } return -1; }, C = { t: col('activity date'), name: col('activity name'), type: col('activity type'), file: col('filename'), secs: col('moving time', 'elapsed time'), kcal: col('calories'), hr: col('average heart rate'), up: col('elevation gain') };
  // The first Distance column is rounded and in the units of the account. The second, where there is one, is in metres.
  const D = head.flatMap((h, i) => h === 'distance' ? [i] : []); if (C.t < 0 || C.type < 0) return null; const at = (r, i) => i < 0 ? '' : r[i] ?? '';
  return rows.map(r => { const s = stravaTime(at(r, C.t)), secs = num(at(r, C.secs)); return { s, name: at(r, C.name).trim(), type: at(r, C.type), kind: kindFrom(at(r, C.type)), file: at(r, C.file).trim(), secs, e: s && secs ? s + secs * 1000 : null, km: D.length > 1 ? num(at(r, D.at(-1))) / 1000 : num(at(r, D[0])), kcal: num(at(r, C.kcal)), hr: num(at(r, C.hr)), up: num(at(r, C.up)) }; }).filter(a => a.s);
}
/* ---------- the way in ---------- */
export async function readTracks(files, say) {
  const list = files.find(f => isIndex(f.name)), index = list ? readIndex(await list.text()) : null; if (list && !index) throw new Error('Strava’s list of activities was not in English, so Ledger could not read it. Change the language on Strava’s website, ask for the export again, or choose the single activity files.');
  const src = list ? 'Strava' : 'an activity file', r = blank(list ? 'Strava' : 'your activity files'), L = files.filter(f => isTrack(f.name)), by = new Map((index || []).map(a => [a.file.split('/').pop().toLowerCase(), a])), used = new Set(); let bad = 0, n = 0;
  const put = w => { if (w) r.workouts.push(w); else bad++; };
  for (const f of L) {
    if (!(n++ % 10)) { say?.(L.length > 1 ? `Reading ${n} of ${L.length}` : 'Reading your activity'); await new Promise(ok => setTimeout(ok)); }
    const row = by.get(f.name.split('/').pop().toLowerCase()); if (row) { used.add(row); if (!row.kind) { bad++; continue; } }
    try {
      let b = await f.blob(); const g = new Uint8Array(await b.slice(0, 2).arrayBuffer()); if (g[0] === 0x1f && g[1] === 0x8b) b = await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
      const name = f.name.replace(/\.gz$/i, ''), got = /\.fit$/i.test(name) ? readFit(await b.arrayBuffer()) : /\.tcx$/i.test(name) ? readTcx(await b.text()) : readGpx(await b.text()), l = got.filter(a => a.s);
      if (!l.length) { put(row ? workoutFrom(row, src) : null); continue; }
      for (const a of l) put(workoutFrom(row && l.length === 1 ? { ...a, kind: row.kind, name: row.name, kcal: a.kcal || row.kcal, up: a.up || row.up, secs: a.secs || row.secs } : a, src));
    } catch { put(row ? workoutFrom(row, src) : null); }
  }
  for (const a of index || []) if (!used.has(a)) put(a.kind ? workoutFrom(a, src) : null);
  if (!r.workouts.length) throw new Error(bad ? 'There was nothing in there Ledger could add. It takes runs, walks, hikes, rides, rows and swims of five minutes or more.' : 'There were no activities in that file.');
  r.left = bad; r.tracks = true; return finish(r);
}
