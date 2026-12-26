// Draws a movement: the athlete, the kit around them, lights and a camera you can turn.
import { T, V, RAD, loadData, Body, clamp } from './athlete.js';
const UP = V(0, 1), mix = (a, b, t) => typeof a === 'number' ? a + ((b ?? a) - a) * t : Array.isArray(a) ? a.map((v, i) => mix(v, b?.[i], t)) : t < .5 ? a : b ?? a;
const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const mixN = (a, b, c, d, t) => typeof b === 'number' ? cat(a, b, c, d, t) : Array.isArray(b) ? b.map((v, i) => mixN(a[i], v, c[i], d[i], t)) : b;
const smooth = t => t * t * t * (t * (6 * t - 15) + 10);

/** The pose at a moment, in seconds. */
export function poseAt(mv, sec) {
  if (mv.loop) { const n = mv.loop.length, u = (sec / (mv.secs || 2) % 1) * n, i = Math.floor(u), F = k => mv.loop[(i + k + n) % n], o = {}; for (const k in mv.loop[0]) o[k] = mixN(F(-1)[k], F(0)[k], F(1)[k], F(2)[k], u - i); return o; }
  const [down, hold, up, rest] = mv.tempo || [1.5, .25, 1.05, .45], T_ = down + hold + up + rest; let s = sec % T_, k;
  if (s < down) k = smooth(s / down); else if ((s -= down) < hold) k = 1; else if ((s -= hold) < up) k = 1 - smooth(s / up); else k = 0;
  const o = {}, A = mv.a, B = mv.b; for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) { const d = Array.isArray(A[key] ?? B[key]) ? (key === 'body' ? [0, 0, 0] : A[key] ?? B[key]) : key === 'fist' ? 1 : A[key] === undefined && key.startsWith('out') ? B[key] : 0; o[key] = mix(A[key] ?? d, B[key] ?? d, k); } return o;
}

