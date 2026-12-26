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

/* Colours are worked out for every pixel from the resting body, so hair, clothes and muscles keep clean edges however far you zoom. */
const HAIR = 'float hairAt(vec3 p){float x=abs(p.x);float back=mix(.905,.888,uSex);float side=mix(back,mix(.924,.938,uSex),smoothstep(.040,.054,p.z));float front=.971-.017*smoothstep(.0,.036,x)*(1.-.4*uSex);float l=mix(side,front,smoothstep(.068,.084,p.z))+(ns(p*420.)-.5)*.0045;float ear=smoothstep(.0425,.0445,x)*(1.-smoothstep(.936,.942,p.y))*smoothstep(.046,.052,p.z);return smoothstep(l-.003,l+.003,p.y)*step(.87,p.y)*(1.-ear);}';
const NOISE = 'float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}';
// A fitted vest for the man and wide straps for the woman, cut from the resting body.
const VEST = 'float vestAt(vec3 p){float x=abs(p.x);float neck=mix(.845,.79,smoothstep(.0,.06,p.z));float top=mix(neck+(p.z>.03?9.:3.5)*x*x,.93,smoothstep(.040,.046,x));float in1=smoothstep(.578,.582,p.y)*(1.-smoothstep(top-.0015,top+.0015,p.y));float arm=mix(.125,.073,smoothstep(.735,.80,p.y));return in1*(1.-smoothstep(arm-.0015,arm+.0015,x));}';
function skinMaterial(u) {
  const m = new T.MeshStandardMaterial({ roughness: .5, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aLv; attribute vec2 aDress; attribute float aEye; attribute vec3 aRest; varying float vLv; varying vec2 vDress; varying float vEye; varying vec3 vRest; uniform float uSex; uniform float uEffort; varying float vWy;`).replace('#include <begin_vertex>', `vec3 transformed = vec3(position); vRest = aRest; vLv = aLv; vDress = aDress; vEye = aEye;
      transformed += objectNormal * aLv * uEffort * .0022 * (1. - smoothstep(.3, .7, aDress.x));`).replace('#include <project_vertex>', '#include <project_vertex>\n vWy = (modelMatrix * vec4(transformed, 1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vLv; varying vec2 vDress; varying float vEye; varying vec3 vRest; uniform vec3 uSkin, uKit, uShoe, uAc, uHair; uniform float uEffort, uSex, uMask; ${NOISE} ${HAIR} ${VEST} float gHair, gKit, gShoe, gLv, gStr; varying float vWy;`)
      .replace('#include <color_fragment>', `
      if (vWy < -.0005) discard; vec3 q = vRest; gHair = hairAt(q); float strap = uSex * (1. - smoothstep(.0105, .012, abs(abs(q.x) - .056))) * smoothstep(.75, .76, q.y) * (1. - smoothstep(.92, .93, q.y)); float shorts = smoothstep(.48, .52, vDress.x); gKit = max(max(shorts, strap), (1. - uSex) * vestAt(q) * step(.5, uKitOn)); gShoe = 1. - smoothstep(.0635, .065, q.y); gLv = smoothstep(.04, .5, vLv) * mix(.45, 1., smoothstep(.3, .75, vLv));
      // Skin is never one flat colour: warmer at the knees, elbows, hands, cheeks and lips, with a little variation all over.
      float mot = ns(q * 60.) * .6 + ns(q * 170.) * .4, side = abs(q.x) - .0175, joint = exp(-pow((q.y - .272) / .022, 2.)) * smoothstep(.03, .06, q.z) + smoothstep(.27, .33, abs(q.x)) + exp(-(pow((abs(q.x) - .026) / .012, 2.) + pow((q.y - .918) / .014, 2.))) * step(.08, q.z);
      vec3 body = uSkin * mix(.95, 1.05, mot); body = mix(body, body * vec3(1.02, .82, .78), clamp(joint, 0., 1.) * .5);
      float brow = (1. - smoothstep(.0085, .012, abs(side))) * (1. - smoothstep(.0012, .0026, abs(q.y - .9515 + side * side * 26.))) * step(.095, q.z);
      float lips = (1. - smoothstep(.009, .0125, abs(q.x))) * (1. - smoothstep(.003, .0055, abs(q.y - .8985))) * step(.11, q.z);
      body = mix(body, body * vec3(.92, .60, .58), lips * .8); body = mix(body, uHair * .8, brow * .85); vec3 bare = body;
      vec3 hot = mix(uAc * .92, uAc, uEffort); body = mix(body, hot, gLv * mix(.74, .92, uEffort));
      float ang = atan(q.x, q.z - .045); gStr = ns(vec3(ang * 26., q.y * 22., q.z * 14.)) * .55 + ns(vec3(ang * 80., q.y * 30., q.z * 20.)) * .45; body = mix(body, uHair * mix(.74, 1.26, gStr), gHair);
      float weave = .94 + .12 * ns(q * vec3(420., 900., 420.)), seam = 1. - .3 * (1. - smoothstep(.0008, .002, abs(q.z - .045))) * step(.05, abs(q.x)) * shorts;
      vec3 cloth = mix(uKit * weave * seam, hot * .92, gLv * .72); float hem = smoothstep(.47, .50, vDress.x) * (1. - smoothstep(.57, .60, vDress.x)); cloth = mix(cloth, uAc, hem * .75 * (1. - gLv)); body = mix(body, cloth, gKit);
      body = mix(body, vec3(.80, .82, .79) * weave, gShoe);
      body = mix(body, vec3(.10, .085, .07), vEye); diffuseColor.rgb = body;
      float mSkin = (1. - gHair) * (1. - gKit) * (1. - gShoe) * (1. - vEye) * (1. - gLv * mix(.74, .92, uEffort)); float mAc = max(gLv * mix(mix(.74, .92, uEffort), .72, gKit) * (1. - gHair) * (1. - gShoe), hem * .75 * gKit);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = .47 + .14 * mot; roughnessFactor = mix(roughnessFactor, .86, gKit); roughnessFactor = mix(roughnessFactor, .72, gShoe); roughnessFactor = mix(roughnessFactor, .5 + .25 * gStr, gHair); roughnessFactor = mix(roughnessFactor, .42, gLv * (1. - gKit)); roughnessFactor = mix(roughnessFactor, .12, vEye);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hgt = gHair * gStr * .0014 + gKit * ns(q * vec3(420., 900., 420.)) * .0004 + (1. - gHair) * (1. - gKit) * mot * .00022; vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); normal = normalize(abs(det) * normal + clamp(gr, -abs(det) * .6, abs(det) * .6)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimF = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.), flesh = (1. - gKit) * (1. - gHair) * (1. - gShoe) * (1. - vEye);
      // Light passing through skin warms its edges.
      totalEmissiveRadiance += bare * vec3(.15, .075, .055) * flesh * (1. - gLv) * (.55 + rimF) + uAc * gLv * (.05 + .17 * uEffort) * (1. - .6 * gKit) + mix(vec3(.62, .70, .66), uAc, gLv) * rimF * (.13 + gLv * .25 * uEffort) * (1. - gShoe * .5) * (1. - gHair * .5);`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (uMask > .5) gl_FragColor = vec4(mSkin, max(gHair, brow * .85 * (1. - vEye)), mAc, 1.);').replace('uniform float uEffort, uSex, uMask;', 'uniform float uEffort, uSex, uMask, uKitOn;');
  };
  return m;
}

const edgesOf = D => D.edges ||= (() => { const s = new Set(), I = D.index, n = D.n; for (let k = 0; k < I.length; k += 3) for (const [a, b] of [[I[k], I[k + 1]], [I[k + 1], I[k + 2]], [I[k + 2], I[k]]]) s.add(Math.min(a, b) * n + Math.max(a, b)); const o = new Uint32Array(s.size * 2); let j = 0; for (const v of s) { o[j++] = Math.floor(v / n); o[j++] = v % n; } return o; })();
/** Each point averaged with its neighbours. k is how many numbers a point has. */
const soften = (D, q, k = 1) => { const E = edgesOf(D), sum = Float32Array.from(q), cnt = D.deg ||= (() => { const c = new Float32Array(D.n).fill(1); for (const v of E) c[v]++; return c; })(); for (let e = 0; e < E.length; e += 2) for (let j = 0; j < k; j++) { const a = E[e] * k + j, b = E[e + 1] * k + j; sum[a] += q[b]; sum[b] += q[a]; } for (let i = 0; i < sum.length; i++) sum[i] /= cnt[k === 1 ? i : (i / k) | 0]; return sum; };
const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Gives the bare body its clothes, shoes and hair: cloth stands off the skin, shoes hide the toes, hair has volume. */
function dress(D, sex) {
  D.shape ||= {}; if (D.shape[sex]) return { ...D.shape[sex], pos: D.shape[sex].pos.slice() };
  const f = sex === 'female', n = D.n, P0 = D[sex], worn = t => { let q = Float32Array.from(D.kit, k => t(k) ? 1 : 0); for (let k = 0; k < 9; k++) q = soften(D, q); return q; }, top = worn(k => k === 1 || k === 3 && f), foot = worn(k => k === 2), dr = new Float32Array(n * 2), hair = new Float32Array(n), shoe = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2], ax = Math.abs(x); dr[i * 2] = top[i]; dr[i * 2 + 1] = foot[i]; shoe[i] = 1 - st(.034, .050, y);
    const back = f ? .888 : .905, side = back + ((f ? .938 : .924) - back) * st(.040, .054, z), line = side + (.971 - .017 * st(0, .036, ax) * (f ? .6 : 1) - side) * st(.068, .084, z), ear = st(.0415, .0445, ax) * (1 - st(.936, .944, y)) * st(.044, .052, z); hair[i] = y > .87 ? st(line - .002, line + (f ? .03 : .05), y) * (1 - ear) : 0;
  }
  const pos = P0.slice(), fx = D.meta.joints[sex][D.meta.bones.indexOf('footL')][0]; for (let i = 0; i < n; i++) { const w = shoe[i]; if (w <= 0) continue; const x = P0[i * 3], cx = Math.sign(x) * (fx + .002); pos[i * 3] += (cx - x) * .3 * w; pos[i * 3 + 1] = P0[i * 3 + 1] * (1 - .25 * w) + .005 * w; pos[i * 3 + 2] += (.075 - pos[i * 3 + 2]) * .14 * w; }
  if (f) for (let i = 0; i < n; i++) if (P0[i * 3 + 1] > .66 && P0[i * 3 + 1] < .80 && top[i] > .3 && pos[i * 3 + 2] > .092) pos[i * 3 + 2] = .092 + (pos[i * 3 + 2] - .092) * .5;
  for (let k = 0; k < 26; k++) { const q = soften(D, pos, 3); for (let i = 0; i < n; i++) { const w = k < 5 || f && P0[i * 3 + 1] > .66 ? st(.4, .7, top[i]) * .9 : 0; if (w > .01) for (let j = 0; j < 3; j++) pos[i * 3 + j] += (q[i * 3 + j] - pos[i * 3 + j]) * w; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos.slice(), 3)); g.setIndex(new T.BufferAttribute(D.index, 1)); g.computeVertexNormals(); const N = g.attributes.normal.array; g.dispose();
  for (let i = 0; i < n; i++) { const y = P0[i * 3 + 1], z = P0[i * 3 + 2], x = P0[i * 3], h = hair[i], crown = st(.95, .995, y) * (f ? .35 : 1), wave = .5 + .5 * Math.sin(x * 210 + z * 90) * Math.sin(z * 170 - x * 60), a = h * (f ? .0065 : .0045 + .0105 * crown + .003 * wave * crown) + st(.45, .55, top[i]) * .0038; for (let j = 0; j < 3; j++) pos[i * 3 + j] += N[i * 3 + j] * a; }
  D.shape[sex] = { dr, pos: pos.slice() }; return { dr, pos };
}

