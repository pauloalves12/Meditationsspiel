// usage: node sicht.cjs <name> <w> <h> <q> <stateJson|-> "x,z,winkel,neigung,abstand;..."   (start = Startbild)
const { chromium } = require('playwright');
(async () => {
  const [name, w, h, q, state, pts] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600, isMobile: +w < 600 });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 600)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  if (state !== '-') await p.addInitScript((s) => localStorage.setItem('der-stille-weg-v1', s), state);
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
    } else {
      if (await p.isVisible('#beginnen')) { await p.click('#beginnen'); }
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
    const t1 = Date.now();
    await bilder();
    await p.evaluate(() => { const h = document.getElementById('hinweis'); if (h) h.classList.add('aus'); });
    await p.screenshot({ path: __dirname + `/${name}-${i++}.png` });
    console.log('bild', i, 'nach', Date.now() - t1, 'ms');
  }
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
