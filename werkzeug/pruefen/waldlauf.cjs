// Spielt den Flüsterwald durch: Ankunft, Gespräche, Meditation, Wecken, Aufstieg hinauf zum Spiegelsee, zu Fuss zurück, Fähre ins Nebeltal, Neuladen.
// usage: node waldlauf.cjs <name> <w> <h> <q>
const { chromium } = require('playwright');
(async () => {
  const [name, w, h, q] = process.argv.slice(2);
  const mob = +w < 600;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: mob, isMobile: mob });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 400)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const gebiet = (gew, f, n) => ({ geweckt: gew, lektionen: [], gespraech: n, blumen: [], ort: [0, 0, 0], fertig: f, sitzungen: 0, minuten: 0 });
  const stand = { licht: 400, sitzungen: 12, minuten: 60, letzterTag: '', ton: false, test: false, stufe: 'fluesterwald',
    gebiete: { nebeltal: { ...gebiet(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4), sitzungen: 12, minuten: 60 }, fluesterwald: gebiet([], false, 0) } };
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  let nr = 0;
  const shot = async (n) => { await bilder(); await p.screenshot({ path: __dirname + `/${name}-${String(nr++).padStart(2, '0')}-${n}.png` }); };
  const vor = (s) => p.evaluate((s) => window.__spiel.vor(s), s);
  const geh = async (x, z) => { await p.evaluate(([x, z]) => { const g = window.__spiel, s = g.spieler; s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z); g.vor(1.5); }, [x, z]); await bilder(); };
  const text = async (sel) => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ').trim();
  const lage = () => p.evaluate(() => { const g = window.__spiel, s = g.spieler; return `stufe=${g.inhalt().id} zustand=${g.zustand()} spieler=${s.x.toFixed(1)},${s.z.toFixed(1)} licht=${g.stand().licht}`; });
  const gespraech = async (tag) => {
    console.log(tag, 'Knopf:', await text('#handlung'));
    await p.click('#handlung');
    let zeilen = 0;
    while (await p.isVisible('[data-a=w]')) { await p.click('[data-a=w]'); zeilen++; }
    if (await p.isVisible('[data-a=a0]')) {
      await p.click('[data-a=a0]');
      console.log('  ', zeilen, 'Zeilen, Erwiderung:', (await text('#tafelInhalt')).slice(0, 140));
    } else console.log('  ', (await text('#tafelInhalt')).slice(0, 160));
    await p.click('[data-a=zu]');
    await vor(0.5);
  };

  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  console.log('Start:', (await text('#tafelInhalt')).slice(0, 160));
  await p.click('#beginnen');
  await vor(3);
  await shot('ankunft');
  console.log('Lage:', await lage(), '| Hinweis:', await text('#hinweis'));

  // Erstes Gespräch mit dem Holzsammler
  await geh(4.0, 10.6);
  await gespraech('Gespräch 1');
  await vor(2);
  await shot('sammler1');
  await geh(4.0, 10.6);
  await gespraech('Zu früh');

  // Eine Meditation auf dem Moospolster
  await geh(-5.6, 22.6);
  console.log('Ort:', await text('#handlung'));
  await p.click('#handlung');
  console.log('Tafel:', (await text('#tafelInhalt')).slice(0, 120));
  await p.click('[data-a=los]');
  await vor(3);
  for (let i = 0; i < 12; i++) {
    await vor(20);
    if (i === 3 || i === 7) await shot('meditation' + i);
    if ((await p.evaluate(() => window.__spiel.zustand())) !== 'meditation') break;
  }
  await p.waitForTimeout(300);
  console.log('Nach Meditation:', await lage(), '|', (await text('#tafelInhalt')).slice(0, 200));
  await shot('ergebnis');
  while (await p.isVisible('#tafel [data-a]')) { const a = await p.$$eval('#tafel [data-a]', (l) => l.map((e) => e.dataset.a)); await p.click(`#tafel [data-a=${a.includes('zu') ? 'zu' : a[a.length - 1]}]`); await vor(0.3); }
  await p.evaluate(() => { window.__spiel.gebiet().sitzungen = 3; });

  // Gespräche 2 und 3
  await geh(4.0, 10.6); await gespraech('Gespräch 2');
  await geh(4.0, 10.6); await gespraech('Gespräch 3');

  // Alles wecken
  for (const id of ['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter', 'stufen']) {
    const pt = await p.evaluate((id) => { const w = window.__spiel.inhalt().weckbar.find((w) => w.id === id); return w.stehen || [w.x, w.z]; }, id);
    await geh(pt[0], pt[1]);
    const t = await text('#handlung');
    const matt = await p.evaluate(() => document.getElementById('handlung').classList.contains('matt'));
    if (id === 'stufen') { console.log('Stufen vor dem letzten Gespräch:', t, matt ? '(matt)' : ''); await p.click('#handlung'); console.log('  ', await text('#hinweis')); break; }
    await p.click('#handlung');
    await vor(9);
    console.log('Wecken', id, '|', t, matt ? '(matt)' : '', '|', await text('#hinweis'));
    if (id === 'steg' || id === 'mutter' || id === 'strahlen') await shot('weck-' + id);
  }
  // Viertes Gespräch, dann geht er zum Hang
  await geh(4.0, 10.6); await gespraech('Gespräch 4');
  await vor(25);
  console.log('Sammler:', await p.evaluate(() => window.__spiel.welt.sammler.gruppe.position.toArray().map((v) => v.toFixed(1)).join(',')));

  // Der Aufstieg
  await geh(10, -32.2);
  console.log('Stufen:', await text('#handlung'));
  await shot('hangfuss');
  await p.click('#handlung');
  for (const [t, n] of [[2.5, 'a1'], [3.5, 'a2'], [3.5, 'a3'], [4, 'a4'], [4, 'a5'], [4, 'a6']]) { await vor(t); await shot('aufstieg-' + n); }
  await vor(3); await p.waitForTimeout(500);
  console.log('Karte:', (await text('#tafelInhalt')).slice(0, 400));
  await shot('karte');
  console.log('Gebiet:', JSON.stringify(await p.evaluate(() => window.__spiel.gebiet())));
  // Der Knopf führt hinauf zum Spiegelsee
  await p.click('#tafel button.haupt');
  await p.waitForTimeout(1900); await vor(3); await p.waitForTimeout(300);
  console.log('Nach dem Aufstieg:', await lage(), '|', await text('#hinweis'));
  await shot('spiegelsee');
  // Zu Fuss wieder hinunter in den Wald
  await geh(0.6, 30.8);
  console.log('Sattel:', await text('#handlung'));
  await p.click('#handlung');
  await p.waitForTimeout(1900); await vor(3); await p.waitForTimeout(300);
  console.log('Wieder im Wald:', await lage(), '|', await text('#hinweis'));
  await shot('danach');

  // Zurück mit der Fähre
  await geh(-1.9, 37.4);
  console.log('Fähre:', await text('#handlung'));
  await p.click('#handlung');
  console.log('  ', (await text('#tafelInhalt')).slice(0, 160));
  await p.click('[data-a=ja]');
  await p.waitForTimeout(1900); await vor(3); await p.waitForTimeout(300);
  console.log('Nach der Fahrt:', await lage(), '|', await text('#hinweis'));
  await shot('nebeltal');

  // Neu laden: Wo steht man?
  await p.reload();
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  console.log('Neu geladen:', await lage(), '|', (await text('#tafelInhalt')).slice(0, 140));
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
