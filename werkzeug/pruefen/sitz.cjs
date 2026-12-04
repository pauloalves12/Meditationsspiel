// Nahaufnahme beim Meditieren auf dem Sitzstein. usage: node sitz.cjs <name> <q> <wach|grau>
const { chromium } = require('playwright');
(async () => {
  const [name, q, art] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 600)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  if (art === 'wach') await p.addInitScript((s) => localStorage.setItem('der-stille-weg-v1', s), require('fs').readFileSync(__dirname + '/wach.json', 'utf8'));
  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await bilder();
  await p.click('#beginnen');
  await p.evaluate(() => { const g = window.__spiel, s = g.spieler; s.x = -6.5; s.z = 14.5; s.ziel = null; g.vor(2); });
  await bilder();
  await p.click('#handlung');
  await p.click('[data-a=los]');
  await p.evaluate(() => window.__spiel.vor(2.6));
  const o = await p.evaluate(() => { const s = window.__spiel.spieler; return [s.x, s.y, s.z, s.dreh]; });
  let i = 0;
  for (const [w, ab, ho] of [[0.5, 3.0, 1.1], [1.9, 3.0, 0.7], [0.2, 5.5, 2.4]]) {
    const a = o[3] + w;
    await p.evaluate((v) => { window.__spiel.kameraFest(v); window.__spiel.vor(0.05); }, [o[0] + Math.sin(a) * ab, o[1] + ho, o[2] + Math.cos(a) * ab, o[0], o[1] + 0.55, o[2]]);
    await bilder();
    await p.screenshot({ path: __dirname + `/${name}-${i++}.png` });
  }
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
