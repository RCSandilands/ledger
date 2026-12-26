// The 3D athlete: a skinned body, a small pose solver and gym equipment. Loaded only when a demo is shown.
import * as T from '../vendor/three.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), RAD = Math.PI / 180, X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), arr = a => V(a[0], a[1], a[2]);
const HS = {}; let cache;
const loadData = () => cache ||= (async () => {
  const base = new URL('../../data/', import.meta.url), [meta, buf] = await Promise.all([fetch(new URL('athlete.json', base)).then(r => r.json()), fetch(new URL('athlete.bin', base)).then(r => r.arrayBuffer())]);
  const [n, nt] = new Uint32Array(buf, 0, 2); let o = 8; const take = (C, k) => { const a = new C(buf.slice(o, o + k * C.BYTES_PER_ELEMENT)); o += k * C.BYTES_PER_ELEMENT; return a; };
  const f = a => Float32Array.from(a, v => v / 30000);
  return { meta, n, male: f(take(Int16Array, n * 3)), female: f(take(Int16Array, n * 3)), index: take(Uint16Array, nt * 3), skin: take(Uint8Array, n * 4), weight: take(Uint8Array, n * 4), region: take(Uint8Array, n), kit: take(Uint8Array, n), eye: take(Uint8Array, n) };
})().catch(e => { cache = null; throw e; });

/** Rotation taking one (direction, hinge) frame onto another. */
const frameQ = (d, h) => { const a = d.clone().normalize(), b = h.clone().addScaledVector(a, -h.dot(a)).normalize(); if (b.lengthSq() < .5) b.copy(Math.abs(a.x) < .9 ? X : Y).addScaledVector(a, -a.dot(Math.abs(a.x) < .9 ? X : Y)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a, b, a.clone().cross(b))); };
const between = (d0, h0, d1, h1) => frameQ(d1, h1).multiply(frameQ(d0, h0).invert());

