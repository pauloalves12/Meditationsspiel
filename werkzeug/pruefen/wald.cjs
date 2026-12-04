// Bilder aus dem Flüsterwald. usage: node wald.cjs <name> <w> <h> <q> <geweckt: a,b,c | alle | -> <gespraech> <fertig 0|1> "x,z,winkel,neigung,abstand;..."
// Ein Eintrag «start» zeigt das Startbild. Ein Eintrag «k:x,y,z,bx,by,bz» stellt die Kamera fest.
const { chromium } = require('playwright');
const WALD = ['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter', 'stufen'];
(async () => {
  const [name, w, h, q, geweckt, gespraech, fertig, pts] = process.argv.slice(2);
  const g = geweckt === 'alle' ? WALD : geweckt === '-' ? [] : geweckt.split(',');
  const gebiet = (gew, f, n) => ({ geweckt: gew, lektionen: [], gespraech: n, blumen: [], ort: [1, 1, 1], fertig: f, sitzungen: 3, minuten: 20 });
  const stand = {
    licht: 200, sitzungen: 10, minuten: 50, letzterTag: '', ton: false, test: false, stufe: 'fluesterwald',
    gebiete: { nebeltal: gebiet(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4), fluesterwald: gebiet(g, fertig === '1', +gespraech) },
  };
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600, isMobile: +w < 600 });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 600)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
  const t0 = Date.now();
  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await bilder();
  console.log('geladen nach', Date.now() - t0, 'ms');
  let i = 0;
  for (const pt of pts.split(';')) {
    if (pt === 'start') {
      await p.evaluate(() => window.__spiel.vor(3));
    } else if (pt.startsWith('k:')) {
      await p.evaluate((v) => { window.__spiel.kameraFest(v); window.__spiel.vor(0.5); }, pt.slice(2).split(',').map(Number));
    } else {
      if (await p.isVisible('#beginnen')) await p.click('#beginnen');
      await p.evaluate(() => window.__spiel.kameraFest(null));
      const [x, z, wi, ne, ab] = pt.split(',').map(Number);
      await p.evaluate(([x, z, wi, ne, ab]) => {
        const g = window.__spiel, s = g.spieler;
        s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z);
        if (!isNaN(wi)) g.sicht.winkel = wi;
        if (!isNaN(ne)) g.sicht.neigung = ne;
        if (!isNaN(ab)) g.sicht.abstand = ab;
        g.vor(6);
      }, [x, z, wi, ne, ab]);
    }
    await bilder();
    await p.evaluate(() => { const h = document.getElementById('hinweis'); if (h) h.classList.add('aus'); });
    await p.screenshot({ path: __dirname + `/${name}-${i++}.png` });
  }
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
