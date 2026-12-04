// Körperreise im Wald und der Aufstieg, als Bildfolge. usage: node waldszenen.cjs <name> <w> <h> <q>
const { chromium } = require('playwright');
(async () => {
  const [name, w, h, q] = process.argv.slice(2);
  const mob = +w < 600;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: mob, isMobile: mob });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 400)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const WALD = ['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter'];
  const g0 = (gew, f, n) => ({ geweckt: gew, lektionen: [0, 1, 2, 3], gespraech: n, blumen: [], ort: [1, 1, 1], fertig: f, sitzungen: 4, minuten: 20 });
  const stand = { licht: 400, sitzungen: 12, minuten: 60, letzterTag: '', ton: false, test: false, stufe: 'fluesterwald',
    gebiete: { nebeltal: g0(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4), fluesterwald: g0(WALD, false, 4) } };
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  let nr = 0;
  const shot = async (n) => { await bilder(); await p.screenshot({ path: __dirname + `/${name}-${String(nr++).padStart(2, '0')}-${n}.png` }); };
  const vor = (s) => p.evaluate((s) => window.__spiel.vor(s), s);
  const geh = async (x, z) => { await p.evaluate(([x, z]) => { const g = window.__spiel, s = g.spieler; s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z); g.vor(1.5); }, [x, z]); await bilder(); };
  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await p.click('#beginnen');
  // Körperreise zwischen den Wurzeln (Übung 0 ist die Körperreise)
  for (const [ox, oz, tag] of [[-13.3, -22.7, 'wurzeln'], [7, -1, 'lichtung']]) {
    await p.evaluate(() => { window.__spiel.gebiet().sitzungen = 0; });
    await geh(ox + 0.6, oz + 0.6);
    console.log(tag, await p.textContent('#handlung'));
    await p.click('#handlung');
    await p.click('[data-a=los]');
    await p.evaluate(() => { const s = window.__spiel; s.vor(0.01); });
    const t0 = Date.now();
    for (const k of [0.8, 1.2, 1.2, 1.2]) { await vor(k); await shot(tag + '-' + ((Date.now() - t0) / 1000).toFixed(1)); }
    await vor(6); await p.waitForTimeout(400);
    while (await p.isVisible('#tafel [data-a]')) { const a = await p.$$eval('#tafel [data-a]', (l) => l.map((e) => e.dataset.a)); await p.click(`#tafel [data-a=${a.includes('zu') ? 'zu' : a[a.length - 1]}]`); await vor(0.3); }
    await vor(3);
  }
  // Aufstieg
  await p.evaluate(() => { const g = window.__spiel; g.welt.setzeSammler(4, false); });
  await geh(10, -32.2);
  console.log('Stufen:', await p.textContent('#handlung'));
  await p.click('#handlung');
  const t0 = Date.now();
  for (const k of [1.5, 3, 3, 2.5, 2.5, 2.5, 2.5, 2.5]) { await vor(k); await shot('auf-' + ((Date.now() - t0) / 1000).toFixed(1)); }
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