/** A pair of trainers, built round the feet: a dome over the foot on a light sole, bending at the ball. */
const curve = (P, t) => { let i = 1; while (i < P.length - 1 && P[i][0] < t) i++; const [a, u] = P[i - 1], [b, v] = P[i], k = clamp((t - a) / (b - a), 0, 1), e = k * k * (3 - 2 * k); return u + (v - u) * e; };
/** The shoe's colours, worked out from where on it a point is: x round it, y heel to toe. */
function shoeMaterial(u) {
  const m = new T.MeshStandardMaterial({ roughness: .74, metalness: 0, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aAt; varying vec2 vAt; varying float vWy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = aAt;').replace('#include <project_vertex>', '#include <project_vertex>\n vWy = (modelMatrix * vec4(transformed, 1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; uniform vec3 uShoe, uAc; uniform float uMask; float mAc; varying float vWy;')
      .replace('#include <color_fragment>', `if (vWy < -.0005) discard; float r = abs(vAt.x - .5) * 2., l = vAt.y, sole = smoothstep(.79, .80, r), fw = fwidth(l) + .002;
      float st1 = smoothstep(.0, fw * 1.5, .045 - abs(l - .56 + r * .42)) * step(.22, r) * step(r, .78), tab = (1. - smoothstep(.26, .28, r)) * smoothstep(.04, .05, l) * (1. - smoothstep(.11, .12, l)); mAc = max(st1, tab) * (1. - sole);
      float tongue = (1. - smoothstep(.12, .14, r)) * smoothstep(.40, .42, l) * (1. - smoothstep(.70, .72, l)), lace = (1. - smoothstep(.18, .20, r)) * smoothstep(.43, .44, l) * (1. - smoothstep(.69, .70, l)) * smoothstep(.55, .62, fract(l * 24.)) * (1. - smoothstep(.93, 1., fract(l * 24.)));
      vec3 c = uShoe * (.92 + .16 * step(.5, fract(l * 90.)) * step(.5, fract(vAt.x * 70.))); c = mix(c, uShoe * .45, tongue); c = mix(c, vec3(.78, .81, .77), lace); c = mix(c, uAc, mAc); c = mix(c, mix(vec3(.80, .83, .79), vec3(.42, .46, .43), 1. - smoothstep(.0, .012, abs(r - .80))), sole); diffuseColor.rgb = c;`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (uMask > .5) gl_FragColor = vec4(0., 0., mAc, 1.);');
  };
  return m;
}
function shoeGeometry(D, sex, S) {
  const { meta } = D, J = meta.joints[sex], at = n => J[meta.bones.indexOf(n + S)], foot = at('foot'), toe = at('toe'), sg = Math.sign(foot[0]), P = D[sex], z0 = foot[2] - .046, z1 = z0 + (sex === 'female' ? .148 : .168), N = 36, R = 30, bins = Array.from({ length: 13 }, () => [9, -9]);
  for (let i = 0; i < D.n; i++) if (D.kit[i] === 2 && P[i * 3] * sg > 0) { const k = clamp(Math.round((P[i * 3 + 2] - z0) / (z1 - z0) * 12), 0, 12), x = P[i * 3] * sg; bins[k][0] = Math.min(bins[k][0], x); bins[k][1] = Math.max(bins[k][1], x); }
  const ok = bins.map((b, i) => [i / 12, ...b]).filter(b => b[2] > 0 && b[0] > .08 && b[0] < .92), mid = ok.map(b => [b[0], (b[1] + b[2]) / 2]), wide = ok.map(b => [b[0], (b[2] - b[1]) / 2 + .0055]), H = [[0, .040], [.1, .054], [.3, .058], [.46, .056], [.62, .042], [.8, .032], [.92, .027], [1, .020]], pos = [], uv = [], si = [], sw = [], idx = [], iF = meta.bones.indexOf('foot' + S), iT = meta.bones.indexOf('toe' + S);
  for (let a = 0; a <= N; a++) {
    const t = a / N, z = z0 + (z1 - z0) * t, end = Math.min(1, t < .5 ? Math.sqrt(Math.max(0, 1 - ((.14 - Math.min(t, .14)) / .14) ** 2)) * .999 + .001 : Math.sqrt(Math.max(0, 1 - ((Math.max(t, .74) - .74) / .26) ** 2.4)) * .999 + .001), cx = curve(mid, t), w = curve(wide, t) * end, low = .0045 * st(.8, 1, t) + .0015 * st(.08, 0, t), sole = low + .0115, top = sole + (curve(H, t) - .0115) * Math.min(1, end * 1.15);
    for (let b = 0; b <= R; b++) {
      const v = b / R; let x, y; if (v < .1) { x = 1.0; y = low + (sole - low) * v / .1; if (b === 0) { x = .9; } } else if (v > .9) { x = -1.0; y = low + (sole - low) * (1 - v) / .1; if (b === R) x = -.9; } else { const q = (v - .1) / .8 * Math.PI, c = Math.cos(q), s = Math.sin(q); x = Math.sign(c) * Math.abs(c) ** .8 * .965; y = sole + (top - sole) * s ** .86; }
      pos.push(sg * (cx + x * w), y, z); uv.push(v < .1 ? v : v > .9 ? 1 - (1 - v) : v, t); const k = st(toe[2] - .022, toe[2] + .008, z); si.push(iF, iT, 0, 0); sw.push(1 - k, k, 0, 0);
      if (a && b) { const i = a * (R + 1) + b, j = i - R - 1, f = [i - 1, j - 1, j, i - 1, j, i]; idx.push(...(sg > 0 ? f : f.toReversed())); }
    }
    if (a) { const i = a * (R + 1), j = i - R - 1, f = [i, i + R, j, j, i + R, j + R]; idx.push(...(sg > 0 ? f : f.toReversed())); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aAt', new T.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(si), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array(sw), 4)); g.setIndex(new T.BufferAttribute(new Uint16Array(idx), 1)); g.computeVertexNormals(); return g;
}

class Body {
  constructor(D, sex, look) {
    const { meta } = D, J = meta.joints[sex].map(arr); this.names = meta.bones; this.i = Object.fromEntries(meta.bones.map((b, i) => [b, i])); this.J = J; this.K = meta.knuckles[sex].map(arr); this.D = D;
    const g = new T.BufferGeometry(), shape = dress(D, sex); this.dr = shape.dr; g.setAttribute('position', new T.BufferAttribute(shape.pos, 3)); g.setAttribute('aRest', new T.BufferAttribute(D[sex], 3)); g.setIndex(new T.BufferAttribute(D.index, 1)); g.computeVertexNormals();
    g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(D.skin), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(Float32Array.from(D.weight, v => v / 255), 4));
    this.lv = new Float32Array(D.n); g.setAttribute('aLv', new T.BufferAttribute(this.lv, 1)); g.setAttribute('aDress', new T.BufferAttribute(this.dr, 2)); g.setAttribute('aEye', new T.BufferAttribute(Float32Array.from(D.eye), 1));
    this.bones = meta.bones.map(() => new T.Bone()); this.root = new T.Group(); this.bones.forEach((b, i) => { b.matrixAutoUpdate = true; b.position.copy(J[i]); this.root.add(b); });
    this.u = { uSkin: { value: new T.Color() }, uKit: { value: new T.Color() }, uShoe: { value: new T.Color() }, uAc: { value: new T.Color() }, uHair: { value: new T.Color() }, uEffort: { value: .5 }, uSex: { value: sex === 'female' ? 1 : 0 }, uMask: { value: 0 }, uKitOn: { value: 1 } };
    this.mesh = new T.SkinnedMesh(g, skinMaterial(this.u)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.root.add(this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(this.bones), new T.Matrix4());
    this.shoeM = shoeMaterial(this.u); this.shoes = ['L', 'R'].map(S => { const m = new T.SkinnedMesh(shoeGeometry(D, sex, S), this.shoeM); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); m.bind(this.mesh.skeleton, new T.Matrix4()); return m; });
    this.sex = sex; this.paint({}, look); this.rest();
  }
  paint(levels, look) {
    const m = this.D.meta.muscles, u = this.u; for (const [k, v] of [['uSkin', look.skin], ['uKit', look.kit], ['uShoe', look.shoe], ['uAc', look.accent], ['uHair', look.hair]]) u[k].value.set(v); u.uAc.value.getHSL(HS); u.uAc.value.setHSL(HS.h, Math.min(1, HS.s * 1.15), HS.l * .86);
    // Soften the edges a little so worked muscles glow rather than look cut out.
    let lv = Float32Array.from(this.D.region, r => levels[m[r]] || 0); const blur = q => soften(this.D, q);
    for (let pass = 0; pass < 4; pass++) lv = blur(lv); this.lv.set(lv); this.mesh.geometry.attributes.aLv.needsUpdate = true;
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
