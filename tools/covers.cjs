// Redraws the big pictures used on plans and sessions: node tools/covers.cjs (needs Playwright, and this folder served on port 8099).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8099/manifest.webmanifest');
  for (const sex of process.argv[2] ? [process.argv[2]] : ['male', 'female']) {
    const [u, v] = await p.evaluate(async sex => {
      const I = f => import(`http://localhost:8099/js/${f}?${Date.now()}`), [{ Stage }, { MOVES, moveFor }, { library, inferMuscles }, { COVERS, ACROSS: C }] = await Promise.all([I('ui/stage.js'), I('lib/moves.js'), I('lib/muscles.js'), I('lib/covers.js')]);
      const S = 420, o = document.createElement('canvas'), c = document.createElement('canvas'), g = o.getContext('2d'), lib = library(); o.width = C * S; o.height = Math.ceil(COVERS.length / C) * S; g.imageSmoothingQuality = 'high'; const om = document.createElement('canvas'), gm = om.getContext('2d'), KM = .5; om.width = o.width * KM; om.height = o.height * KM; gm.fillStyle = '#000'; gm.fillRect(0, 0, om.width, om.height); gm.imageSmoothingQuality = 'high';
      const s = await Stage.create(c, { sex, still: true, accent: '#F4C02E' }); s.size(S * 1.5, S * 1.5, 1);
      COVERS.forEach((id, i) => { const m = MOVES[id]; if (!m) throw new Error('No move ' + id); const x = lib.find(e => moveFor(e) === id), mu = x ? x.muscles : inferMuscles(m.n, 'Legs'); s.set(m); s.zoom *= 1.04; s.paint(Object.fromEntries([...mu.s.map(k => [k, .28]), ...mu.p.map(k => [k, 1])]));
        const t = m.tempo || [1.5, .25]; s.frame(m.loop ? (m.secs || 2) * .27 : m.thumb === 0 ? 0 : t[0] + t[1] / 2); g.drawImage(c, i % C * S, Math.floor(i / C) * S, S, S); s.mask(true); s.r.render(s.sc, s.cam); gm.drawImage(c, i % C * S * KM, Math.floor(i / C) * S * KM, S * KM, S * KM); s.mask(false); });
      return [o.toDataURL('image/webp', .84), om.toDataURL('image/webp', .7)];
    }, sex);
    const f = path.join(__dirname, `../data/cover-${sex}.webp`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); fs.writeFileSync(f.replace('.webp', '-mask.webp'), Buffer.from(v.split(',')[1], 'base64')); console.log(f, fs.statSync(f).size, fs.statSync(f.replace('.webp', '-mask.webp')).size);
  }
  await b.close();
})();
