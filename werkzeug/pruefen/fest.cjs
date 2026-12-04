// Bilder mit fester Kamera. usage: node fest.cjs <name> <w> <h> <q> <stateJson|-> "sx,sz;kx,ky,kz,bx,by,bz;..."  (erster Eintrag: Ort der Figur)
const { chromium } = require('playwright');
(async () => {
  const [name, w, h, q, state, pts] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600, isMobile: +w < 600 });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 900)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  if (state !== '-') await p.addInitScript((s) => localStorage.setItem('der-stille-weg-v1', s), state);
  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await bilder();
  await p.click('#beginnen');
  const teile = pts.split(';');
  const [sx, sz] = teile[0].split(',').map(Number);
  await p.evaluate(([x, z]) => { const g = window.__spiel, s = g.spieler; s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z); g.vor(6); }, [sx, sz]);
  await p.addStyleTag({ content: '#kopf, #hinweis, #handlung { display: none !important; }' });
  let i = 0;
  for (const pt of teile.slice(1)) {
    await p.evaluate((v) => { window.__spiel.kameraFest(v); window.__spiel.vor(0.5); }, pt.split(',').map(Number));
    await bilder();
    await p.screenshot({ path: __dirname + `/${name}-${i++}.png` });
  }
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
