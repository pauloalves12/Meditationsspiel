// Prüft Eingabe (tippen, ziehen, zoomen) und eine ganze Meditation. usage: node lauf.cjs <name> <w> <h> <q> [zu]
const { chromium } = require('playwright');
(async () => {
  const [name, w, h, q, zu] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const mob = +w < 600;
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: mob, isMobile: mob });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 500)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async (n) => { await bilder(); await p.screenshot({ path: __dirname + `/${name}-${n}.png` }); };
  const vor = (s) => p.evaluate((s) => window.__spiel.vor(s), s);
  const lage = () => p.evaluate(() => { const g = window.__spiel; return { x: +g.spieler.x.toFixed(2), z: +g.spieler.z.toFixed(2), y: +g.spieler.y.toFixed(2), ziel: g.spieler.ziel, winkel: +g.sicht.winkel.toFixed(3), neigung: +g.sicht.neigung.toFixed(3), abstand: +g.sicht.abstand.toFixed(2), zustand: g.zustand() }; });
  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  await p.click('#beginnen');
  await vor(4); await bilder();
  console.log('Anfang', JSON.stringify(await lage()));
  if (!mob) {
    // Tippen: Ziel setzen
    await p.mouse.click(+w / 2 + 40, +h * 0.36);
    console.log('nach Klick', JSON.stringify(await lage()));
    await vor(3); await bilder();
    console.log('nach Gehen', JSON.stringify(await lage()));
    // Ziehen: Blick drehen, kein neues Ziel
    await p.mouse.move(+w / 2, +h / 2); await p.mouse.down(); await p.mouse.move(+w / 2 + 60, +h / 2 + 10, { steps: 4 }); await p.mouse.move(+w / 2 + 180, +h / 2 - 40, { steps: 6 }); await p.mouse.up();
    console.log('nach Ziehen', JSON.stringify(await lage()));
    await p.mouse.wheel(0, 400);
    console.log('nach Rad', JSON.stringify(await lage()));
    await vor(2); await shot('gedreht');
    await p.keyboard.down('ArrowUp'); await vor(1); await p.keyboard.up('ArrowUp');
    console.log('nach Pfeil hoch', JSON.stringify(await lage()));
  } else {
    await p.touchscreen.tap(+w / 2 + 20, +h * 0.4);
    console.log('nach Tippen', JSON.stringify(await lage()));
    await vor(3); await bilder();
    console.log('nach Gehen', JSON.stringify(await lage()));
  }
  await p.evaluate(() => { const g = window.__spiel, s = g.spieler; s.x = -6.5; s.z = 14.5; s.ziel = null; g.sicht.winkel = 0; g.sicht.neigung = 0.46; g.sicht.abstand = 11.8; g.vor(2); });
  await bilder();
  console.log('Knopf:', await p.textContent('#handlung'));
  await p.click('#handlung');
  await shot('wahl');
  if (zu) await p.click('[data-a=geschlossen]');
  await p.click('[data-a=los]');
  await vor(2.5);
  await shot('med');
  await vor(3.6);
  console.log('vor Ende', JSON.stringify(await lage()));
  await vor(1.5);
  console.log('nach Ende', JSON.stringify(await lage()));
  await vor(2); await shot('rueck');
  await vor(3); await shot('ergebnis');
  await p.click('[data-a=a1]'); await shot('lektion');
  await p.click('[data-a=zu]');
  await vor(5); await shot('danach');
  console.log('Stand:', JSON.stringify(await p.evaluate(() => window.__spiel.stand())));
  await p.click('#wegbuchKnopf'); await shot('wegbuch');
  if (!mob) { await p.click('[data-a=g0]'); await shot('einfach'); console.log('Stufe', await p.evaluate(() => window.__spiel.stufe())); }
  console.log([...new Set(errs)].slice(0, 10).join('\n') || 'keine Fehler');
  await b.close();
})();
