import { S, exMap, ex } from '../lib/store.js';
import { BODY } from '../ui/body-data.js';
import { MUSCLES } from '../lib/muscles.js';
import { muscleSets, setCount, workoutVolume, tonnes, setText, e1rm, many } from '../lib/stats.js';
import { fLong } from '../lib/dates.js';
import { workoutTitle, workoutAwards, awardText, minutes } from './common.js';
import { sendFile, toast } from '../ui/kit.js';
// Pictures to share wear the dark brand colours, whichever look the app has on.
const brand = () => { const e = document.createElement('i'), o = {}; e.className = 'dk'; e.hidden = true; document.body.append(e); const css = getComputedStyle(e); for (const k of ['bg', 's1', 's2', 'line', 'mus', 'skin', 'ink', 'mut', 'ac', 'on']) o['--' + k] = css.getPropertyValue('--' + k).trim(); e.remove(); return n => o[n]; };
const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
export async function shareWorkout(w) {
  const won = workoutAwards(w), rows = (won.length ? won.map(a => [a.x.name, setText(a.set), awardText(a)]) : w.entries.map(e => { const s = [...e.sets].sort((a, b) => e1rm(b) - e1rm(a) || b.w - a.w || b.r - a.r)[0]; return [ex(e.ex).name, setText(s)]; })).slice(0, 5);
  const v = brand(), W = 1080, H = 1080 + rows.length * 90 - 40, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  await document.fonts.ready; const font = (z, wt = 500) => { g.font = `${wt} ${z}px Archivo, sans-serif`; };
  const fit = (t, max) => { if (g.measureText(t).width <= max) return t; while (t && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  g.fillStyle = v('--bg'); g.fillRect(0, 0, W, H); g.fillStyle = v('--ac'); g.save(); g.translate(72, 66); g.fill(new Path2D('M8 6h13v42h35v10H8z')); g.fill(new Path2D('M26 21h10v22H26zM41 31h8v12h-8z')); g.restore();
  g.fillStyle = v('--ink'); font(38, 700); g.fillText('Ledger', 148, 112); g.fillStyle = v('--mut'); font(32); g.textAlign = 'right'; g.fillText(S.profile.name || '', W - 80, 112); g.textAlign = 'left';
  g.fillStyle = v('--ink'); font(76, 750); g.fillText(fit(workoutTitle(w), W - 160), 80, 244); g.fillStyle = v('--mut'); font(36); g.fillText(fLong(w.date), 80, 300);
  const ms = muscleSets([w], exMap(), w.date, w.date), max = Math.max(1, ...Object.values(ms));
  ['front', 'back'].forEach((side, i) => { const b = BODY[S.profile.figure][side], [x, y, bw, bh] = b.vb.split(' ').map(Number), k = 560 / bh; g.save(); g.translate(70 + i * 275, 350); g.scale(k, k); g.translate(-x, -y); for (const [m, d] of Object.entries(b.parts)) { const l = MUSCLES[m] ? (ms[m] || 0) / max : 0; g.fillStyle = l ? mix(v('--mus'), v('--ac'), .22 + .78 * l) : v(MUSCLES[m] ? '--mus' : '--skin'); g.fill(new Path2D(d)); } g.restore(); });
  const vol = workoutVolume(w, exMap()), mins = minutes(w), facts = [[String(setCount(w)), 'sets'], vol && [tonnes(vol), 'lifted'], mins && [String(mins), mins === 1 ? 'minute' : 'minutes']].filter(Boolean);
  facts.forEach(([a, b], i) => { const y = 470 + i * 160; g.fillStyle = v('--ink'); let z = 88; do font(z, 700); while (g.measureText(a).width > W - 740 && (z -= 4)); g.fillText(a, 660, y); g.fillStyle = v('--mut'); font(34); g.fillText(b, 662, y + 46); });
  g.fillStyle = v('--line'); g.fillRect(80, 950, W - 160, 2);
  rows.forEach(([n, s, a], i) => { const y = 1020 + i * 90; g.fillStyle = v('--ink'); font(38, 600); g.textAlign = 'right'; g.fillText(s, W - 80, y); const used = g.measureText(s).width; g.textAlign = 'left'; font(38, 500); g.fillText(fit(n, W - 200 - used), 80, y); if (a) { g.fillStyle = v('--ac'); font(28); g.fillText(a, 80, y + 36); } });
  // toBlob can be put off for seconds, long enough for a phone to refuse the share sheet.
  const raw = atob(c.toDataURL('image/png').split(',')[1]), blob = Uint8Array.from(raw, x => x.charCodeAt(0)); if (await sendFile(blob, `ledger-${w.date}.png`, 'image/png')) toast('Workout image ready');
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