/* Colours are worked out for every pixel from the resting body, so hair, kit and muscles keep clean edges however far you zoom. */
const HAIR = 'float hairAt(vec3 p){float back=mix(.905,.888,uSex);float l=mix(back,.969-.02*smoothstep(.0,.04,abs(p.x))*smoothstep(.02,.045,abs(p.x)),smoothstep(.058,.098,p.z));float ear=smoothstep(.0425,.0445,abs(p.x))*(1.-smoothstep(.936,.942,p.y))*smoothstep(.046,.052,p.z);return smoothstep(l-.0025,l+.0025,p.y)*step(.87,p.y)*(1.-ear);}';
function skinMaterial(u) {
  const m = new T.MeshStandardMaterial({ roughness: .55, metalness: .02 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aLv; attribute vec2 aDress; attribute float aEye; varying float vLv; varying vec2 vDress; varying float vEye; varying vec3 vRest; uniform float uSex; uniform float uEffort; ${HAIR}`).replace('#include <begin_vertex>', `vec3 transformed = vec3(position); vRest = position; vLv = aLv; vDress = aDress; vEye = aEye;
      transformed += objectNormal * (hairAt(position) * mix(.0035, .006, uSex) + smoothstep(.35, .75, aDress.x) * .0022 + (1. - smoothstep(.040, .047, position.y)) * .0045 + aLv * uEffort * .0022 * (1. - smoothstep(.3, .7, aDress.x)));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vLv; varying vec2 vDress; varying float vEye; varying vec3 vRest; uniform vec3 uSkin, uKit, uShoe, uAc, uHair; uniform float uEffort, uSex; ${HAIR} float gHair, gKit, gShoe, gLv;`)
      .replace('#include <color_fragment>', `
      gHair = hairAt(vRest); float strap = uSex * (1. - smoothstep(.0065, .008, abs(abs(vRest.x) - .046 + (vRest.y - .8) * .1))) * smoothstep(.75, .76, vRest.y) * (1. - smoothstep(.86, .87, vRest.y)); gKit = max(smoothstep(.42, .58, vDress.x), strap); gShoe = 1. - smoothstep(.0455, .047, vRest.y - (vRest.z - .05) * .06); gLv = smoothstep(.04, .5, vLv) * mix(.45, 1., smoothstep(.3, .75, vLv));
      vec3 body = uSkin; float side = abs(vRest.x) - .0175;
      float brow = (1. - smoothstep(.0085, .012, abs(side))) * (1. - smoothstep(.0012, .0026, abs(vRest.y - .9515 + side * side * 26.))) * step(.095, vRest.z);
      float lips = (1. - smoothstep(.009, .0125, abs(vRest.x))) * (1. - smoothstep(.003, .0055, abs(vRest.y - .8985))) * step(.11, vRest.z);
      body = mix(body, body * vec3(.80, .66, .62), lips * .55); body = mix(body, uHair, brow * .8);
      vec3 hot = mix(uAc * .9, uAc, uEffort); body = mix(body, hot, gLv * mix(.78, .96, uEffort)); body = mix(body, uHair, gHair);
      vec3 cloth = mix(uKit, hot, gLv * .55); float band = smoothstep(.42, .5, vDress.x) * (1. - smoothstep(.62, .7, vDress.x)); cloth = mix(cloth, uAc, band * .55 * (1. - gLv)); body = mix(body, cloth, gKit);
      vec3 shoe = mix(uShoe, vec3(.80, .83, .80), 1. - smoothstep(.007, .0095, vRest.y)); shoe = mix(shoe, uAc, (1. - smoothstep(.0035, .005, abs(vRest.y - .0335 + (vRest.z - .06) * .12))) * step(vRest.z, .1) * .8); body = mix(body, shoe, gShoe);
      body = mix(body, vec3(.16, .19, .18), vEye); diffuseColor.rgb = body;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .8, max(gKit, gHair * .5)); roughnessFactor = mix(roughnessFactor, .42, gLv * (1. - gKit)); roughnessFactor = mix(roughnessFactor, .2, vEye);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimF = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.); totalEmissiveRadiance += uAc * gLv * (.05 + .17 * uEffort) * (1. - .6 * gKit) + mix(vec3(.55, .75, .66), uAc, gLv) * rimF * (.16 + gLv * .25 * uEffort) * (1. - gShoe * .5);`);
  };
  return m;
}

class Body {
  constructor(D, sex, look) {
    const { meta } = D, J = meta.joints[sex].map(arr); this.names = meta.bones; this.i = Object.fromEntries(meta.bones.map((b, i) => [b, i])); this.J = J; this.K = meta.knuckles[sex].map(arr); this.D = D;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(D[sex].slice(), 3)); g.setIndex(new T.BufferAttribute(D.index, 1)); g.computeVertexNormals();
    g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(D.skin), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(Float32Array.from(D.weight, v => v / 255), 4));
    this.lv = new Float32Array(D.n); this.dr = new Float32Array(D.n * 2); g.setAttribute('aLv', new T.BufferAttribute(this.lv, 1)); g.setAttribute('aDress', new T.BufferAttribute(this.dr, 2)); g.setAttribute('aEye', new T.BufferAttribute(Float32Array.from(D.eye), 1));
    this.bones = meta.bones.map(() => new T.Bone()); this.root = new T.Group(); this.bones.forEach((b, i) => { b.matrixAutoUpdate = true; b.position.copy(J[i]); this.root.add(b); });
    this.u = { uSkin: { value: new T.Color() }, uKit: { value: new T.Color() }, uShoe: { value: new T.Color() }, uAc: { value: new T.Color() }, uHair: { value: new T.Color() }, uEffort: { value: .5 }, uSex: { value: sex === 'female' ? 1 : 0 } };
    this.mesh = new T.SkinnedMesh(g, skinMaterial(this.u)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.root.add(this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(this.bones), new T.Matrix4());
    this.sex = sex; this.paint({}, look); this.rest();
  }
  paint(levels, look) {
    const m = this.D.meta.muscles, u = this.u; for (const [k, v] of [['uSkin', look.skin], ['uKit', look.kit], ['uShoe', look.shoe], ['uAc', look.accent], ['uHair', look.hair]]) u[k].value.set(v); u.uAc.value.getHSL(HS); u.uAc.value.setHSL(HS.h, Math.min(1, HS.s * 1.15), HS.l * .86);
    // Soften the edges a little so worked muscles glow rather than look cut out.
    let lv = Float32Array.from(this.D.region, r => levels[m[r]] || 0); const E = this.D.edges ||= (() => { const s = new Set(), I = this.D.index, n = this.D.n; for (let k = 0; k < I.length; k += 3) for (const [a, b] of [[I[k], I[k + 1]], [I[k + 1], I[k + 2]], [I[k + 2], I[k]]]) s.add(Math.min(a, b) * n + Math.max(a, b)); const o = new Uint32Array(s.size * 2); let j = 0; for (const v of s) { o[j++] = Math.floor(v / n); o[j++] = v % n; } return o; })();
    const blur = lv => { const sum = lv.slice(), cnt = new Float32Array(lv.length).fill(1); for (let k = 0; k < E.length; k += 2) { const a = E[k], b = E[k + 1]; sum[a] += lv[b]; sum[b] += lv[a]; cnt[a]++; cnt[b]++; } return sum.map((v, i) => v / cnt[i]); };
    for (let pass = 0; pass < 4; pass++) lv = blur(lv); this.lv.set(lv); this.mesh.geometry.attributes.aLv.needsUpdate = true;
    if (!this.dressed) { this.dressed = 1; const worn = f => blur(blur(Float32Array.from(this.D.kit, k => f(k) ? 1 : 0))), top = worn(k => k === 1 || (k === 3 && this.sex === 'female')), shoe = worn(k => k === 2); for (let i = 0; i < this.D.n; i++) { this.dr[i * 2] = top[i]; this.dr[i * 2 + 1] = shoe[i]; } }
  }
  j(n) { return this.J[this.i[n]]; }
  rest() { this.p = this.J.map(v => v.clone()); this.q = this.J.map(() => new T.Quaternion()); }
  /** Place a bone from its parent, then turn it. */
  hang(n, par, q) { const i = this.i[n], k = this.i[par]; this.p[i].copy(this.J[i]).sub(this.J[k]).applyQuaternion(this.q[k]).add(this.p[k]); this.q[i].copy(q); }
  solve(P) {
    this.rest(); const { i } = this, set = (n, p, q) => { this.p[i[n]].copy(p); this.q[i[n]].copy(q); }, E = (x, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x * RAD, y * RAD, z * RAD, 'YXZ'));
    const [hy, hz, hx = 0] = P.hip, lean = P.lean || 0, flex = P.flex || 0, tw = P.twist || 0, sd = P.side || 0, base = P.body ? E(...P.body) : new T.Quaternion();
    const qh = base.clone().multiply(E(lean, P.turn || 0, P.roll || 0)); set('hips', V(hx, hy, hz), qh);
    const qs = qh.clone().multiply(E(flex * .5, tw * .45, sd * .5)), qc = qs.clone().multiply(E(flex * .5, tw * .55, sd * .5)); this.hang('spine', 'hips', qs); this.hang('chest', 'spine', qc);
    const nk = P.neck || 0, qn = qc.clone().multiply(E(nk * .5, (P.look || 0) * .5)), qe = qn.clone().multiply(E(nk * .5, (P.look || 0) * .5)); this.hang('neck', 'chest', qn); this.hang('head', 'neck', qe);
    for (const S of 'LR') { this.arm(S, P, qc); this.leg(S, P, qh); }
    return this;
  }
  /** Mirror a left-hand value for the right side unless the pose gives its own. */
  pick(P, k, S) { if (S === 'R') { const r = P[k + 'R']; if (r !== undefined) return r; const l = P[k]; return Array.isArray(l) ? [-l[0], ...l.slice(1)] : l; } return P[k]; }
  /** Vectors marked local follow the chest or hips instead of the room. */
  space(v, sp, q, bone) { const a = arr(v); if (!sp) return a; return bone ? a.applyQuaternion(q).add(this.p[this.i[bone]]) : a.applyQuaternion(q); }
  arm(S, P, qc) {
    const s = S === 'L' ? 1 : -1, n = x => x + S, A = this.j(n('uarm')), Bj = this.j(n('farm')), C = this.j(n('hand')), up0 = Bj.clone().sub(A), lo0 = C.clone().sub(Bj), h0 = up0.clone().cross(lo0).normalize(), l1 = up0.length(), l2 = lo0.length(), sp = P.armLocal;
    const fk = this.pick(P, 'arm', S), hand = this.pick(P, 'hand', S), grip = this.space(this.pick(P, 'grip', S) || [-s, 0, 0], sp, qc), pole = this.space(this.pick(P, 'elbow', S) || [s * .5, -.3, -.8], sp, qc).normalize();
    let shrug = (this.pick(P, 'shrug', S) || 0), up, lo, hinge, qf, qhd, dir;
    const palm0 = this.K[S === 'L' ? 0 : 2].clone().add(this.K[S === 'L' ? 1 : 3]).multiplyScalar(.5), f0 = palm0.clone().sub(C).normalize(), g0 = this.K[S === 'L' ? 0 : 2].clone().sub(this.K[S === 'L' ? 1 : 3]).normalize();
    const palmN = f0.clone().cross(g0).multiplyScalar(s).normalize(), off0 = palm0.clone().sub(C).multiplyScalar(.86).addScaledVector(palmN, -.016);
    for (let pass = 0; pass < 2; pass++) {
      const qcl = qc.clone().multiply(new T.Quaternion().setFromAxisAngle(Z, s * shrug * RAD)); this.hang(n('clav'), 'chest', qcl); this.hang(n('uarm'), n('clav'), qcl); const sh = this.p[this.i[n('uarm')]];
      if (fk) { dir = this.space(fk, sp, qc).normalize(); hinge = pole.clone().cross(dir).normalize(); up = dir.clone(); lo = up.clone().applyAxisAngle(hinge, (this.pick(P, 'bend', S) || 0) * RAD); qf = between(up0, h0, up, hinge);
        const wrist = sh.clone().addScaledVector(up, l1).addScaledVector(lo, l2); qhd = this.handQ(f0, g0, lo, grip, -s * (this.pick(P, 'wrist', S) || 0)); this.grab(S, wrist.clone().add(off0.clone().applyQuaternion(qhd))); }
      else {
        const target = hand ? this.space(hand, sp, qc, sp && 'chest') : sh.clone().add(V(s * .03, -(l1 + l2) * .98, .01)); this.grab(S, target.clone()); let w = target.clone(); lo = target.clone().sub(sh).normalize();
        for (let k = 0; k < 5; k++) { qhd = this.handQ(f0, g0, lo, grip, -s * (this.pick(P, 'wrist', S) || 0)); w = target.clone().sub(off0.clone().applyQuaternion(qhd)); const d = w.clone().sub(sh), L = clamp(d.length(), .04, (l1 + l2) * .999), dn = d.normalize(), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), hgt = Math.sqrt(Math.max(0, l1 * l1 - a * a)), pv = pole.clone().addScaledVector(dn, -pole.dot(dn)).normalize(), el = sh.clone().addScaledVector(dn, a).addScaledVector(pv, hgt), ww = sh.clone().addScaledVector(dn, L); up = el.clone().sub(sh).normalize(); lo = ww.clone().sub(el).normalize(); hinge = pv.clone().cross(dn).normalize(); }
      }
      // Shoulder blades rise as the arm goes overhead.
      const rise = clamp((up.clone().applyQuaternion(qc.clone().invert()).y + .15) / 1.1, 0, 1) * 24; if (pass === 0) shrug += rise;
    }
    const qu = between(up0, h0, up, hinge), ql = between(lo0, h0, lo, hinge); this.q[this.i[n('uarm')]].copy(qu); this.hang(n('farm'), n('uarm'), ql);
    const rel = ql.clone().invert().multiply(qhd), ax = lo0.clone().normalize(), pr = V(rel.x, rel.y, rel.z).dot(ax), tq = new T.Quaternion(ax.x * pr, ax.y * pr, ax.z * pr, rel.w).normalize(), half = new T.Quaternion().slerp(tq.w < 0 ? new T.Quaternion(-tq.x, -tq.y, -tq.z, -tq.w) : tq, .6);
    this.hang(n('ftw'), n('farm'), ql.clone().multiply(half)); this.hang(n('hand'), n('ftw'), qhd);
    const curl = this.pick(P, 'fist', S) ?? 1, qa = qhd.clone().multiply(new T.Quaternion().setFromAxisAngle(g0, -s * 62 * curl * RAD)), qb = qa.clone().multiply(new T.Quaternion().setFromAxisAngle(g0, -s * 88 * curl * RAD)); this.hang(n('fingA'), n('hand'), qa); this.hang(n('fingB'), n('fingA'), qb);
    this.hang(n('thumb'), n('hand'), qhd.clone().multiply(new T.Quaternion().setFromAxisAngle(f0, s * 38 * curl * RAD)));
  }
  handQ(f0, g0, lo, grip, wrist = 0) { let f = lo.clone(); const g = grip.clone().addScaledVector(f, -grip.dot(f)); if (g.lengthSq() < .02) g.copy(Y).cross(f); g.normalize(); if (wrist) f.applyAxisAngle(g, wrist * RAD); return between(f0, g0, f, g); }
  grab(S, p) { (this.hands ||= {})[S] = p; }
  leg(S, P, qh) {
    const s = S === 'L' ? 1 : -1, n = x => x + S, A = this.j(n('uleg')), Bj = this.j(n('lleg')), C = this.j(n('foot')), up0 = Bj.clone().sub(A), lo0 = C.clone().sub(Bj), l1 = up0.length(), l2 = lo0.length(), h0 = Z.clone().cross(up0).normalize(), sp = P.legLocal;
    this.hang(n('uleg'), 'hips', qh); const hip = this.p[this.i[n('uleg')]], fk = this.pick(P, 'leg', S), out = (this.pick(P, 'out', S) ?? 12 * s) * (P.outR !== undefined && S === 'R' ? 1 : 1), yaw = (S === 'R' && P.outR === undefined && P.out !== undefined ? -P.out : out) * RAD, tilt = this.pick(P, 'heel', S) || 0;
    const foot = this.pick(P, 'foot', S), pole = this.space(this.pick(P, 'knee', S) || [Math.sin(yaw) * 1.1, 0, Math.cos(yaw)], sp, qh).normalize(); let up, lo, hinge;
    if (fk) { up = this.space(fk, sp, qh).normalize(); hinge = pole.clone().cross(up).normalize(); lo = up.clone().applyAxisAngle(hinge, (this.pick(P, 'kbend', S) || 0) * RAD); }
    else { const t = foot ? arr(foot) : V(s * .1, 0, 0), ank = P.soles ? t.clone().add(this.footPos(V(), yaw, tilt).applyAxisAngle(X, P.soles * RAD)) : this.footPos(t, yaw, tilt); const d = ank.clone().sub(hip), L = clamp(d.length(), .05, (l1 + l2) * .9995), dn = d.normalize(), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), hg = Math.sqrt(Math.max(0, l1 * l1 - a * a)), pv = pole.addScaledVector(dn, -pole.dot(dn)).normalize(), k = hip.clone().addScaledVector(dn, a).addScaledVector(pv, hg); up = k.clone().sub(hip).normalize(); lo = hip.clone().addScaledVector(dn, L).sub(k).normalize(); hinge = pv.clone().cross(dn).normalize(); }
    const qu = between(up0, h0, up, hinge), ql = between(lo0, h0, lo, hinge); this.q[this.i[n('uleg')]].copy(qu); this.hang(n('lleg'), n('uleg'), ql);
    const flat = !fk && !P.footFree, qf = flat ? new T.Quaternion().setFromAxisAngle(Y, yaw - s * this.splay()).premultiply(new T.Quaternion()).multiply(new T.Quaternion().setFromAxisAngle(X, tilt * RAD)) : ql.clone().multiply(new T.Quaternion().setFromAxisAngle(X, (this.pick(P, 'point', S) || 0) * RAD));
    if (flat && P.soles) qf.premultiply(new T.Quaternion().setFromEuler(new T.Euler(P.soles * RAD, 0, 0)));
    this.hang(n('foot'), n('lleg'), qf); this.hang(n('toe'), n('foot'), flat && tilt > 0 ? qf.clone().multiply(new T.Quaternion().setFromAxisAngle(X, -Math.min(tilt, 55) * RAD)) : qf);
  }
  splay() { return this._sp ??= Math.atan2(this.j('toeL').x - this.j('footL').x, this.j('toeL').z - this.j('footL').z); }
  /** Ankle position for a foot whose ball rests at t, heel raised by tilt degrees. */
  footPos(t, yaw, tilt) { const y = this.j('footL').y, len = this.j('toeL').z - this.j('footL').z, by = .012, v = V(0, y - by, -len).applyAxisAngle(X, tilt * RAD).applyAxisAngle(Y, yaw); return t.clone().add(V(Math.sin(yaw) * len, by, Math.cos(yaw) * len)).add(v); }
  apply() { this.bones.forEach((b, i) => { b.position.copy(this.p[i]); b.quaternion.copy(this.q[i]); }); }
  /** A point fixed to a bone, given in resting coordinates. */
  at(n, p) { const i = this.i[n]; return arr(p).sub(this.J[i]).applyQuaternion(this.q[i]).add(this.p[i]); }
}
export { T, V, RAD, loadData, Body, clamp };
