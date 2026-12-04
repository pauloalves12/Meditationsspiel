// Spielt den Spiegelsee durch: vom Wald hinauf, Gespräche, Meditation mit Wolken, Wecken, Fähre zur Insel,
// Aufstieg, zu Fuss hinunter in den Wald, Neuladen. usage: node seelauf.cjs <name> <w> <h> <q>
// Die Bilder landen in AUS (Umgebungsvariable) oder neben diesem Skript.
const { chromium } = require('playwright');
const aus = process.env.AUS || __dirname;
(async () => {
  const [name, w, h, q] = process.argv.slice(2);
  const mob = +w < 600;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: mob, isMobile: mob });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 400)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const gebiet = (gew, f, n) => ({ geweckt: gew, lektionen: [], gespraech: n, blumen: [], ort: [0, 0, 0], fertig: f, sitzungen: 0, minuten: 0 });
  const stand = { licht: 400, sitzungen: 24, minuten: 120, letzterTag: '', ton: false, test: false, stufe: 'fluesterwald',
    gebiete: {
      nebeltal: { ...gebiet(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4), sitzungen: 12, minuten: 60 },
      fluesterwald: { ...gebiet(['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter', 'stufen'], true, 4), sitzungen: 12, minuten: 60 },
    } };
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  let nr = 0;
  const shot = async (n) => { await bilder(); await p.screenshot({ path: `${aus}/${name}-${String(nr++).padStart(2, '0')}-${n}.png` }); };
  const vor = (s) => p.evaluate((s) => window.__spiel.vor(s), s);
  const geh = async (x, z) => { await p.evaluate(([x, z]) => { const g = window.__spiel, s = g.spieler; s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z); g.vor(1.5); }, [x, z]); await bilder(); };
  const text = async (sel) => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ').trim();
  const lage = () => p.evaluate(() => { const g = window.__spiel, s = g.spieler; return `stufe=${g.inhalt().id} zustand=${g.zustand()} spieler=${s.x.toFixed(1)},${s.z.toFixed(1)} dreh=${s.dreh.toFixed(2)} licht=${g.stand().licht}`; });
  const zumZaehler = async () => {
    const [x, z] = await p.evaluate(() => { const q = window.__spiel.welt.zaehler.gruppe.position, l = Math.hypot(q.x, q.z); return [q.x - (q.x / l) * 1.6, q.z - (q.z / l) * 1.6]; });
    await geh(x, z);
  };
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
  const tafelZu = async () => {
    while (await p.isVisible('#tafel [data-a]')) { const a = await p.$$eval('#tafel [data-a]', (l) => l.map((e) => e.dataset.a)); await p.click(`#tafel [data-a=${a.includes('zu') ? 'zu' : a[a.length - 1]}]`); await vor(0.3); }
  };

  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  await p.click('#beginnen');
  await vor(2);
  // Oben auf den Stufen im Wald: hinauf zum Spiegelsee
  await geh(13.4, -49.4);
  console.log('Oben im Wald:', await text('#handlung'));
  await p.click('#handlung');
  await p.waitForTimeout(1900); await vor(3); await p.waitForTimeout(300);
  console.log('Angekommen:', await lage(), '| Hinweis:', await text('#hinweis'));
  await shot('ankunft');

  // Erstes Gespräch mit dem Wolkenzähler
  await zumZaehler();
  await gespraech('Gespräch 1');
  await vor(2);
  await shot('zaehler1');
  await zumZaehler();
  await gespraech('Zu früh');

  // Eine Meditation auf dem Uferstein, mit einer Wolke, die man antippt
  await geh(-12.5, 15.6);
  console.log('Ort:', await text('#handlung'));
  await p.click('#handlung');
  console.log('Tafel:', (await text('#tafelInhalt')).slice(0, 420));
  await p.click('[data-a=d10]').catch(() => {});
  await p.click('[data-a=los]');
  await vor(4);
  await shot('meditation-a');
  const wolke = await p.evaluate(() => {
    const g = window.__spiel, k = g.kamera, liste = g.welt.wolken;
    let best = null;
    for (const w of liste) {
      if (w.loesen >= 0 || w.sicht < 0.8) continue;
      const v = w.koerper.position.clone().project(k);
      if (Math.abs(v.x) < 0.8 && v.y > -0.6 && v.y < 0.85 && v.z < 1) { best = { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, i: liste.indexOf(w) }; break; }
    }
    return best;
  });
  console.log('Wolke im Bild:', JSON.stringify(wolke));
  if (wolke) {
    if (mob) await p.touchscreen.tap(wolke.x, wolke.y); else await p.mouse.click(wolke.x, wolke.y);
    await vor(1.2);
    await shot('wolke-loest-sich');
    console.log('Wolke danach: loesen =', await p.evaluate((i) => window.__spiel.welt.wolken[i].loesen.toFixed(2), wolke.i));
  }
  for (let i = 0; i < 12; i++) {
    await vor(10);
    if ((await p.evaluate(() => window.__spiel.zustand())) !== 'meditation') break;
  }
  await p.waitForTimeout(300);
  console.log('Nach Meditation:', await lage(), '|', (await text('#tafelInhalt')).slice(0, 200));
  await tafelZu();
  await p.evaluate(() => { window.__spiel.gebiet().sitzungen = 3; });

  // Gespräche 2 und 3
  await zumZaehler(); await gespraech('Gespräch 2');
  await zumZaehler(); await gespraech('Gespräch 3');

  // Alles wecken
  for (const id of ['windstille', 'wasser', 'schilf', 'seerosen', 'libellen', 'trittsteine', 'weide', 'spiegel', 'felspfad']) {
    const pt = await p.evaluate((id) => { const w = window.__spiel.inhalt().weckbar.find((w) => w.id === id); return w.stehen || [w.x, w.z]; }, id);
    await geh(pt[0], pt[1]);
    const t = await text('#handlung');
    const matt = await p.evaluate(() => document.getElementById('handlung').classList.contains('matt'));
    if (id === 'felspfad') { console.log('Felspfad vor dem letzten Gespräch:', t, matt ? '(matt)' : ''); await p.click('#handlung'); console.log('  ', await text('#hinweis')); break; }
    await p.click('#handlung');
    await vor(9);
    console.log('Wecken', id, '|', t, matt ? '(matt)' : '', '|', await text('#hinweis'));
    if (id === 'trittsteine' || id === 'weide' || id === 'spiegel') await shot('weck-' + id);
  }

  // Mit der Fähre zur Insel und zurück
  const ff = await p.evaluate(() => { const q = window.__spiel.welt.faehrfrau.gruppe.position; return [q.x, q.z]; });
  await geh(ff[0] + 0.4, ff[1] + 1.6);
  console.log('Fähre:', await text('#handlung'));
  await p.click('#handlung');
  console.log('  ', (await text('#tafelInhalt')).slice(0, 160));
  await p.click('[data-a=ja]');
  await p.waitForTimeout(1900); await vor(2); await p.waitForTimeout(300);
  console.log('Auf der Insel:', await lage());
  await shot('insel');
  await vor(1);
  console.log('Fähre auf der Insel:', await text('#handlung'));
  await p.click('#handlung');
  console.log('  ', (await text('#tafelInhalt')).slice(0, 160));
  await p.click('[data-a=ja]');
  await p.waitForTimeout(1900); await vor(2); await p.waitForTimeout(300);
  console.log('Wieder am Ufer:', await lage());
  // Über die Trittsteine gehen
  const tritte = await p.evaluate(() => { const g = window.__spiel, w = g.welt; const r = []; for (let t = 0; t <= 1; t += 0.1) { const x = -19.6 + (11) * t, z = -4.66 + 1.34 * t; r.push(w.begehbar(x, z) ? 1 : 0); } return r.join(''); });
  console.log('Trittsteine begehbar:', tritte);

  // Viertes Gespräch, dann geht er zum Fuss des Felspfads
  await zumZaehler(); await gespraech('Gespräch 4');
  await vor(25);
  console.log('Wolkenzähler:', await p.evaluate(() => window.__spiel.welt.zaehler.gruppe.position.toArray().map((v) => v.toFixed(1)).join(',')));

  // Der Aufstieg
  await geh(-14.6, -19.4);
  console.log('Felspfad:', await text('#handlung'));
  await shot('pfadfuss');
  await p.click('#handlung');
  for (const [t, n] of [[2.5, 'a1'], [4, 'a2'], [4, 'a3'], [4, 'a4'], [5, 'a5'], [5, 'a6'], [4, 'a7']]) { await vor(t); await shot('aufstieg-' + n); }
  await vor(3); await p.waitForTimeout(500);
  console.log('Karte:', (await text('#tafelInhalt')).slice(0, 500));
  await shot('karte');
  await p.click('#tafel button.haupt');
  await vor(2);
  console.log('Nach dem Aufstieg:', await lage(), '|', await text('#hinweis'));
  await shot('danach');
  console.log('Gebiet:', JSON.stringify(await p.evaluate(() => window.__spiel.gebiet())));
  await zumZaehler(); await gespraech('Nach dem Abschluss');

  // Zu Fuss hinunter in den Wald
  await geh(0.5, 30.4);
  console.log('Sattel:', await text('#handlung'));
  await p.click('#handlung');
  await p.waitForTimeout(1900); await vor(3); await p.waitForTimeout(300);
  console.log('Im Wald:', await lage(), '|', await text('#hinweis'));
  await shot('wald');

  // Neu laden: Wo steht man?
  await p.reload();
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  console.log('Neu geladen:', await lage(), '|', (await text('#tafelInhalt')).slice(0, 140));
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
