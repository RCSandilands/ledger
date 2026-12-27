// Turns "bench 80 for 5, 5, 5", "slept 7 and a half hours" or "ran 5k in 28 minutes" into things to save. All on the phone.
import { dayIn } from './when.js';
import { fromStone } from './well.js';
const N = '(\\d+(?:\\.\\d+)?)', MOOD = { rough: 1, awful: 1, terrible: 1, low: 2, meh: 2, tired: 2, down: 2, ok: 3, okay: 3, fine: 3, alright: 3, 'not bad': 3, good: 4, well: 4, great: 5, brilliant: 5, amazing: 5, fantastic: 5 };
/** Short names people use for the big ones, tried before anything else. */
const SHORT = { bench: ['flat barbell bench press', 'bench press'], 'bench press': ['flat barbell bench press'], squat: ['barbell squat', 'back squat', 'squat'], squats: ['barbell squat', 'back squat', 'squat'], 'back squat': ['barbell squat'], dead: ['deadlift'], deads: ['deadlift'], deadlifts: ['deadlift'], ohp: ['overhead press'], press: ['overhead press'], 'shoulder press': ['overhead press', 'shoulder press'], rdl: ['romanian deadlift'], rdls: ['romanian deadlift'], row: ['barbell row'], rows: ['barbell row'], curls: ['barbell curl', 'dumbbell curl'], curl: ['barbell curl', 'dumbbell curl'], dips: ['dips', 'dip'], chins: ['chin up'], chinups: ['chin up'], pullups: ['pull up'], pushups: ['push ups'], 'press ups': ['push ups'], 'press up': ['push ups'], pressups: ['push ups'] };
const flat = s => s.toLowerCase().replace(/[-–]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\bdb\b/g, 'dumbbell').replace(/\bbb\b/g, 'barbell').replace(/\bkb\b/g, 'kettlebell').replace(/\s+/g, ' ').trim(), one = w => w.replace(/(?<=[a-z][^s])s$/, '');
/** The exercise someone means: the one they do most, out of those whose name has every word. */
export function findLift(name, list, times = () => 0) {
  const n = flat(name).replace(/^(did|done|i did|just did|some|my|a|the) /, ''); if (n.length < 3) return null; const is = q => { const l = list.filter(e => flat(e.name) === q || e.aliases?.some(a => flat(a) === q)); return l[0]; };
  const exact = is(n); if (exact) return exact; const w = n.split(' ').map(one), l = list.filter(e => { const x = flat(e.name).split(' ').map(one); return w.every(q => x.some(y => y === q || (q.length > 4 && y.startsWith(q)))); });
  const short = (SHORT[n] || []).map(is).find(e => e && times(e.id)); if (short) return short;
  const used = l.filter(e => times(e.id)).sort((a, b) => times(b.id) - times(a.id))[0]; if (used) return used;
  for (const q of SHORT[n] || []) { const e = is(q); if (e) return e; } return l.sort((a, b) => a.name.length - b.name.length)[0] || null;
}
const secs = (s, unit) => { if (/:/.test(s)) { const p = s.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; } return +s * (/^h/.test(unit) ? 3600 : /^s/.test(unit) ? 1 : 60); };
const GO = [[/\b(?:ran|run|running|jog|jogged)\b/, 'running (outdoor)', 'Run'], [/\b(?:cycled|cycle|cycling|biked|rode|ride|bike)\b/, 'cycling (outdoor)', 'Ride'], [/\b(?:walked|walk|walking)\b/, 'walking', 'Walk'], [/\b(?:swam|swim|swimming)\b/, 'swimming', 'Swim'], [/\b(?:hiked|hike|hiking)\b/, 'hiking', 'Hike'], [/\b(?:rowed|erg)\b/, 'rowing machine', 'Row']];
/** What a line says to save, in order, with whatever was not understood left in `rest`. */
export function tell(text, { now, list = [], times, unit = 'kg' }) {
  let s = ' ' + text.toLowerCase().replace(/[’`]/g, "'").replace(/(\d),(\d{3})\b/g, '$1$2').replace(/×/g, 'x').replace(/½/g, '.5').replace(/\s+/g, ' ').trim() + ' ', date = now, clock = null; const acts = [];
  const eat = (re, f) => { const m = s.match(re); if (!m) return false; const r = f(m); if (r === false) return false; s = s.replace(m[0], ' '); return true; };
  const day = dayIn(s, now); if (day) { date = day.date; s = s.replace(day.text, ' '); }
  eat(/\b(?:at|around|about) (\d{1,2})(?:[:.](\d\d))? ?(am|pm)?\b(?! ?(?:kg|kilos?|lbs?|stone|st\b|x))/, m => { let h = +m[1]; if (h > 23 || +m[2] > 59 || (!m[2] && !m[3])) return false; if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0; clock = h * 60 + (+m[2] || 0); });
  // the body
  eat(new RegExp(`\\b(?:i )?(?:weigh(?:ed|ing)?(?: in)?|weight|bodyweight|body weight)(?: is| was| at|:)? ${N} ?(kg|kilos?|st|stone|lbs?|pounds)?(?: ?(?:and )?(\\d+) ?(?:lbs?|pounds))?(?= |,|\\.|$)`), m => { const u = m[2] || (unit === 'st' ? 'st' : 'kg'), kg = /^st/.test(u) ? fromStone(+m[1], +m[3] || 0) : /^(lb|pound)/.test(u) ? +m[1] / 2.2046226218 : +m[1]; if (!(kg > 25 && kg < 400)) return false; acts.push({ k: 'kg', v: Math.round(kg * 100) / 100 }); });
  const hrs = (a, b, half) => +a + (half ? .5 : 0) + (+b || 0) / 60, HR = `${N}( and a half)? ?(?:h|hrs?|hours?)?(?: (?:and )?(\\d{1,2}) ?(?:m|mins?|minutes?))?( and a half)?`;
  eat(new RegExp(`\\b(?:i )?(?:slept|sleep|asleep)(?: for| was|:)? ${HR}(?: hours?)?(?: last night)?(?= |,|\\.|$)`), m => { const v = hrs(m[1], m[3], m[2] || m[4]); if (!(v > 0 && v <= 16)) return false; acts.push({ k: 'sleep', v: Math.round(v * 100) / 100 }); }) || eat(new RegExp(`${N}( and a half)? ?(?:h|hrs?|hours?)(?: (?:and )?(\\d{1,2}) ?(?:m|mins?|minutes?))?(?: of)? sleep\\b(?: last night)?`), m => { const v = hrs(m[1], m[3], m[2]); if (!(v > 0 && v <= 16)) return false; acts.push({ k: 'sleep', v: Math.round(v * 100) / 100 }); });
  eat(/\b(?:did |walked |took )?(\d+(?:\.\d+)?)(k)? ?steps\b/, m => { const v = Math.round(+m[1] * (m[2] ? 1000 : 1)); if (v < 1 || v > 200000) return false; acts.push({ k: 'steps', v }); });
  eat(new RegExp(`\\b(?:drank |had )?(?:(a|an|one|two|three|four|five|half a|${N}) ?(ml|l|litres?|liters?|pints?|glass(?:es)?|bottles?|mugs?|cups?)?) ?(?:of )?water\\b`), m => { const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, 'half a': .5 }[m[1]] ?? +m[1], u = m[3] || 'glass', ml = Math.round(n * (/^ml/.test(u) ? 1 : /^l/.test(u) ? 1000 : /^pint/.test(u) ? 568 : /^bottle/.test(u) ? 500 : 250)); if (!(ml > 0 && ml <= 8000)) return false; acts.push({ k: 'water', v: ml }); });
  eat(new RegExp(`\\b(?:(?:i'm |i am |i )?(?:feel|feeling|felt)|mood)(?: is| was|:)?(?: really| very| pretty| quite| a bit| so)? (${Object.keys(MOOD).join('|')})\\b`), m => { acts.push({ k: 'mood', v: MOOD[m[1]] }); });
  // out on foot, a bike or in the water
  for (const [re, id, name] of GO) { if (!re.test(s) || !list.some(e => e.id === id)) continue; const before = s; let d = 0, t = 0;
    eat(new RegExp(`${N} ?(km|k|kilomet(?:re|er)s?|miles?|mi|m|met(?:re|er)s)\\b`), m => { d = +m[1] * (/^(mi|mile)/.test(m[2]) ? 1.609344 : /^m/.test(m[2]) ? .001 : 1); if (/^m(et|$)/.test(m[2]) && +m[1] < 100) return false; });
    eat(new RegExp(`(?:\\bin |\\bfor )?(\\d{1,2}:\\d\\d(?::\\d\\d)?|${N}) ?(hours?|hrs?|h|minutes?|mins?|min|seconds?|secs?)?(?: (?:and )?(\\d{1,2}) ?(?:m|mins?|minutes?))?\\b`), m => { if (!m[3] && !/:/.test(m[1])) return false; t = secs(m[1], m[3] || 'm') + (+m[4] || 0) * 60; });
    if ((d > 0 && d < 1000) || (t > 0 && t < 86400)) { s = s.replace(re, ' ').replace(/\bthe dogs?\b/, ' '); acts.push({ k: 'go', ex: id, name, sets: [{ ...(d && { d: Math.round(d * 100) / 100 }), ...(t && { t: Math.round(t) }) }] }); } else s = before; break; }
  // lifts: a name with numbers either side of it
  const parts = s.split(/;| then | \+ |(?<=\d) and (?=[a-z])|,(?= *[a-z])|\. (?=[a-z])/), keep = [];
  for (const p of parts) { const a = lift(p, list, times); if (a) acts.push(a); else keep.push(p); }
  const rest = keep.join(',').replace(/^[\s,.]+|[\s,.]+$/g, '').replace(/\s+,/g, ',').replace(/^(?:and|i|then)\b\s*/, '').trim(); return { acts, date, clock, rest: /^(?:and|i|on|at|had|did|today|then|a|for)?$/.test(rest) ? '' : rest };
}
function lift(p, list, times) {
  let s = ` ${p.trim()} `; if (!/\d/.test(s)) return null; const nums = '\\d+(?:(?: ?, ?| ?/ ?| )(?:and )?\\d+)*'; let w = null, reps = null, lone = false, m;
  s = s.replace(/\b(?:did|done|i|just|some|my)\b/g, ' ');
  s = s.replace(/(\d+(?:\.\d+)? ?(?:kg|kilos?|lbs?|pounds)?) x ?(\d+) ?x ?(\d+)\b/, (a, w, r, n) => /[a-z]/.test(w) ? `${w} ${n}x${r}` : a);
  // 60x8, 70x6, 80x4: a pair for each set
  const pairs = [...s.matchAll(/(\d+(?:\.\d+)?) ?(?:kg|kilos?)? ?(?:x|for) ?(\d+)\b(?! ?x ?\d|\.\d)/g)]; if (pairs.length > 1 && pairs.every(q => +q[1] > 12)) { const name = s.replace(/(\d+(?:\.\d+)?) ?(?:kg|kilos?)? ?(?:x|for) ?(\d+)/g, ' '); if (!/\d/.test(name)) return named(name, pairs.map(q => ({ w: +q[1], r: +q[2] })), list, times); }
  if (m = s.match(/(?:for )?(\d+) ?(seconds?|secs?|s|minutes?|mins?)\b/)) { const t = secs(m[1], m[2]), x = named(s.replace(m[0], ' '), [{ t }], list, times); return !/\d/.test(s.replace(m[0], '')) && t <= 7200 ? x : null; }
  // 3 sets of 8, 3x8, 80x5
  if (m = s.match(/(\d+) sets? (?:of|x) (\d+)/)) { if (+m[1] > 20) return null; reps = Array(+m[1]).fill(+m[2]); s = s.replace(m[0], ' '); }
  if (m = s.match(/(?:at |@ ?|with )?(\d+(?:\.\d+)?) ?(kg|kilos?|lbs?|pounds)\b/)) { w = /^(lb|pound)/.test(m[2]) ? Math.round(+m[1] / 2.2046226218 * 4) / 4 : +m[1]; s = s.replace(m[0], ' '); } else if (m = s.match(/(?:\bat|@) ?(\d+(?:\.\d+)?)\b/)) { w = +m[1]; s = s.replace(m[0], ' '); }
  if (!reps && (m = s.match(/(\d+(?:\.\d+)?) ?x ?(\d+)(?: ?x ?(\d+))?\b/))) { const [a, b, c] = [+m[1], +m[2], m[3] && +m[3]]; if (c && c <= 12) { w ??= a; reps = Array(c).fill(b); } else if (w == null && (a > 12 || a % 1)) { w = a; reps = [b]; } else if (a <= 12 && a % 1 === 0) reps = Array(a).fill(b); s = s.replace(m[0], ' '); if (reps && (m = s.match(/^([^\d]*)((?: ?,? ?\d+)+) *$/)) && a > 12) { reps.push(...m[2].match(/\d+/g).map(Number)); s = m[1]; } }
  if (reps && w == null && (m = s.match(/[a-z] +(\d+(?:\.\d+)?) *$/)) && +m[1] > 0) { w = +m[1]; s = s.replace(/(\d+(?:\.\d+)?) *$/, ' '); }
  if (!reps && w == null && (m = s.match(new RegExp(`(\\d+(?:\\.\\d+)?) (?:for|by) (${nums})`)))) { w = +m[1]; reps = m[2].match(/\d+/g).map(Number); s = s.replace(m[0], ' '); }
  if (!reps && (m = s.match(new RegExp(`(?:for )?(${nums})(?: reps?)?`)))) { const l = m[1].match(/\d+/g).map(Number); s = s.replace(m[0], ' '); if (w == null && l.length > 1 && l[0] >= 20 && l.slice(1).every(r => r < l[0] / 1.5)) w = l.shift(); lone = w == null && l.length === 1 && !/reps?/.test(m[0]) && !/^ *\d/.test(p); reps = l; }
  if (!reps?.length || reps.some(r => r < 1 || r > 500) || w > 1000 || /\d/.test(s)) return null; const a = named(s, reps.map(r => ({ ...(w != null && { w }), r })), list, times);
  // "bench 80" could be a weight with the reps to follow, so only a move done with bodyweight is taken as reps.
  return a && lone && list.find(e => e.id === a.ex).equip !== 'bodyweight' ? null : a;
}
function named(s, sets, list, times) {
  const x = findLift(s.replace(/\b(?:reps?|sets?|for|at|of|with|x|each|and)\b/g, ' ').replace(/[,.:]/g, ' ').trim(), list, times); return x && x.category !== 'Cardio' ? { k: 'lift', ex: x.id, name: x.name, sets } : null;
}
/** Whether leftover words are likely something eaten or drunk, not a search. */
export const eaten = s => /^(?:(?:i )?(?:had|ate|eaten|drank|have|having)\b)|\b(?:for|at) (?:breakfast|lunch|dinner|tea|supper|a snack)\b|^(?:breakfast|lunch|dinner|snack)\b/.test(s) || /^(?:an?|some|half|one|two|three|four|\d+) ?(?:g|ml|x)?\s+(?!min|week|day|hour|rep|set|cal|kcal|kg|km|step)[a-z]{3}/.test(s);
export const mealIn = s => /breakfast/.test(s) ? 'b' : /lunch/.test(s) ? 'l' : /dinner|supper|for tea\b/.test(s) ? 'd' : /snack/.test(s) ? 's' : null;
export const foodWords = s => s.replace(/\b(?:for|at) (?:my )?(?:breakfast|lunch|dinner|tea|supper|a snack)\b/g, ' ').replace(/^(?:my )?(?:breakfast|lunch|dinner|snack)(?: was|:)?\s+/, '').trim();