import { lookOf } from '../lib/looks.js';
const LOOK = { kit: '#1B2723', shoe: '#24312C' };
/** A soft studio for the metal to reflect: a dark room with three light panels. */
const room = r => { const sc = new T.Scene(), box = (w, h, d, x, y, z, c, k, side) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side })); m.position.set(x, y, z); sc.add(m); return m; }; box(10, 8, 10, 0, 2, 0, '#22332C', .55, T.BackSide); box(3, .1, 3, 0, 5.6, 1, '#FFF4DF', 9); box(.1, 3.4, 1.6, 4.6, 2.2, 1.6, '#FFF7EA', 6); box(.1, 3.6, 1, -4.6, 2, -1.6, '#CDEBDD', 7); box(2.4, .1, .5, 0, .8, -4.7, '#CDEBDD', 3); const g = new T.PMREMGenerator(r), t = g.fromScene(sc, .035); g.dispose(); sc.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t; };
export class Stage {
  static async create(canvas, opts) { const D = await loadData(); return new Stage(canvas, D, opts); }
  constructor(canvas, D, { sex = 'male', accent = '#F2C230', still = false, look } = {}) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: still, powerPreference: 'low-power' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.r.setClearColor(0, 0);
    this.sc = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, .1, 20); this.look = { ...LOOK, ...lookOf(look), accent }; this.still = still; const deep = new T.Color(accent), q = {}; deep.getHSL(q); deep.setHSL(q.h, Math.min(1, q.s * 1.15), q.l * .8);
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.0; this.env = room(this.r); this.sc.environment = this.env.texture; this.sc.environmentIntensity = .62;
    this.sc.add(new T.HemisphereLight('#E9F2EC', '#16231E', .75));
    const key = new T.DirectionalLight('#FFF3DE', 2.9); key.position.set(1.3, 2.6, 1.7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = c.bottom = -1.1; c.right = c.top = 1.1; c.near = .5; c.far = 6; key.shadow.bias = -.0012; key.shadow.normalBias = .014; key.shadow.radius = 5;
    const rim = new T.DirectionalLight('#BFE3D2', 2.6); rim.position.set(-1.6, 1.5, -2); this.key = key; this.sc.add(key, rim);
    const flat = (g, m, y) => { const o = new T.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.y = y; this.sc.add(o); return o; }; flat(new T.CircleGeometry(1.6, 64), new T.ShadowMaterial({ opacity: .5 }), 0).receiveShadow = true;
    this.floor = still ? [] : [[.62, .003, .34], [.86, .002, .2], [1.1, .0015, .1]].map(([r, w, o]) => flat(new T.RingGeometry(r - w, r + w, 96), new T.MeshBasicMaterial({ color: '#A3B5AD', transparent: true, opacity: o, depthWrite: false }), .001));
    const M = (color, roughness, metalness) => new T.MeshStandardMaterial({ color, roughness, metalness });
    this.mat = { steel: M('#D5DBD8', .2, .95), dark: M('#3F4E48', .42, .6), pad: M('#1E2A26', .62, .04), rub: M('#1D2523', .7, .05), plate: M(deep, .46, .03), wire: M('#AAB8B1', .35, .7), wood: M('#5D7067', .8, 0), rope: M('#B8A888', .9, 0) }; this.pathM = new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: .5, depthWrite: false });
    this.body = new Body(D, sex, this.look); this.sc.add(this.body.root); this.kit = new T.Group(); this.sc.add(this.kit); this.trail = new T.Group(); this.sc.add(this.trail); if (sex === 'female') this.bun(); this.az = .6; this.el = .16; this.dyn = [];
  }
  /** Hair tied back, fixed to the head. */
  bun() { this.mat.hair = new T.MeshStandardMaterial({ color: this.look.hair, roughness: .7 }); const g = new T.Group(), add = (r, x, y, z, sx = 1, sy = 1, sz = 1, m = 'hair') => { const o = this.mesh(new T.SphereGeometry(r, 24, 18), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); }; add(.0215, 0, .986, .012, 1, .95, 1); const t = this.mesh(new T.TorusGeometry(.0125, .0035, 10, 24), 'plate'); t.position.set(0, .976, .024); t.rotation.x = -.7; g.add(t); this.bunG = g; this.sc.add(g); }
  size(w, h, dpr = 2) { this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit(); }
  /** Resolve a reference to a point: a place in the room, a hand (L, R, M), or a spot on the body. */
  pt(p) { const h = this.body.hands; return Array.isArray(p) ? V(...p) : p === 'M' ? h.L.clone().add(h.R).multiplyScalar(.5) : p === 'L' || p === 'R' ? h[p].clone() : p.h ? this.pt(p.h).add(V(...p.o)) : this.body.at(p.on, p.p); }
  mesh(g, m) { const o = new T.Mesh(g, this.mat[m]); o.castShadow = o.receiveShadow = true; return o; }
  tube(r, m) { const o = this.mesh(new T.CylinderGeometry(r, r, 1, 14), m); o.span = (a, b) => { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, .5); o.scale.y = Math.max(d.length(), 1e-4); o.quaternion.setFromUnitVectors(UP, d.normalize()); }; return o; }
  /** A padded block with softened edges. */
  block(w, h, d, m) { const r = Math.min(Math.min(w, h, d) * .32, .016), g = new T.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, v = V(), q = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r)); v.sub(q).normalize().multiplyScalar(r).add(q); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return this.mesh(g, m); }
  disc(r, w, m) { const h = w / 2, half = r > .06 ? [[.012, h * .95], [r * .24, h * .95], [r * .28, h * .45], [r * .74, h * .4], [r * .8, h], [r * .95, h], [r, h * .7]] : [[.012, h], [r * .93, h], [r, h * .6]], o = this.mesh(new T.LatheGeometry([...half.map(([a, b]) => [a, -b]), ...half.toReversed()].map(p => new T.Vector2(...p)), 48), m); return o; }
  barbell({ len = 1.24, plate = .128, small, ez }) { const g = new T.Group(), rot = (o, x) => { o.rotation.z = Math.PI / 2; o.position.x = x; g.add(o); }; const b = this.tube(.0085, 'steel'); b.scale.y = len; rot(b, 0); if (plate) for (const s of [-1, 1]) { const e = len / 2 - (ez ? .09 : .2); rot(this.disc(plate, .026, 'plate'), s * (e + .013)); if (small !== 0) rot(this.disc(plate * .72, .02, 'dark'), s * (e + .038)); const c = this.tube(.014, 'steel'); c.scale.y = .012; rot(c, s * (e - .006)); } return g; }
  dumbbell(k = 1) { const g = new T.Group(), h = this.tube(.0085, 'steel'); h.scale.y = .09; h.rotation.z = Math.PI / 2; g.add(h); for (const s of [-1, 1]) { const d = this.disc(.042 * k, .036 * k, 'rub'); d.rotation.z = Math.PI / 2; d.position.x = s * (.044 + .018 * k); const e = this.disc(.03 * k, .004, 'plate'); e.rotation.z = Math.PI / 2; e.position.x = s * (.046 + .036 * k); g.add(d, e); } return g; }
  bell() { const g = new T.Group(), b = this.mesh(new T.SphereGeometry(.055, 24, 18), 'rub'), h = this.mesh(new T.TorusGeometry(.033, .0085, 10, 24), 'steel'); b.position.y = -.075; h.position.y = -.012; g.add(b, h); return g; }
  set(mv) {
    this.kit.clear(); this.dyn = []; this.mv = mv; this.pose(0); const add = (o, f) => { this.kit.add(o); if (f) { f(); this.dyn.push(f); } return o; }, X = V(1);
    const hold = (o, f) => add(o, f), axis = (o, a, b, fallback) => { const d = b.clone().sub(a); o.quaternion.setFromUnitVectors(X, d.lengthSq() < 1e-5 ? fallback : d.normalize()); };
    for (const k of mv.kit || []) switch (k.t) {
      case 'bar': { const o = this.barbell(k); hold(o, () => { if (k.at) { o.position.copy(this.pt(k.at)); o.quaternion.identity(); } else { o.position.copy(this.pt('M')); axis(o, this.pt('R'), this.pt('L'), X); } }); break; }
      case 'db': for (const S of k.h || 'LR') { const o = this.dumbbell(k.k); hold(o, () => { o.position.copy(this.pt(S)); const i = this.body.i['hand' + (S === 'M' ? 'L' : S)], K = this.body.K, a = S === 'R' ? K[2].clone().sub(K[3]) : K[0].clone().sub(K[1]); if (k.v) o.quaternion.setFromUnitVectors(X, k.v === 1 ? UP : V(...k.v).normalize()); else o.quaternion.setFromUnitVectors(X, a.normalize().applyQuaternion(this.body.q[i])); if (k.o) o.position.add(V(...k.o)); }); } break;
      case 'kb': for (const S of k.h || 'M') { const o = this.bell(); hold(o, () => { o.position.copy(this.pt(S)); if (k.o) o.position.add(V(...k.o)); if (k.swing) { const d = this.pt(S).sub(this.pt({ on: 'chest', p: [0, .8, .05] })).negate().normalize(); o.quaternion.setFromUnitVectors(UP, d); } }); } break;
      case 'plate': { const o = this.disc(k.r || .1, .026, 'plate'); hold(o, () => { o.position.copy(this.pt(k.at || 'M')); o.rotation.set(k.flat ? 0 : Math.PI / 2, 0, 0); }); break; }
      case 'pad': { const o = this.block(...k.s, k.m || 'pad'), f = () => { const p = k.p; o.position.copy(this.pt(p)); o.quaternion.setFromEuler(new T.Euler(...(k.r || [0, 0, 0]).map(a => a * RAD))); if (p.on && !k.level) o.quaternion.premultiply(this.body.q[this.body.i[p.on]]); }; if (k.go) add(o, f); else { f(); add(o); } if (k.leg) { const l = this.tube(.014, 'dark'), b = V(0, 0, 0).copy(o.position), dz = k.leg === 1 ? 0 : k.leg; l.span(V(b.x, 0, b.z + dz), V(b.x, b.y, b.z + dz)); add(l); const ft = this.block(.26, .018, .04, 'dark'); ft.position.set(b.x, .009, b.z + dz); add(ft); } break; }
      case 'roll': { const o = this.tube(k.r || .03, 'pad'), f = () => { const c = this.pt(k.p); o.span(c.clone().add(V(-(k.w || .3) / 2)), c.clone().add(V((k.w || .3) / 2))); }; if (k.fix) { f(); add(o); } else add(o, f); break; }
      case 'tube': { const o = this.tube(k.r || .012, k.m || 'dark'), f = () => o.span(this.pt(k.a), this.pt(k.b)); if (k.fix) { f(); add(o); } else add(o, f); break; }
      case 'grip': { const o = this.tube(.011, 'rub'), f = () => { const a = this.pt('L'), b = this.pt('R'); if (k.each) return; const d = a.clone().sub(b).normalize().multiplyScalar(k.over ?? .06); o.span(b.sub(d), a.add(d)); }; add(o, f); break; }
      case 'hold': for (const S of k.h || 'LR') { const o = this.tube(.01, 'rub'); hold(o, () => { const K = this.body.K, a = (S === 'R' ? K[2].clone().sub(K[3]) : K[0].clone().sub(K[1])).normalize().applyQuaternion(this.body.q[this.body.i['hand' + S]]).multiplyScalar(k.w || .05), c = this.pt(S); o.span(c.clone().sub(a), c.add(a)); }); } break;
      case 'cable': { const a = V(...k.a), pul = this.disc(.03, .018, 'dark'); pul.rotation.z = Math.PI / 2; pul.position.copy(a); add(pul); for (const S of k.to || ['M']) { const w = this.tube(.0032, 'wire'); hold(w, () => w.span(a, this.pt(S))); } if (k.rope) for (const S of 'LR') { const w = this.tube(.008, 'rub'); hold(w, () => { const m = this.pt('M'), d = a.clone().sub(m).normalize(); w.span(this.pt(S).addScaledVector(d, -.02), m.addScaledVector(d, .07)); }); } if (k.post !== 0) { const d = k.post || [0, -.07], p = this.block(.05, 1.28, .05, 'dark'); p.position.set(a.x + d[0], .64, a.z + d[1]); add(p); const ft = this.block(.3, .025, .2, 'dark'); ft.position.set(a.x + d[0], .0125, a.z + d[1]); add(ft); } break; }
      case 'ball': { const o = this.mesh(new T.SphereGeometry(k.r || .07, 28, 20), 'rub'); hold(o, () => o.position.copy(this.pt(this.now?.ball || k.at || 'M'))); break; }
      case 'ropes': { const a = V(...k.a), w = [this.tube(.0075, 'rope'), this.tube(.0075, 'rope'), this.tube(.0075, 'rope')]; hold(w[0], () => { const [f, b] = ['L', 'R'].map(S => this.body.p[this.body.i['fingA' + S]].clone()).sort((x, y) => y.z - x.z); w[0].span(a, f); w[1].span(f, b); w[2].span(b, b.clone().add(V(.02, -b.y + .02, -.16))); }); add(w[1]); add(w[2]); break; }
      case 'wheel': { const o = this.disc(.05, .03, 'plate'); o.rotation.z = Math.PI / 2; hold(o, () => o.position.copy(this.pt('M'))); break; }
      case 'fly': { const o = this.disc(k.r || .16, .03, 'dark'); o.rotation.z = Math.PI / 2; o.position.set(...k.p); add(o); break; }
    }
    this.az = (mv.cam?.[0] ?? 40) * RAD; this.el = (mv.cam?.[1] ?? 9) * RAD; this.fit(); this.trace(); this.frame(0);
  }
  paint(levels) { this.body.paint(levels, this.look); }
  /** Draws which part is skin (red), hair (green) and accent (blue), for recolouring the pictures afterwards. */
  mask(on) { this.body.u.uMask.value = on ? 1 : 0; this.flat ||= Object.fromEntries([['k', 0], ['h', '#00FF00'], ['a', '#0000FF']].map(([k, c]) => [k, new T.MeshBasicMaterial({ color: c, toneMapped: false })])); this.sc.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; if (o.material.isShadowMaterial) { o.visible = !on; return; } if (on) { o.was = o.material; o.material = o.was === this.mat.plate ? this.flat.a : o.was === this.mat.hair ? this.flat.h : this.flat.k; } else if (o.was) { o.material = o.was; delete o.was; } }); }
  /** Seconds one full rep, or one round of a repeating movement, takes. */
  get secs() { const m = this.mv; return m.loop ? m.secs || 2 : (m.tempo || [1.5, .25, 1.05, .45]).reduce((a, b) => a + b, 0); }
  /** Frame everything the movement passes through, whatever the canvas shape. */
  fit() {
    if (!this.mv) return; const P = [], n = this.mv.loop ? 6 : 2, [d, h] = this.mv.tempo || [1.5, .25], put = p => P.push(p.clone());
    for (let k = 0; k < n; k++) { this.pose(this.mv.loop ? k / n * this.secs : k * (d + h / 2)); this.body.p.forEach(put); put(this.body.at('head', [0, 1.01, .06])); for (const S of 'LR') put(this.body.hands[S]); for (const b of this.mv.kit || []) if (b.t === 'bar') { const c = this.pt(b.at || 'M'), w = (b.len ?? 1.24) / 2, r = b.plate ?? .1; for (const x of [-w, w]) for (const y of [-r, r]) P.push(V(c.x + x, c.y + y, c.z)); } else if (b.t === 'cable' && Math.abs(b.a[0]) < .3 && Math.abs(b.a[2]) < .5) P.push(V(b.a[0], b.a[1] - .05, b.a[2])); else if (b.see) P.push(V(...b.see)); }
    P.push(V(0, 0, 0)); this.pts = P; this.zoom = this.mv.zoom || 1;
  }
  /** Fits what is seen from this angle, so turning the athlete keeps them large and centred. */
  camera() {
    const d = V(Math.sin(this.az) * Math.cos(this.el), Math.sin(this.el), Math.cos(this.az) * Math.cos(this.el)), side = V(Math.cos(this.az), 0, -Math.sin(this.az)), up = d.clone().cross(side), r = [9, -9, 9, -9, 9, -9]; for (const p of this.pts) [side, up, d].forEach((v, i) => { const q = p.dot(v); r[i * 2] = Math.min(r[i * 2], q); r[i * 2 + 1] = Math.max(r[i * 2 + 1], q); });
    const mid = i => (r[i] + r[i + 1]) / 2, w = (r[1] - r[0]) / 2, h = (r[3] - r[2]) / 2, foot = this.still ? 0 : .055, c = side.multiplyScalar(mid(0)).addScaledVector(up, mid(2) - foot * h).addScaledVector(d, mid(4)), tan = Math.tan(this.cam.fov / 2 * RAD), dist = Math.max((h * (1 + foot) + .06) / tan, (w + .09) / tan / this.cam.aspect) + (r[5] - r[4]) * .32; this.cam.position.copy(c).addScaledVector(d, dist / this.zoom); this.cam.lookAt(c);
  }
  /** Draws the line the weight, or each hand, follows. */
  trace() {
    for (const o of this.trail.children) o.geometry.dispose(); this.trail.clear(); const m = this.mv; if (m.loop || this.still || m.path === 0) return; const [d] = m.tempo || [1.5], one = (m.kit || []).some(k => k.t === 'bar' || k.t === 'cable' && (k.to || ['M'])[0] === 'M'), who = one ? ['bar'] : ['L', 'R'], P = Object.fromEntries(who.map(k => [k, []]));
    for (let i = 0; i <= 16; i++) { this.pose(d * i / 16); for (const k of who) { const b = (m.kit || []).find(q => q.t === 'bar'), p = k === 'bar' ? this.pt(b?.at || 'M') : this.pt(k); if (k === 'bar' && b) p.x += ((b.len ?? 1.24) / 2) * .985; P[k].push(p); } }
    for (const k of who) { let len = 0; const q = P[k].filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > .002); q.forEach((p, i) => { if (i) len += p.distanceTo(q[i - 1]); }); if (len < .09 || q.length < 3) continue; this.trail.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q), 40, .0034, 8), this.pathM)); for (const e of [q[0], q.at(-1)]) { const s = new T.Mesh(new T.SphereGeometry(.0095, 14, 10), this.pathM); s.position.copy(e); this.trail.add(s); } }
  }
  pose(sec) { this.now = poseAt(this.mv, sec); return this.body.solve(this.now); }
  frame(sec) {
    this.pose(sec); this.body.apply(); if (this.bunG) { const b = this.body, i = b.i.head; this.bunG.quaternion.copy(b.q[i]); this.bunG.position.copy(b.J[i]).negate().applyQuaternion(b.q[i]).add(b.p[i]); } for (const f of this.dyn) f();
    // Muscles light up as the effort builds.
    const m = this.mv, k = m.loop ? .5 - .5 * Math.cos(sec / this.secs * Math.PI * 4) : (() => { const [d, h, u] = m.tempo || [1.5, .25, 1.05], t = sec % this.secs; return t < d ? .25 + .6 * t / d : t < d + h ? .85 : t < d + h + u ? 1 - .35 * ((t - d - h) / u) ** 2 : .65 - .4 * Math.min(1, (t - d - h - u) / .45); })(); this.body.u.uEffort.value = this.still ? .8 : k;
    if (!this.pts) this.fit(); this.camera(); this.r.render(this.sc, this.cam);
  }
  dispose() { this.sc.traverse(o => { o.geometry?.dispose(); }); this.floor.forEach(o => o.material.dispose()); this.pathM.dispose(); Object.values(this.mat).forEach(m => m.dispose()); this.env.dispose(); this.body.mesh.material.dispose(); this.body.shoeM.dispose(); this.body.mesh.skeleton.dispose(); this.r.dispose(); this.r.forceContextLoss?.(); }
}
