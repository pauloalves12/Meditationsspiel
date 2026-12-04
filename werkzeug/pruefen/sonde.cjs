// Was ist an diesen Bildpunkten zu sehen? usage: node sonde.cjs <w> <h> "x,z,winkel,neigung,abstand" "px,py;px,py"
const { chromium } = require('playwright');
const WALD = ['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter', 'stufen'];
(async () => {
  const [w, h, pt, punkte] = process.argv.slice(2);
  const gebiet = (gew, f, n) => ({ geweckt: gew, lektionen: [], gespraech: n, blumen: [], ort: [1, 1, 1], fertig: f, sitzungen: 3, minuten: 20 });
  const stand = { licht: 200, sitzungen: 10, minuten: 50, letzterTag: '', ton: false, test: false, stufe: 'fluesterwald',
    gebiete: { nebeltal: gebiet(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4), fluesterwald: gebiet(WALD, true, 4) } };
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600, isMobile: +w < 600 });
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
  await p.goto('http://127.0.0.1:5173/?schnell&q=1');
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  if (await p.isVisible('#beginnen')) await p.click('#beginnen');
  const [x, z, wi, ne, ab] = pt.split(',').map(Number);
  await p.evaluate(([x, z, wi, ne, ab]) => { const g = window.__spiel, s = g.spieler; s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z); g.sicht.winkel = wi; g.sicht.neigung = ne; g.sicht.abstand = ab; g.vor(6); }, [x, z, wi, ne, ab]);
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const res = await p.evaluate(async ([punkte, w, h]) => {
    const T = await import('/node_modules/three/build/three.module.js');
    const g = window.__spiel, rc = new T.Raycaster(); rc.params.Points.threshold = 0.0001; rc.params.Line = { threshold: 0.0001 };
    const aus = [];
    for (const q of punkte.split(';')) {
      const [px, py] = q.split(',').map(Number);
      rc.setFromCamera(new T.Vector2(px / w * 2 - 1, 1 - py / h * 2), g.kamera);
      const hits = rc.intersectObjects(g.welt.scene.children, true).filter((t) => !t.object.isSprite).slice(0, 4);
      aus.push(q + ': ' + hits.map((t) => { let o = t.object, pfad = []; while (o && o.type !== 'Scene') { pfad.push((o.name || o.type) + (o.material && o.material.type ? '[' + o.material.type + (o.material.blending === 2 ? ',add' : '') + ']' : '')); o = o.parent; } return t.distance.toFixed(1) + ' ' + pfad.join('<') + ' n=' + (t.object.geometry ? t.object.geometry.attributes.position.count : 0) + (t.object.isInstancedMesh ? ' inst' + t.instanceId : '') + ' @' + t.point.toArray().map((v) => v.toFixed(1)).join(','); }).join(' | '));
    }
    return aus;
  }, [punkte, +w, +h]);
  console.log(res.join('\n'));
  await p.screenshot({ path: __dirname + '/sonde.png' });
  await b.close();
})();
