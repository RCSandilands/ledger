import { S, exMap, ex } from '../lib/store.js';
import { BODY } from '../ui/body-data.js';
import { MUSCLES } from '../lib/muscles.js';
import { muscleSets, setCount, workoutVolume, tonnes, setText, e1rm, many, kg1 } from '../lib/stats.js';
import { fLong } from '../lib/dates.js';
import { workoutTitle, workoutAwards, awardText, minutes } from './common.js';
import { ACROSS, coverAt, leadOf } from '../lib/covers.js';
import { sheetUrl } from '../ui/tint.js';
import { sendFile, toast } from '../ui/kit.js';
// Pictures to share wear the dark brand colours, whichever look the app has on.
const brand = () => { const e = document.createElement('i'), o = {}; e.className = 'dk'; e.hidden = true; document.body.append(e); const css = getComputedStyle(e); for (const k of ['bg', 's1', 's2', 'line', 'mus', 'skin', 'ink', 'mut', 'ac', 'on']) o['--' + k] = css.getPropertyValue('--' + k).trim(); e.remove(); return n => o[n]; };
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
const pic = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const bytes = c => { const raw = atob(c.toDataURL('image/png').split(',')[1]); return Uint8Array.from(raw, x => x.charCodeAt(0)); };
/** A sheet to paint on, with the words, body map and mark every shared picture uses. */
async function sheet(W, H) {
  const v = brand(), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; await document.fonts.ready;
  const font = (z, wt = 500, st = 'normal') => { g.font = `${wt} ${z}px Archivo, sans-serif`; try { g.fontStretch = st; } catch { /* Drawn at its normal width. */ } }, put = (t, x, y, z, wt = 500, col = '--ink', al = 'left', st) => { font(z, wt, st); g.fillStyle = v(col) || col; g.textAlign = al; g.fillText(t, x, y); const w = g.measureText(t).width; g.textAlign = 'left'; return w; };
  const fit = (t, max, z, wt, st) => { font(z, wt, st); if (g.measureText(t).width <= max) return t; while (t && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  /** Words over as many lines as it takes, up to n. Gives back the lines. */
  const wrap = (t, max, n, z, wt, st) => { font(z, wt, st); const out = ['']; for (const q of t.split(' ')) { const l = out.at(-1), k = l ? l + ' ' + q : q; if (g.measureText(k).width <= max || !l) out[out.length - 1] = k; else out.push(q); } const kept = out.slice(0, n); if (out.length > n) kept[n - 1] = kept[n - 1] + '…'; return kept.map(l => fit(l, max, z, wt, st)); };
  const mark = (x, y, col = '--ac') => { g.fillStyle = v(col); g.save(); g.translate(x, y); g.fill(new Path2D('M8 6h13v42h35v10H8z')); g.fill(new Path2D('M26 21h10v22H26zM41 31h8v12h-8z')); g.restore(); };
  const bodies = (ms, x0, y0, h, gap) => { const max = Math.max(1, ...Object.values(ms)); ['front', 'back'].forEach((side, i) => { const b = BODY[S.profile.figure][side], [x, y, , bh] = b.vb.split(' ').map(Number), k = h / bh; g.save(); g.translate(x0 + i * gap, y0); g.scale(k, k); g.translate(-x, -y); for (const [m, d] of Object.entries(b.parts)) { const l = MUSCLES[m] ? (ms[m] || 0) / max : 0; g.fillStyle = l ? mix(v('--mus'), v('--ac'), .22 + .78 * l) : v(MUSCLES[m] ? '--mus' : '--skin'); g.fill(new Path2D(d)); } g.restore(); }); };
  const box = (x, y, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  g.fillStyle = v('--bg'); g.fillRect(0, 0, W, H); return { v, c, g, put, fit, wrap, mark, bodies, box };
}
/** The body map by itself, for the widget: PNG bytes as base64, with nothing behind it. */
export async function paintMap(ms) { const { c, g, bodies } = await sheet(640, 400); g.clearRect(0, 0, 640, 400); bodies(ms, 110, 10, 380, 230); return c.toDataURL('image/png').split(',')[1]; }
/** A picture of one workout: the lead move large, the name across it, then what was lifted. */
export async function paintWorkout(w) {
  const won = workoutAwards(w), rows = (won.length ? won.map(a => [a.x.name, setText(a.set), awardText(a)]) : w.entries.map(e => { const s = [...e.sets].sort((a, b) => e1rm(b) - e1rm(a) || b.w - a.w || b.r - a.r)[0]; return [ex(e.ex).name, setText(s)]; })).slice(0, 4);
  const W = 1080, H = 1350, { v, c, g, put, fit, wrap, mark, bodies, box } = await sheet(W, H), ac = v('--ac'), bg = v('--bg'), P = 800;
  g.fillStyle = ac; g.fillRect(0, 0, W, P); const x = leadOf(w.entries.map(e => ex(e.ex))), i = coverAt(x), im = i >= 0 && await pic(sheetUrl('cover'));
  if (im) { const t = im.naturalWidth / ACROSS, z = 760; g.drawImage(im, i % ACROSS * t, Math.floor(i / ACROSS) * t, t, t, 370, P - z + 4, z, z); } else { box(560, 90, 460, 620, 40, bg); bodies(muscleSets([w], exMap(), w.date, w.date), 590, 140, 520, 205); }
  mark(60, 54, '--on'); put('Ledger', 136, 100, 40, 720, '--on'); put(fLong(w.date), 72, 160, 32, 550, '--on');
  const name = wrap(workoutTitle(w), 560, 3, 96, 820, 'condensed'); name.forEach((l, k) => put(l, 68, P - 62 - (name.length - 1 - k) * 92, 96, 820, '--on', 'left', 'condensed'));
  const vol = workoutVolume(w, exMap()), mins = minutes(w), km = w.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.d || 0), 0), 0), facts = [vol > 0 && [tonnes(vol), 'lifted'], km > 0 && [`${+km.toFixed(2)} km`, 'covered'], mins && [String(mins), mins === 1 ? 'minute' : 'minutes'], [String(setCount(w)), setCount(w) === 1 ? 'set' : 'sets']].filter(Boolean).slice(0, 3);
  facts.forEach(([a, b], k) => { const at = 72 + k * 320; put(a, at, P + 104, 76, 760, '--ink', 'left', 'semi-condensed'); put(b, at, P + 148, 30, 500, '--mut'); });
  g.fillStyle = v('--line'); g.fillRect(72, P + 184, W - 144, 2); const step = Math.min(92, (H - P - 220) / rows.length);
  rows.forEach(([n, s, a], k) => { const y = P + 238 + k * step, used = put(s, W - 72, y, 38, 680, '--ink', 'right'); put(fit(n, W - 184 - used, 38, 540), 72, y, 38, 540); if (a) put(fit(a, W - 184 - used, 27, 540), 72, y + 35, 27, 540, '--ac'); });
  return bytes(c);
}
// Drawn as bytes, not a blob: that can be put off for seconds, long enough for a phone to refuse the share sheet.
export async function shareWorkout(w) { if (await sendFile(await paintWorkout(w), `ledger-${w.date}.png`, 'image/png')) toast('Workout image ready'); }
/** A picture of one month, its training days as a calendar. */
export async function paintMonth(r, name) {
  const W = 1080, H = 1350, { v, c, g, put, fit, mark, bodies, box } = await sheet(W, H), s = 92, x0 = 72, rows = Math.ceil((r.first + r.len) / 7);
  mark(60, 54); put('Ledger', 136, 100, 40, 720); put(r.m.slice(0, 4), W - 72, 100, 34, 500, '--mut', 'right'); put(name, 66, 270, 150, 820, '--ac', 'left', 'condensed');
  for (let i = 0; i < r.len; i++) { const k = i + r.first, x = x0 + k % 7 * s, y = 340 + Math.floor(k / 7) * s, on = r.on[i]; box(x, y, s - 12, s - 12, 22, on ? v('--ac') : v('--s1')); put(String(i + 1), x + (s - 12) / 2, y + 51, 30, on ? 720 : 500, on ? '--on' : '--mut', 'center'); }
  bodies(r.muscles, 736, 340, 400, 146); const y = 340 + rows * s + 90;
  [[String(r.days), 'training days'], r.vol && [tonnes(r.vol), 'lifted'], [String(r.prs.length), 'all-time bests']].filter(Boolean).forEach(([a, b], i) => { put(a, 72 + i * 320, y, 80, 760, '--ink', 'left', 'semi-condensed'); put(b, 72 + i * 320, y + 46, 30, 500, '--mut'); });
  g.fillStyle = v('--line'); g.fillRect(72, y + 84, W - 144, 2); const list = r.gains.length ? r.gains.map(q => [q.x.name, `+${kg1(q.up)} kg`]) : r.top.map(q => [q.x.name, many(q.n, 'session')]);
  list.slice(0, Math.floor((H - y - 110) / 66)).forEach(([n, t], i) => { const at = y + 146 + i * 66, used = put(t, W - 72, at, 36, 660, '--ink', 'right'); put(fit(n, W - 180 - used, 36, 520), 72, at, 36, 520); });
  return bytes(c);
}
/** One tall picture of a year. */
export async function paintYear(r) {
  const v = brand(), W = 1080, H = 1920, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; await document.fonts.ready;
  const font = (z, wt = 500) => { g.font = `${wt} ${z}px Archivo, sans-serif`; }, put = (t, x, y, z, wt, col = '--ink', al = 'left') => { font(z, wt); g.fillStyle = v(col); g.textAlign = al; g.fillText(t, x, y); };
  g.fillStyle = v('--bg'); g.fillRect(0, 0, W, H); g.fillStyle = v('--ac'); g.save(); g.translate(72, 86); g.fill(new Path2D('M8 6h13v42h35v10H8z')); g.fill(new Path2D('M26 21h10v22H26zM41 31h8v12h-8z')); g.restore(); put('Ledger', 148, 132, 38, 700); put(S.profile.name || '', W - 80, 132, 32, 500, '--mut', 'right');
  put(String(r.y), 72, 400, 260, 780, '--ac');
  const max = Math.max(1, ...Object.values(r.muscles)); ['front', 'back'].forEach((side, i) => { const b = BODY[S.profile.figure][side], [x, y, bw, bh] = b.vb.split(' ').map(Number), k = 640 / bh; g.save(); g.translate(60 + i * 300, 480); g.scale(k, k); g.translate(-x, -y); for (const [m, d] of Object.entries(b.parts)) { const l = MUSCLES[m] ? (r.muscles[m] || 0) / max : 0; g.fillStyle = l ? mix(v('--mus'), v('--ac'), .22 + .78 * l) : v(MUSCLES[m] ? '--mus' : '--skin'); g.fill(new Path2D(d)); } g.restore(); });
  [[String(r.days), 'training days'], [tonnes(r.vol), 'lifted'], [String(r.prs.length), 'all-time bests']].forEach(([a, b], i) => { put(a, 690, 620 + i * 190, 84, 720); put(b, 692, 668 + i * 190, 34, 500, '--mut'); });
  const mx = Math.max(1, ...r.month), s = (W - 160) / 12; r.month.forEach((n, i) => { const h = Math.max(3, n / mx * 170); g.fillStyle = n === mx ? v('--ac') : mix(v('--bg'), v('--ac'), .45); g.beginPath(); g.roundRect(80 + i * s + 5, 1400 - h, s - 10, h, 6); g.fill(); put('JFMAMJJASOND'[i], 80 + i * s + s / 2, 1444, 28, 500, '--mut', 'center'); });
  put('Most trained', 80, 1556, 34, 500, '--mut'); r.top.slice(0, 4).forEach((t, i) => { let n = t.x.name; font(40, 600); while (g.measureText(n).width > 640) n = n.slice(0, -2); put(n, 80, 1622 + i * 70, 40, 600); put(many(t.n, 'session'), W - 80, 1622 + i * 70, 36, 500, '--mut', 'right'); });
  const raw = atob(c.toDataURL('image/png').split(',')[1]); return Uint8Array.from(raw, x => x.charCodeAt(0));
}
