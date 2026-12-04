// Bilder mit versteckten Teilen, um Fremdkörper zu finden. usage: node versteck.cjs "x,z,winkel,neigung,abstand"
const { chromium } = require('playwright');
const WALD = ['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter', 'stufen'];
const S = __dirname + '/versteck-';
(async () => {
  const [pt] = process.argv.slice(2);
  const gebiet = (gew, f, n) => ({ geweckt: gew, lektionen: [], gespraech: n, blumen: [], ort: [1, 1, 1], fertig: f, sitzungen: 3, minuten: 20 });
  const stand = { licht: 200, sitzungen: 10, minuten: 50, letzterTag: '', ton: false, test: false, stufe: 'fluesterwald',
    gebiete: { nebeltal: gebiet(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4), fluesterwald: gebiet(WALD, true, 4) } };
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
  await p.goto('http://127.0.0.1:5173/?schnell&q=1');
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  if (await p.isVisible('#beginnen')) await p.click('#beginnen');
  const [x, z, wi, ne, ab] = pt.split(',').map(Number);
  await p.evaluate(([x, z, wi, ne, ab]) => { const g = window.__spiel, s = g.spieler; s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z); g.sicht.winkel = wi; g.sicht.neigung = ne; g.sicht.abstand = ab; g.vor(6); }, [x, z, wi, ne, ab]);
  const bild = async (n) => { await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.screenshot({ path: S + n + '.png' }); };
  await bild('v0');
  const gruppen = { sprites: (o) => o.isSprite, punkte: (o) => o.isPoints, durchsichtig: (o) => o.isMesh && o.material && o.material.transparent };
  let i = 1;
  for (const [name] of Object.entries(gruppen)) {
    const n = await p.evaluate((name) => {
      const f = { sprites: (o) => o.isSprite, punkte: (o) => o.isPoints, durchsichtig: (o) => o.isMesh && o.material && o.material.transparent }[name];
      let n = 0; const liste = [];
      window.__spiel.welt.scene.traverse((o) => { if (f(o) && o.visible) { o.visible = false; n++; liste.push(o); } });
      window.__weg = liste; return n;
    }, name);
    // vor() würde sichtbar wieder setzen; nur ein Bild ohne Takt
    await bild('v' + i++);
    console.log(name, n);
    await p.evaluate(() => window.__weg.forEach((o) => (o.visible = true)));
  }
  await b.close();
})();
