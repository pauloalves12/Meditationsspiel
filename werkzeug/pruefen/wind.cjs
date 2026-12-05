// Bilder von der Windebene. usage: node wind.cjs <name> <w> <h> <q> <geweckt: a,b,c | alle | -> <gespraech> <fertig 0|1> "x,z,winkel,neigung,abstand;..."
// Ein Eintrag «start» zeigt das Startbild. «k:x,y,z,bx,by,bz» stellt die Kamera fest. «m:i» setzt sich an Ort i (offene Augen).
// Die Bilder landen in AUS (Umgebungsvariable) oder neben diesem Skript.
const { chromium } = require('playwright');
const SEE = ['windstille', 'wasser', 'schilf', 'seerosen', 'libellen', 'trittsteine', 'weide', 'spiegel', 'felspfad'];
const WIND = ['windschatten', 'graeser', 'wimpel', 'windraeder', 'schafgarbe', 'steinmaennchen', 'wolkenluecke', 'drachen', 'pass'];
const WALD = ['kronen', 'voegel', 'moos', 'strahlen', 'farn', 'klang', 'pilze', 'steg', 'mutter', 'stufen'];
const aus = process.env.AUS || __dirname;
(async () => {
  const [name, w, h, q, geweckt, gespraech, fertig, pts] = process.argv.slice(2);
  const g = geweckt === 'alle' ? WIND : geweckt === '-' ? [] : geweckt.split(',');
  const gebiet = (gew, f, n) => ({ geweckt: gew, lektionen: [], gespraech: n, blumen: [], ort: [1, 1, 1], fertig: f, sitzungen: 3, minuten: 20 });
  const stand = {
    licht: 200, sitzungen: 10, minuten: 50, letzterTag: '', ton: false, test: false, stufe: 'windebene',
    gebiete: {
      nebeltal: gebiet(['quelle', 'bach', 'wiese', 'laternen', 'baum', 'bruecke', 'hain', 'faehre'], true, 4),
      fluesterwald: gebiet(WALD, true, 4),
      spiegelsee: gebiet(SEE, true, 4),
      windebene: gebiet(g, fertig === '1', +gespraech),
    },
  };
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 600, isMobile: +w < 600 });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 600)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await p.addInitScript((s) => { if (!sessionStorage.getItem('x')) { localStorage.setItem('der-stille-weg-v2', s); sessionStorage.setItem('x', '1'); } }, JSON.stringify(stand));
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
    } else if (pt.startsWith('k:')) {
      if (await p.isVisible('#beginnen')) await p.click('#beginnen');
      await p.evaluate((v) => { window.__spiel.kameraFest(v); window.__spiel.vor(0.5); }, pt.slice(2).split(',').map(Number));
    } else if (pt.startsWith('h:')) {
      // Während der Meditation so viele Sekunden gedrückt halten (Leertaste), Bild noch im Halten
      const sek = +pt.slice(2);
      await p.keyboard.down('Space');
      await p.evaluate((s) => window.__spiel.vor(s), sek);
      await bilder();
      await p.screenshot({ path: `${aus}/${name}-${i++}.png` });
      await p.keyboard.up('Space');
      continue;
    } else if (pt.startsWith('m:')) {
      if (await p.isVisible('#beginnen')) await p.click('#beginnen');
      const o = +pt.slice(2);
      await p.evaluate(async (o) => {
        const g = window.__spiel, an = (id) => !document.getElementById(id).classList.contains('aus');
        const klick = (sel) => document.querySelector(sel)?.click();
        g.kameraFest(null);
        // Eine laufende Meditation beenden und die Tafeln danach schliessen
        if (an('beenden')) { klick('#beenden'); g.vor(6); }
        for (let k = 0; k < 6 && an('tafel'); k++) {
          const a = [...document.querySelectorAll('#tafel [data-a]')].map((e) => e.dataset.a);
          klick(`#tafel [data-a=${a.includes('zu') ? 'zu' : a[a.length - 1]}]`);
          g.vor(0.3);
        }
        const ort = g.inhalt().orte[o];
        g.spieler.x = ort.x; g.spieler.z = ort.z; g.spieler.y = g.welt.bodenHoehe(ort.x, ort.z);
        g.vor(1);
        klick('#handlung');
        klick('[data-a="d10"]');
        klick('[data-a="los"]');
        g.vor(8);
      }, o);
    } else {
      if (await p.isVisible('#beginnen')) await p.click('#beginnen');
      await p.evaluate(() => window.__spiel.kameraFest(null));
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
    await bilder();
    await p.evaluate(() => { const h = document.getElementById('hinweis'); if (h) h.classList.add('aus'); });
    await p.screenshot({ path: `${aus}/${name}-${i++}.png` });
  }
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
