// Garmin Connect asked directly, with a key the person makes on Garmin's website. This file knows what to ask for and how to read the answers.
// Garmin does not promise their shape, so every figure is looked for by name, checked against what a person could have, and left out when it is missing.
import { blank, put, sign, finish, session, kindFrom, moment, dayName, here, dateOf } from './watch.js';
import { addDays, daysBetween } from './dates.js';
const MIN = 6e4, num = v => typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && Number.isFinite(+v) ? +v : 0, obj = v => v && typeof v === 'object' && !Array.isArray(v);
/** What went wrong, by the one word the app gives. */
export const WHY = {
  key: 'Garmin did not accept that key. It may have run out or been deleted. Make a new one on Garmin’s website and paste it in.',
  no: 'Garmin will not share anything with that key. Look at what it is allowed to read on Garmin’s website, or make a new one.',
  wait: 'Garmin says that was too many questions at once. Try again in a few minutes.',
  net: 'Garmin could not be reached. Check your connection and try again.',
  busy: 'Garmin did not answer properly. Try again in a few minutes.',
};
export class Trouble extends Error { constructor(why) { super(WHY[why] || WHY.busy); this.why = WHY[why] ? why : 'busy'; } }
/** Stretches of at most n days, newest first: [[from, to]]. */
export function stretches(from, to, n = 90) { const out = []; for (let b = to; b >= from; ) { const a = addDays(b, 1 - n) > from ? addDays(b, 1 - n) : from; out.push([a, b]); b = addDays(a, -1); } return out; }
/** The records in an answer, wherever Garmin put the list. */
export function rows(j, deep = 3) { if (Array.isArray(j)) return j.filter(obj); if (!obj(j) || !deep) return []; const l = Object.values(j).filter(v => Array.isArray(v) && v.some(obj)); if (l.length) return l.sort((a, b) => b.length - a.length)[0].filter(obj); for (const v of Object.values(j)) { const r = rows(v, deep - 1); if (r.length) return r; } return []; }
const KINDS = [['day', 'your days', (a, b) => `/usersummary-service/v2/dailysummaries?startDate=${a}&endDate=${b}`], ['sleep', 'your nights', (a, b) => `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${a}&endDate=${b}`], ['hrv', 'heart rate variability', (a, b) => `/hrv-service/hrv/daily/${a}/${b}`], ['kg', 'your weight', (a, b) => `/weight-service/weight/range/${a}/${b}?includeAll=false`], ['vo2', 'VO2 max', (a, b) => `/metrics-service/metrics/maxmet/daily/${a}/${b}`]];
/** Asks for everything between two days. ask(path) gives the answer or null, or throws Trouble. A kind that is not shared, or fails twice, is passed over and named in `missed`. */
export async function gather(ask, from, to, { say, nights = 0, rest = 12000, blankFor = 0 } = {}) {
  const raw = { day: [], sleep: [], hrv: [], kg: [], vo2: [], acts: [], stages: [], missed: [] }, off = new Set(); let good = 0, last = null;
  const one = async (k, path) => { if (off.has(k)) return null; for (let i = 0; ; i++) try { const j = await ask(path); good++; return j; } catch (e) { last = e; if (e.why === 'key' || e.why === 'net') throw e; if (e.why === 'no' || i) { off.add(k); raw.missed.push(k); return null; } await new Promise(ok => setTimeout(ok, e.why === 'wait' ? rest : rest / 6)); } };
  let quiet = 0; for (const [a, b] of stretches(from, to)) { let n = 0; for (const [k, name, path] of KINDS) { say?.(`Reading ${name}, ${b.slice(0, 4)}`); const l = rows(await one(k, path(a, b))); n += l.length; raw[k].push(...l); } quiet = n ? 0 : quiet + 1; if (blankFor && quiet >= blankFor) break; }
  for (let at = 0; at < 20000; at += 100) { say?.(at ? `Reading your activities, ${at} so far` : 'Reading your activities'); const l = rows(await one('acts', `/activitylist-service/activities/search/activities?start=${at}&limit=100&startDate=${from}&endDate=${to}`)); raw.acts.push(...l); if (l.length < 100) break; }
  // One question gives one night's stages, so only the newest are asked about.
  const l = raw.sleep.map(x => dayName((x.dailySleepDTO || x).calendarDate)).filter(Boolean).sort().reverse(), want = typeof nights === 'function' ? l.filter(nights).slice(0, 45) : l.slice(0, nights); let i = 0; for (const d of want) { say?.(`Reading the stages of your sleep, ${++i} of ${want.length}`); const j = await one('stages', `/sleep-service/sleep/dailySleep?date=${d}`); if (obj(j)) raw.stages.push(j); }
  if (!good && last) throw last; raw.missed = raw.missed.filter(k => k !== 'stages'); return raw;
}
const LEVEL = { 0: 3, 1: 2, 2: 1, 3: 0, deep: 3, light: 2, rem: 1, awake: 0 };
/** Garmin gives most weights in grams. Nobody is a tonne, and nobody is 400 g. */
const kilos = v => { const n = num(v); return n > 1000 ? n / 1000 : n; };
export function readLink(raw) {
  const r = blank('Garmin');
  for (const x of raw.day || []) { const d = dayName(x.calendarDate), h = x.heartRate || {}, c = x.calories || {}, n = num(x.movement?.steps ?? x.totalSteps), q = num(h.restingValue ?? x.restingHeartRate); if (!d) continue; if (n > 0 && n < 2e5) put(r, d, { steps: Math.round(n) }); if (q > 25 && q < 150) put(r, d, { rhr: Math.round(q) });
    sign(r, d, 'act', num(c.burnedActive ?? x.activeKilocalories)); sign(r, d, 'burn', num(c.burnedTotal ?? x.totalKilocalories)); sign(r, d, 'floors', num(x.movement?.floorsAscended ?? x.floorsAscended)); sign(r, d, 'bb', num(x.bodyBattery?.maxValue ?? x.bodyBatteryHighestValue)); sign(r, d, 'str', num(x.stress?.avgLevel ?? x.averageStressLevel)); if (!r.days.get(d)?.spo2) sign(r, d, 'spo2', num(x.pulseOx?.avgValue)); }
  const full = new Map((raw.stages || []).map(j => [dayName((j.dailySleepDTO || j).calendarDate), j]));
  for (const x0 of raw.sleep || []) { const x = x0.dailySleepDTO || x0, d = dayName(x.calendarDate), j = full.get(d), y = j ? { ...x, ...(j.dailySleepDTO || {}) } : x, q = ['awakeSleepSeconds', 'remSleepSeconds', 'lightSleepSeconds', 'deepSleepSeconds'].map(k => num(y[k]) / 60), len = q[1] + q[2] + q[3] || num(y.sleepTimeSeconds) / 60; if (!d || len < 10) continue;
    sign(r, d, 'br', num(y.averageRespirationValue)); sign(r, d, 'spo2', num(y.averageSpO2Value)); const g = moment(y.sleepStartTimestampGMT), e = moment(y.sleepEndTimestampGMT), ls = moment(y.sleepStartTimestampLocal), le = moment(y.sleepEndTimestampLocal), off = g && ls ? (ls - g) / MIN : g ? here(g) : 0, a = ls || g && g + off * MIN, b = le || e && e + off * MIN;
    // Without its times, a night still counts towards hours asleep.
    if (!a || !(b > a)) { put(r, d, { sleep: Math.round(len / 60 * 100) / 100 }); continue; }
    const st = rows(j?.sleepLevels || []).flatMap(p => { const f = moment(p.startGMT), t = moment(p.endGMT), v = LEVEL[p.activityLevel]; return f && t > f && v !== undefined ? [[v, f + off * MIN, t + off * MIN]] : []; }), hr = num(y.avgHeartRate ?? y.averageHeartRate ?? j?.restingHeartRate);
    r.sleep.push({ s: a, e: b, ...(st.length > 3 ? { st } : {}), ...(q[1] + q[2] + q[3] > 0 && { tot: q }), score: num(y.sleepScores?.overall?.value ?? y.sleepScores?.overallScore ?? y.sleepScores?.overall), ...(hr > 25 && hr < 150 && { hr }) }); }
  for (const x of raw.hrv || []) { const d = dayName(x.calendarDate), v = num(x.lastNightAvg ?? x.lastNight ?? x.hrvSummary?.lastNightAvg); if (d && v > 5 && v < 300) put(r, d, { hrv: Math.round(v) }); }
  for (const x0 of raw.kg || []) { const x = x0.latestWeight || x0, d = dayName(x.calendarDate || x0.summaryDate || x.date), v = kilos(x.weight); if (!d) continue; if (v > 25 && v < 400) r.weights.set(d, Math.round(v * 100) / 100); sign(r, d, 'fat', num(x.bodyFat)); sign(r, d, 'smm', kilos(x.muscleMass)); sign(r, d, 'bone', kilos(x.boneMass)); if (v > 25 && num(x.bodyWater) > 0) sign(r, d, 'bw', num(x.bodyWater) / 100 * v); }
  for (const x of raw.vo2 || []) { const g = x.generic || x.cycling || x; sign(r, dayName(g.calendarDate || x.calendarDate), 'vo2', num(g.vo2MaxPreciseValue) || num(g.vo2MaxValue)); }
  for (const x of raw.acts || []) { const s = moment(x.startTimeGMT) || moment(x.beginTimestamp), l = moment(x.startTimeLocal); if (!s) continue; const type = obj(x.activityType) ? x.activityType.typeKey : x.activityType, w = session({ id: 'g' + (x.activityId || s), kind: kindFrom(type), s, off: l && Math.abs(l - s) <= 14 * 36e5 ? Math.round((l - s) / MIN) : here(s), secs: num(x.duration), km: num(x.distance) / 1000, hr: num(x.averageHR), kcal: num(x.calories), src: 'Garmin' }); if (!w) continue; if (typeof x.activityName === 'string' && x.activityName.trim()) w.name = x.activityName.trim().slice(0, 60); w.gid = String(x.activityId || ''); r.workouts.push(w); }
  return finish(r);
}
/** Which activities to fetch the watch's own file for: the newest that have no route or heart rate here yet. */
export const wanting = (r, workouts, most) => r.workouts.filter(w => /^\d+$/.test(w.gid) && !workouts.some(o => o.start && Math.abs(o.start - w.start) < 5 * MIN && (o.track || o.pulse || o.tried))).sort((a, b) => b.start - a.start).slice(0, most);
/** Puts the route and heart rate from the watch's file on the activity they belong to. */
export function dress(w, got) { const g = got?.workouts?.find(x => Math.abs(x.start - w.start) < 15 * MIN) || (got?.workouts?.length === 1 ? got.workouts[0] : null); if (!g) return w; if (g.track) w.track = g.track; if (g.pulse) w.pulse = { ...g.pulse, src: 'Garmin' }; return w; }
/** Leaves alone what Garmin gave directly, when the same days also come round through Health Connect. */
const PART = { sleep: ['sleep', 'night'], steps: ['steps'], heart: ['rhr', 'nhr', 'hrv'] };
export function yielding(r, state, src = 'Garmin') { for (const [d, x] of r.days) { const f = state.days[d]?.from; if (f) for (const [k, l] of Object.entries(PART)) if (f[k] === src) for (const n of l) delete x[n]; if (f?.signs === src) for (const n of Object.keys(x)) if (state.days[d][n] != null && !Object.values(PART).flat().includes(n)) delete x[n]; } const kg = new Set(state.bodyweight.filter(b => b.src === src).map(b => b.date)); for (const d of [...r.weights.keys()]) if (kg.has(d)) r.weights.delete(d); return r; }
/** How far back a quiet look goes: a few days before the last one, or two weeks. */
export const sinceOf = (at, now) => { const d = at ? addDays(dateOf(at), -3) : addDays(now, -14); return daysBetween(d, now) > 60 ? addDays(now, -60) : d < addDays(now, -14) ? d : addDays(now, -Math.max(3, Math.min(14, daysBetween(d, now)))); };
