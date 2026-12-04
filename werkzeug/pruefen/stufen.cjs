// Schaltet im Wegbuch durch alle Grafikstufen und prüft auf Fehler. usage: node stufen.cjs <name> <w> <h>
const { chromium } = require('playwright');
(async () => {
  const [name, w, h] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 500)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await p.addInitScript((s) => localStorage.setItem('der-stille-weg-v1', s), require('fs').readFileSync(__dirname + '/wach.json', 'utf8'));
  await p.goto('http://127.0.0.1:5173/?schnell');
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  await p.click('#beginnen');
  await p.evaluate(() => { const g = window.__spiel, s = g.spieler; s.x = -11; s.z = -15; s.ziel = null; g.sicht.winkel = 2.2; g.sicht.neigung = 0.2; g.sicht.abstand = 8; g.vor(4); });
  await bilder();
  console.log('Stufe am Anfang', await p.evaluate(() => window.__spiel.stufe()));
  for (const s of ['g1', 'g0', 'g2', 'gauto']) {
    await p.click('#wegbuchKnopf');
    await p.click(`[data-a=${s}]`);
    await p.click('[data-a=zu]');
    await p.evaluate(() => window.__spiel.vor(1));
    await bilder();
    await p.screenshot({ path: __dirname + `/${name}-${s}.png` });
    console.log(s, 'Stufe', await p.evaluate(() => window.__spiel.stufe()));
  }
  console.log([...new Set(errs)].slice(0, 10).join('\n') || 'keine Fehler');
  await b.close();
})();
