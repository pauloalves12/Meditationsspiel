// Prüft die gebaute Einzeldatei, so wie sie als Artifact ausgeliefert wird (in ein leeres Gerüst gesetzt).
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const teil = fs.readFileSync(__dirname + '/../../dist-single/artifact.html', 'utf8');
  fs.writeFileSync(__dirname + '/huelle.html', '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' + teil + '</body></html>');
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 500)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await p.goto('file://' + __dirname + '/huelle.html?schnell&q=1');
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  await p.screenshot({ path: __dirname + '/bau-start.png' });
  await p.click('#beginnen');
  await p.evaluate(() => window.__spiel.vor(4));
  await bilder();
  await p.mouse.move(480, 270); await p.mouse.down(); await p.mouse.move(560, 280, { steps: 4 }); await p.mouse.move(700, 250, { steps: 6 }); await p.mouse.up();
  await p.evaluate(() => window.__spiel.vor(1));
  await bilder();
  await p.screenshot({ path: __dirname + '/bau-frei.png' });
  console.log('Sicht', JSON.stringify(await p.evaluate(() => window.__spiel.sicht)));
  // Auch der Spiegelsee mit seiner Spiegelung muss in der Einzeldatei laufen
  await p.evaluate(() => { window.__spiel.wechsle('spiegelsee'); window.__spiel.vor(3); });
  await bilder();
  await p.screenshot({ path: __dirname + '/bau-see.png' });
  // Und die Windebene mit ihrem Windfeld
  await p.evaluate(() => { window.__spiel.wechsle('windebene'); window.__spiel.vor(3); });
  await bilder();
  await p.screenshot({ path: __dirname + '/bau-wind.png' });
  console.log('Titel', await p.title());
  console.log([...new Set(errs)].slice(0, 10).join('\n') || 'keine Fehler');
  await b.close();
})();
