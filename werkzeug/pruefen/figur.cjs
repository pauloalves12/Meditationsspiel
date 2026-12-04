// Nahaufnahmen der Figuren. usage: node figur.cjs <name> <q> <wer: w|f> "haltung;haltung..."  haltung = schritt,sitz,bank (Wanderfigur) oder geht,stakt (Fährfrau)
const { chromium } = require('playwright');
(async () => {
  const [name, q, wer, hs] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 520 } });
  const errs = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 900)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await p.addInitScript((s) => localStorage.setItem('der-stille-weg-v1', s), require('fs').readFileSync(__dirname + '/wach.json', 'utf8'));
  await p.goto('http://127.0.0.1:5173/?schnell&q=' + q);
  await p.waitForFunction(() => window.__spiel, null, { timeout: 120000 });
  const bilder = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  await bilder();
  await p.click('#beginnen');
  await p.addStyleTag({ content: '#kopf, #hinweis, #handlung { display: none !important; }' });
  // Wanderfigur auf den Weg stellen, Blick nach Süden (zur Kamera hin)
  const ort = wer === 'w' ? [3.2, -9.5] : null;
  const mitte = await p.evaluate(([ort, wer]) => {
    const g = window.__spiel, s = g.spieler;
    if (wer === 'w') { s.x = ort[0]; s.z = ort[1]; s.ziel = null; s.dreh = 0.5; g.vor(2); s.dreh = 0.5; g.vor(0.1); return [s.x, s.y, s.z, 0.5]; }
    s.x = 2; s.z = -20; s.ziel = null; g.vor(2);
    const f = g.welt.faehrfrau.gruppe; return [f.position.x, f.position.y, f.position.z, f.rotation.y];
  }, [ort, wer]);
  const [mx, my, mz, dreh] = mitte;
  let n = 0;
  for (const h of hs.split(';')) {
    const w = h.split(',').map(Number);
    await p.evaluate(([wer, w]) => { const g = window.__spiel; if (wer === 'w') g.haltung(w); else g.frau(!!w[0], !!w[1]); }, [wer, w]);
    const hoch = wer === "w" ? 0.8 : 1.05, weit = wer === "w" ? 2.5 : 3.4;
    // vier Blickwinkel: vorn, schräg vorn, Seite, schräg hinten, zu einem Bild nebeneinander
    const winkel = [0, 0.8, 1.75, 2.75];
    for (let k = 0; k < winkel.length; k++) {
      const a = dreh + winkel[k];
      await p.evaluate(([v, wer]) => { const g = window.__spiel; g.kameraFest(v); g.vor(wer === 'w' ? 0.05 : 0.6); }, [[mx + Math.sin(a) * weit, my + hoch + 0.75, mz + Math.cos(a) * weit, mx, my + hoch, mz], wer]);
      await bilder();
      await p.screenshot({ path: __dirname + `/${name}-${n}-${k}.png`, clip: { x: 360, y: 20, width: 480, height: 480 } });
    }
    n++;
  }
  console.log([...new Set(errs)].slice(0, 12).join('\n') || 'keine Fehler');
  await b.close();
})();
