// Spielt die Windebene durch: vom Spiegelsee hinauf, Gespräche mit dem Kind, Meditation mit Gedrückthalten,
// Wecken, Drachen, Aufstieg über den Pass, zu Fuss hinunter zum See, Neuladen. usage: node windlauf.cjs <name> <w> <h> <q>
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
  const stand = { licht: 500, sitzungen: 36, minuten: 180, letzterTag: '', ton: false, test: false, stufe: 'spiegelsee',
    gebiete: {
      nebeltal: { ...gebiet(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4), sitzungen: 12, minuten: 60 },
      fluesterwald: { ...gebiet(['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter', 'stufen'], true, 4), sitzungen: 12, minuten: 60 },
      spiegelsee: { ...gebiet(['windstille', 'wasser', 'schilf', 'seerosen', 'libellen', 'trittsteine', 'weide', 'spiegel', 'felspfad'], true, 4), sitzungen: 12, minuten: 60 },
    } };
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  let nr = 0;
  const shot = async (n) => { await bilder(); await p.screenshot({ path: `${aus}/${name}-${String(nr++).padStart(2, '0')}-${n}.png` }); };
  const vor = (s) => p.evaluate((s) => window.__spiel.vor(s), s);
  const geh = async (x, z) => { await p.evaluate(([x, z]) => { const g = window.__spiel, s = g.spieler; s.x = x; s.z = z; s.ziel = null; s.y = g.welt.bodenHoehe(x, z); g.vor(1.5); }, [x, z]); await bilder(); };
  const text = async (sel) => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ').trim();
  const lage = () => p.evaluate(() => { const g = window.__spiel, s = g.spieler; return `stufe=${g.inhalt().id} zustand=${g.zustand()} spieler=${s.x.toFixed(1)},${s.z.toFixed(1)} dreh=${s.dreh.toFixed(2)} licht=${g.stand().licht}`; });
  const kindOrt = () => p.evaluate(() => { const q = window.__spiel.welt.begegnung.position; return [q.x, q.z]; });
  const zumKind = async () => {
    const [x, z] = await kindOrt();
    await geh(x + 1.2, z + 1.0);
    // Rennt es noch im Kreis, kommt es zu einem gerannt
    await vor(1.5);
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
  // Oben auf dem Felspfad am Spiegelsee: hinauf zur Windebene
  const oben = await p.evaluate(() => { const u = window.__spiel.welt.uebergaenge.find((u) => u.ziel === 'windebene'); return u ? [u.x, u.z] : null; });
  console.log('Übergang am See:', JSON.stringify(oben));
  await geh(oben[0], oben[1]);
  console.log('Oben am See:', await text('#handlung'));
  await p.click('#handlung');
  await p.waitForTimeout(1900); await vor(3); await p.waitForTimeout(300);
  console.log('Angekommen:', await lage(), '| Hinweis:', await text('#hinweis'));
  await shot('ankunft');

  // Das Kind rennt im Kreis. Erstes Gespräch
  await zumKind();
  await shot('kind-kommt');
  await gespraech('Gespräch 1');
  await vor(3);
  await shot('kind-rennt');
  await zumKind();
  await gespraech('Zu früh');

  // Meditation im Windschatten. Eine Weile gedrückt halten: Der Wind teilt sich.
  await geh(-12.5, 26);
  console.log('Ort:', await text('#handlung'));
  await p.click('#handlung');
  console.log('Tafel:', (await text('#tafelInhalt')).slice(0, 420));
  await p.click('[data-a=d10]').catch(() => {});
  await p.click('[data-a=los]');
  await vor(4);
  await shot('meditation-offen');
  if (!mob) {
    await p.keyboard.down('Space');
    await vor(4);
    await shot('meditation-halten');
    console.log('Stille beim Halten:', await p.evaluate(() => { const v = window.__spiel.welt; return JSON.stringify({ wind: v.windAn(window.__spiel.spieler.x, window.__spiel.spieler.z).toFixed(2) }); }));
    await p.keyboard.up('Space');
  }
  for (let i = 0; i < 12; i++) {
    await vor(10);
    if ((await p.evaluate(() => window.__spiel.zustand())) !== 'meditation') break;
  }
  await p.waitForTimeout(300);
  console.log('Nach Meditation:', await lage(), '|', (await text('#tafelInhalt')).slice(0, 260));
  await tafelZu();
  await p.evaluate(() => { window.__spiel.gebiet().sitzungen = 3; });

  // Gespräche 2 und 3: Danach steht das Kind still im Wind
  await zumKind(); await gespraech('Gespräch 2');
  await zumKind(); await gespraech('Gespräch 3');
  await vor(4);

  // Alles wecken
  for (const id of ['windschatten', 'graeser', 'wimpel', 'windraeder', 'schafgarbe', 'steinmaennchen', 'wolkenluecke', 'drachen', 'pass']) {
    const pt = await p.evaluate((id) => { const w = window.__spiel.inhalt().weckbar.find((w) => w.id === id); return w.stehen || [w.x, w.z]; }, id);
    await geh(pt[0], pt[1]);
    const t = await text('#handlung');
    const matt = await p.evaluate(() => document.getElementById('handlung').classList.contains('matt'));
    if (id === 'pass') { console.log('Pass vor dem letzten Gespräch:', t, matt ? '(matt)' : ''); await p.click('#handlung'); console.log('  ', await text('#hinweis')); break; }
    await p.click('#handlung');
    await vor(9);
    console.log('Wecken', id, '|', t, matt ? '(matt)' : '', '|', await text('#hinweis'));
    if (['windschatten', 'graeser', 'wimpel', 'windraeder', 'wolkenluecke', 'drachen'].includes(id)) await shot('weck-' + id);
  }

  // Viertes Gespräch: Das Kind holt den Drachen und wartet am Fuss des Passes
  await zumKind(); await gespraech('Gespräch 4');
  await vor(30);
  console.log('Kind:', (await kindOrt()).map((v) => v.toFixed(1)).join(','));

  // Der Aufstieg über den Pass
  const fuss = await p.evaluate(() => { const w = window.__spiel.inhalt().weckbar.find((w) => w.id === 'pass'); return w.stehen; });
  await geh(fuss[0], fuss[1]);
  console.log('Pass:', await text('#handlung'));
  await shot('passfuss');
  await p.click('#handlung');
  for (const [t, n] of [[2.5, 'a1'], [3, 'a2'], [3, 'a3'], [4, 'a4'], [4, 'a5'], [5, 'a6'], [4, 'a7']]) { await vor(t); await shot('aufstieg-' + n); }
  await vor(3); await p.waitForTimeout(500);
  console.log('Karte:', (await text('#tafelInhalt')).slice(0, 500));
  await shot('karte');
  await p.click('#tafel button.haupt');
  await vor(2);
  console.log('Nach dem Aufstieg:', await lage(), '|', await text('#hinweis'));
  await shot('danach');
  console.log('Gebiet:', JSON.stringify(await p.evaluate(() => window.__spiel.gebiet())));
  await zumKind(); await gespraech('Nach dem Abschluss');
  console.log('Pass begehbar:', await p.evaluate(() => { const w = window.__spiel.welt; return [[1.6, -34], [2.6, -42], [4, -48]].map(([x, z]) => (w.begehbar(x, z) ? 1 : 0)).join(''); }));

  // Zu Fuss hinunter zum See
  const runter = await p.evaluate(() => { const u = window.__spiel.welt.uebergaenge[0]; return [u.x, u.z]; });
  await geh(runter[0], runter[1]);
  console.log('Südrand:', await text('#handlung'));
  await p.click('#handlung');
  await p.waitForTimeout(1900); await vor(3); await p.waitForTimeout(300);
  console.log('Am See:', await lage(), '|', await text('#hinweis'));
  await shot('see');

  // Neu laden: Wo steht man?
  await p.reload();
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  await bilder();
  console.log('Neu geladen:', await lage(), '|', (await text('#tafelInhalt')).slice(0, 140));
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
