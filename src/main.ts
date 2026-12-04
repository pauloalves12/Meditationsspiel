// Der stille Weg – Stufe 1: Das Nebeltal.
// Ablauf des Spiels: Wandern, Meditieren, Licht ausgeben, Begegnung, Abschluss.

import * as THREE from 'three';
import { Welt, hoehe, begehbar, WASSER_Y } from './world';
import { Klang } from './audio';
import { laden, speichern, loeschen, type Spielstand } from './save';
import {
  WECKBAR, ORTE, DAUERN, UEBUNGEN, LEKTIONEN, GESPRAECHE, FUELLSAETZE, NACHFRAGE, RAENGE,
  lichtFuer, type Weckbar, type Uebung,
} from './content';

THREE.ColorManagement.enabled = false;

const param = new URLSearchParams(location.search);
const SCHNELL = param.has('schnell'); // schaltet den Testmodus über die Adresse ein
/** Im Testmodus dauert eine Minute zwei Sekunden. */
const testmodus = () => SCHNELL || stand.test;
const sekProMin = () => (testmodus() ? 2 : 60);
const mobil = matchMedia('(pointer: coarse)').matches || innerWidth < 700;

// ---------- Grundgerüst ----------

const canvas = document.getElementById('buehne') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobil ? 1.75 : 2));
const kamera = new THREE.PerspectiveCamera(50, 1, 0.3, 900);

const welt = new Welt(mobil);
const klang = new Klang();
let stand: Spielstand = laden();

const figur = welt.baueWanderfigur();
const spieler = { x: 0, z: 31, ziel: null as null | { x: number; z: number }, dreh: Math.PI, schritt: 0, sitz: 0 };

type Zustand = 'start' | 'frei' | 'tafel' | 'meditation' | 'rueckkehr' | 'finale';
let zustand: Zustand = 'start';

// Wo man stehen muss, um etwas zu wecken
const PUNKT: Record<string, [number, number]> = { baum: [-19.4, -22.2], faehre: [9.2, -35] };
const punkt = (w: Weckbar): [number, number] => PUNKT[w.id] ?? [w.x, w.z];

function groesse(): void {
  renderer.setSize(innerWidth, innerHeight, false);
  kamera.aspect = innerWidth / innerHeight;
  kamera.fov = kamera.aspect < 0.8 ? 62 : 50;
  kamera.updateProjectionMatrix();
}
addEventListener('resize', groesse);
groesse();

// ---------- Oberfläche ----------

const $ = (id: string) => document.getElementById(id)!;
const zeige = (el: HTMLElement, an: boolean): void => void el.classList.toggle('aus', !an);
const kopf = $('kopf'), handlung = $('handlung') as HTMLButtonElement, hinweisEl = $('hinweis');
const anleitung = $('anleitung'), beenden = $('beenden'), tafelEl = $('tafel'), tafelInhalt = $('tafelInhalt');
const dunkel = $('dunkel'), lichtZahl = $('lichtZahl'), lichtKnopf = $('licht'), tonKnopf = $('tonKnopf');

let hinweisTimer = 0;
function hinweis(text: string, sekunden = 6): void {
  hinweisEl.textContent = text;
  zeige(hinweisEl, true);
  clearTimeout(hinweisTimer);
  hinweisTimer = window.setTimeout(() => zeige(hinweisEl, false), sekunden * 1000);
}

function zeigeLicht(puls = false): void {
  lichtZahl.textContent = String(stand.licht);
  if (puls) {
    lichtKnopf.classList.remove('puls');
    void lichtKnopf.offsetWidth;
    lichtKnopf.classList.add('puls');
  }
}

/** Zeigt eine Tafel. Knöpfe mit data-a rufen die passende Handlung auf. */
function tafel(html: string, handlungen: Record<string, (el: HTMLElement) => void> = {}, unten = false): void {
  tafelEl.classList.toggle('unten', unten);
  zustand = 'tafel';
  spieler.ziel = null;
  tafelInhalt.innerHTML = html;
  tafelInhalt.scrollTop = 0;
  zeige(tafelEl, true);
  zeige(handlung, false);
  zeige(hinweisEl, false);
  tafelInhalt.querySelectorAll<HTMLElement>('[data-a]').forEach((el) => {
    el.addEventListener('click', () => handlungen[el.dataset.a!]?.(el));
  });
}

function schliesseTafel(): void {
  zeige(tafelEl, false);
  zustand = 'frei';
}

// ---------- Spielstand anwenden ----------

const ortRadius = (n: number) => (n > 0 ? 7 + 2.2 * Math.min(n, 7) : 5);
const globalWert = () => (stand.fertig ? 1 : stand.geweckt.length / WECKBAR.length);

function wendeAn(sofort: boolean): void {
  for (const id of stand.geweckt) {
    welt.setzeGeweckt(id, sofort);
    klang.schicht(id, WECKBAR.findIndex((w) => w.id === id), true);
  }
  stand.ort.forEach((n, i) => welt.setzeOrt(i, ortRadius(n), n > 0 ? 1 : 0, sofort));
  welt.setzeGlobal(globalWert(), sofort);
  zeigeRang();
  zeigeLicht();
}

function zeigeRang(): void {
  const n = stand.geweckt.length;
  figur.funke.scale.setScalar(stand.fertig ? 2.8 : 1.4 + n * 0.1);
  figur.umhang.uniforms.uFarbe.value.set(stand.fertig ? '#c5583e' : '#8f919b');
  if (stand.fertig) {
    welt.faehre.position.z = -104.6;
    welt.faehrfrau.position.set(9.9, WASSER_Y + 0.45, -104);
  }
}

for (const b of stand.blumen) welt.blumeDazu(b[0], b[1], b[2], false);
wendeAn(true);

// ---------- Start ----------

const hatFortschritt = stand.sitzungen > 0 || stand.gespraech > 0;
if (hatFortschritt) {
  $('startText').textContent = stand.fertig
    ? 'Das Nebeltal ist erwacht. Du kannst jederzeit hierher zurückkehren und dich setzen.'
    : 'Willkommen zurück. Das Tal hat auf dich gewartet.';
  $('beginnen').textContent = 'Weitergehen';
  zeige($('neu'), true);
}

const testKnopf = $('testKnopf'), testMarke = $('testMarke');
function zeigeTest(): void {
  testKnopf.textContent = stand.test ? 'Testmodus ist an: 1 Minute dauert 2 Sekunden. Ausschalten' : 'Testmodus einschalten';
  zeige(testMarke, testmodus() && zustand !== 'start');
}
testKnopf.addEventListener('click', () => {
  stand.test = !stand.test;
  speichern(stand);
  zeigeTest();
});

zeigeTest();

let neuBestaetigt = false;
$('neu').addEventListener('click', () => {
  if (!neuBestaetigt) {
    neuBestaetigt = true;
    $('neu').textContent = 'Wirklich alles löschen? Dann tippe noch einmal.';
    return;
  }
  loeschen();
  location.reload();
});

$('beginnen').addEventListener('click', () => {
  klang.start(stand.ton);
  for (const id of stand.geweckt) klang.schicht(id, WECKBAR.findIndex((w) => w.id === id), true);
  tonKnopf.classList.toggle('stumm', !stand.ton);
  zeige($('start'), false);
  zeige(kopf, true);
  zustand = 'frei';
  zeigeTest();
  const heute = new Date().toDateString();
  if (!hatFortschritt) {
    hinweis(mobil ? 'Tippe auf den Boden, um zu gehen. Folge dem Weg zur Lichtsäule.' : 'Klicke auf den Boden oder nutze die Pfeiltasten, um zu gehen. Folge dem Weg zur Lichtsäule.', 10);
  } else if (stand.letzterTag && stand.letzterTag !== heute) {
    hinweis('Schön, dass du wieder da bist.', 6);
  }
});

tonKnopf.addEventListener('click', () => {
  stand.ton = !stand.ton;
  klang.setzeTon(stand.ton);
  tonKnopf.classList.toggle('stumm', !stand.ton);
  speichern(stand);
});

// ---------- Wegbuch ----------

function zeigeWegbuch(): void {
  if (zustand !== 'frei') return;
  const seiten = LEKTIONEN.map((l, i) =>
    stand.lektionen.includes(i)
      ? `<div class="lektion"><b>${l.satz}</b><span>Für den Alltag: ${l.alltag}</span></div>`
      : `<div class="lektion offen">Noch nicht gefunden · ${l.quelle}</div>`,
  ).join('');
  tafel(
    `<p class="klein">Wegbuch · ${RAENGE[stand.fertig ? 1 : 0]}</p>
     <h2>Das Nebeltal</h2>
     <div class="werte">
       <div>${stand.sitzungen}<small>Meditationen</small></div>
       <div>${Math.round(stand.minuten)}<small>Minuten Stille</small></div>
       <div>${stand.geweckt.length}/${WECKBAR.length}<small>geweckt</small></div>
     </div>
     ${seiten}
     <div class="fuss"><span></span><button class="haupt" data-a="zu">Schliessen</button></div>`,
    { zu: schliesseTafel },
  );
}
$('wegbuchKnopf').addEventListener('click', zeigeWegbuch);
lichtKnopf.addEventListener('click', () => {
  if (zustand === 'frei') hinweis('Licht bekommst du für jede Minute in Stille. Gib es bei den schwebenden Lichtern aus, um das Tal zu wecken.', 7);
});

function neueLektion(i: number): string {
  if (stand.lektionen.includes(i)) return '';
  stand.lektionen.push(i);
  const l = LEKTIONEN[i];
  return `<div class="lektion"><p class="klein">Neue Seite im Wegbuch</p><b>${l.satz}</b><span>Für den Alltag: ${l.alltag}</span></div>`;
}

// ---------- Handlungen in der Welt ----------

type Nah =
  | { typ: 'ort'; i: number }
  | { typ: 'faehrfrau' }
  | { typ: 'wecken'; w: Weckbar; grund: string | null };
let nah: Nah | null = null;

const andereWach = () => WECKBAR.filter((w) => w.id !== 'faehre').every((w) => stand.geweckt.includes(w.id));

function sperrgrund(w: Weckbar): string | null {
  if (w.id === 'faehre') {
    if (!andereWach()) return 'Die Fähre schläft noch tief. Wecke zuerst alles andere im Tal.';
    if (stand.gespraech < GESPRAECHE.length) return 'Die Fähre gehört der Fährfrau. Sprich zuerst mit ihr.';
  }
  if (w.braucht && !stand.geweckt.includes(w.braucht)) {
    const v = WECKBAR.find((x) => x.id === w.braucht)!;
    return `${w.name} kann erst erwachen, wenn ${v.name.replace(/^D/, 'd')} wach ist.`;
  }
  if (stand.licht < w.kosten) return `Dir fehlen noch ${w.kosten - stand.licht} Licht. Setz dich an einen Ort der Stille.`;
  return null;
}

function findeNah(): Nah | null {
  let best: Nah | null = null, bd = Infinity;
  const pruefe = (x: number, z: number, r: number, n: Nah) => {
    const d = Math.hypot(spieler.x - x, spieler.z - z);
    if (d < r && d < bd) {
      bd = d;
      best = n;
    }
  };
  ORTE.forEach((o, i) => pruefe(o.x, o.z, 2.8, { typ: 'ort', i }));
  if (!stand.fertig) pruefe(welt.faehrfrau.position.x, welt.faehrfrau.position.z, 3, { typ: 'faehrfrau' });
  for (const w of WECKBAR) {
    if (stand.geweckt.includes(w.id)) continue;
    const [x, z] = punkt(w);
    pruefe(x, z, 3.2, { typ: 'wecken', w, grund: sperrgrund(w) });
  }
  return best;
}

function zeigeHandlung(): void {
  const n = (nah = findeNah());
  if (!n) return zeige(handlung, false);
  let text = '', matt = false;
  if (n.typ === 'ort') text = `Hinsetzen · ${ORTE[n.i].name}`;
  else if (n.typ === 'faehrfrau') text = 'Mit der Fährfrau sprechen';
  else {
    text = `${n.w.akk} wecken · ${n.w.kosten} Licht`;
    matt = n.grund !== null;
  }
  if (handlung.textContent !== text) handlung.textContent = text;
  handlung.classList.toggle('matt', matt);
  zeige(handlung, true);
}

handlung.addEventListener('click', () => {
  if (zustand !== 'frei' || !nah) return;
  if (nah.typ === 'ort') waehleMeditation(nah.i);
  else if (nah.typ === 'faehrfrau') sprich();
  else if (nah.grund) hinweis(nah.grund, 6);
  else wecke(nah.w);
});

function wecke(w: Weckbar): void {
  stand.licht -= w.kosten;
  stand.geweckt.push(w.id);
  welt.setzeGeweckt(w.id);
  welt.setzeGlobal(globalWert());
  klang.klingen(1 + stand.geweckt.length * 0.03);
  klang.schicht(w.id, WECKBAR.indexOf(w));
  zeigeLicht(true);
  zeigeRang();
  speichern(stand);
  if (w.id === 'faehre') return starteFinale();
  hinweis(w.geweckt, 6);
  if (andereWach() && stand.gespraech < GESPRAECHE.length) {
    setTimeout(() => hinweis('Das ganze Tal ist wach. Die Fährfrau am Steg möchte mit dir sprechen.', 8), 6500);
  }
}

// ---------- Begegnung ----------

function sprich(): void {
  const i = stand.gespraech;
  const bereit = [true, stand.sitzungen >= 1, stand.sitzungen >= 3, andereWach()][i];
  if (i >= GESPRAECHE.length || !bereit) {
    let satz = FUELLSAETZE[(stand.sitzungen + stand.geweckt.length) % FUELLSAETZE.length];
    if (i === 3) satz = 'Das Tal ist noch nicht ganz wach. Wenn überall Licht ist, reden wir über die Überfahrt.';
    if (i >= GESPRAECHE.length) satz = 'Ich bin bereit. Wecke die Fähre, sie liegt gleich dort am Steg.';
    tafel(`<p class="sprecher">Die Fährfrau</p><p class="zitat">«${satz}»</p><div class="fuss"><span></span><button class="haupt" data-a="zu">Weiter</button></div>`, { zu: schliesseTafel }, true);
    return;
  }
  const g = GESPRAECHE[i];
  let zeile = 0;
  const zeigeZeile = () => {
    if (zeile < g.zeilen.length) {
      tafel(`<p class="sprecher">Die Fährfrau</p><p class="zitat">«${g.zeilen[zeile]}»</p><div class="fuss"><span></span><button class="haupt" data-a="w">Weiter</button></div>`, {
        w: () => {
          zeile++;
          zeigeZeile();
        },
      }, true);
    } else {
      const wahl = g.antworten.map((a, k) => `<button data-a="a${k}">${a.text}</button>`).join('');
      const h: Record<string, () => void> = {};
      g.antworten.forEach((a, k) => (h[`a${k}`] = () => antworte(a.erwiderung)));
      tafel(`<p class="sprecher">Du antwortest</p><div class="wahl spalte">${wahl}</div>`, h, true);
    }
  };
  const antworte = (erwiderung: string) => {
    stand.gespraech = i + 1;
    const seite = g.lektion !== undefined ? neueLektion(g.lektion) : '';
    speichern(stand);
    tafel(`<p class="sprecher">Die Fährfrau</p><p class="zitat">«${erwiderung}»</p>${seite}<div class="fuss"><span></span><button class="haupt" data-a="zu">Weiter</button></div>`, { zu: schliesseTafel }, true);
  };
  zeigeZeile();
}

// ---------- Meditation ----------

interface Meditation {
  ort: number;
  minuten: number;
  zu: boolean;
  start: number;
  dauer: number;
  uebung: Uebung;
  zeile: number;
  atem: number;
  steigt: boolean;
  gedrueckt: boolean;
  letzteEingabe: number;
  letzteBlume: number;
  blumen: number;
  fertig: boolean;
}
let med: Meditation | null = null;
let wahlMinuten = DAUERN[0], wahlZu = false;
let wachSperre: any = null;

function waehleMeditation(ort: number): void {
  const uebung = UEBUNGEN[stand.sitzungen % UEBUNGEN.length];
  const zeichne = () => {
    const dauern = DAUERN.map((d) => `<button data-a="d${d}" class="${d === wahlMinuten ? 'gewaehlt' : ''}">${d} Minuten</button>`).join('');
    const h: Record<string, () => void> = {
      los: () => starteMeditation(ort, uebung),
      zu: schliesseTafel,
      offen: () => {
        wahlZu = false;
        zeichne();
      },
      geschlossen: () => {
        wahlZu = true;
        zeichne();
      },
    };
    DAUERN.forEach((d) => (h[`d${d}`] = () => {
      wahlMinuten = d;
      zeichne();
    }));
    tafel(
      `<p class="klein">${ORTE[ort].name}</p>
       <h2>${uebung.titel}</h2>
       <p>${uebung.einleitung}</p>
       <div class="wahl">${dauern}</div>
       <div class="wahl spalte">
         <button data-a="offen" class="${wahlZu ? '' : 'gewaehlt'}">Mit offenen Augen<small>Die Welt atmet mit. Halte beim Einatmen gedrückt, lass beim Ausatmen los. Oder schau einfach zu.</small></button>
         <button data-a="geschlossen" class="${wahlZu ? 'gewaehlt' : ''}">Mit geschlossenen Augen<small>Der Bildschirm wird dunkel. Ein Gong holt dich zurück.</small></button>
       </div>
       <div class="fuss"><button class="text" data-a="zu">Noch nicht</button><button class="haupt" data-a="los">Beginnen</button></div>`,
      h,
    );
  };
  zeichne();
}

function starteMeditation(ort: number, uebung: Uebung): void {
  zeige(tafelEl, false);
  zeige(kopf, false);
  zeige(handlung, false);
  zeige(hinweisEl, false);
  zustand = 'meditation';
  spieler.x = ORTE[ort].x;
  spieler.z = ORTE[ort].z;
  spieler.ziel = null;
  med = {
    ort, minuten: wahlMinuten, zu: wahlZu, start: performance.now(), dauer: wahlMinuten * sekProMin(), uebung,
    zeile: -2, atem: 0, steigt: true, gedrueckt: false, letzteEingabe: -1e9, letzteBlume: 0, blumen: 0, fertig: false,
  };
  if (stand.ort[ort] === 0) welt.setzeOrt(ort, 5, 1);
  klang.gong();
  klang.ruhe(0.45);
  zeige(beenden, true);
  if (med.zu) {
    anleitung.textContent = 'Schliesse die Augen. Der Gong holt dich zurück.';
    zeige(anleitung, true);
    dunkel.classList.add('an');
    setTimeout(() => med?.zu && zeige(anleitung, false), 7000);
  }
  try {
    (navigator as any).wakeLock?.request('screen').then((s: any) => (wachSperre = s)).catch(() => {});
  } catch {
    /* nicht verfügbar */
  }
}

function atemAuto(t: number): number {
  const p = t % 10;
  return p < 4 ? 0.5 - 0.5 * Math.cos((Math.PI * p) / 4) : 0.5 + 0.5 * Math.cos((Math.PI * (p - 4)) / 6);
}

function taktMeditation(dt: number, jetzt: number): void {
  const m = med!;
  const vergangen = (jetzt - m.start) / 1000;
  if (vergangen >= m.dauer) return beendeMeditation(true);

  // Atem: selbst geführt, wenn man drückt, sonst ruhiger Takt
  const vorher = m.atem;
  if (m.gedrueckt) m.atem = Math.min(1, m.atem + dt / 4);
  else if (jetzt - m.letzteEingabe < 14000) m.atem = Math.max(0, m.atem - dt / 6);
  else m.atem += (atemAuto(vergangen) - m.atem) * Math.min(1, dt * 2.5);
  const steigt = m.atem > vorher + 1e-5 ? true : m.atem < vorher - 1e-5 ? false : m.steigt;
  if (m.steigt && !steigt && m.atem > 0.45 && vergangen - m.letzteBlume > 4) {
    m.letzteBlume = vergangen;
    lasseWachsen(m);
  }
  m.steigt = steigt;

  // Anleitung
  if (!m.zu) {
    const anzahl = Math.min(m.uebung.zeilen.length, 3 + m.minuten);
    const abstand = (m.dauer * 0.92) / anzahl;
    const rel = vergangen - m.dauer * 0.03;
    const i = Math.floor(rel / abstand);
    const sichtbar = rel >= 0 && i < anzahl && rel - i * abstand < Math.min(18, abstand * 0.62);
    const ziel = sichtbar ? i : -1;
    if (ziel !== m.zeile) {
      m.zeile = ziel;
      if (ziel >= 0) {
        const schritt = (m.uebung.zeilen.length - 1) / Math.max(1, anzahl - 1);
        anleitung.textContent = m.uebung.zeilen[Math.round(ziel * schritt)];
      }
      zeige(anleitung, ziel >= 0);
    }
  }
}

function lasseWachsen(m: Meditation): void {
  const n = stand.blumen.length;
  for (let versuch = 0; versuch < 6; versuch++) {
    const w = (n + versuch) * 2.399963 + m.ort;
    const r = 1.5 + Math.sqrt((n % 90) + versuch) * 0.62;
    const x = ORTE[m.ort].x + Math.cos(w) * r, z = ORTE[m.ort].z + Math.sin(w) * r;
    if (hoehe(x, z) < WASSER_Y + 0.3) continue;
    const farbe = Math.floor(Math.random() * 6);
    if (stand.blumen.length < 400) stand.blumen.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100, farbe]);
    welt.blumeDazu(x, z, farbe, true);
    m.blumen++;
    if (!m.zu) klang.hauch();
    return;
  }
}

beenden.addEventListener('click', () => med && beendeMeditation(false));

let rueckkehr = { t: 0, licht: 0, bonus: 0, minuten: 0, gezaehlt: false };

function beendeMeditation(voll: boolean): void {
  const m = med!;
  if (m.fertig) return;
  m.fertig = true;
  const minuten = voll ? m.minuten : (performance.now() - m.start) / 1000 / sekProMin();
  klang.gong();
  if (m.zu && voll) {
    setTimeout(() => klang.gong(0.8), 2600);
    setTimeout(() => klang.gong(0.6), 5200);
  }
  klang.ruhe(1);
  dunkel.classList.remove('an');
  zeige(anleitung, false);
  zeige(beenden, false);
  wachSperre?.release?.().catch(() => {});
  wachSperre = null;

  if (minuten < 0.5) {
    med = null;
    welt.setzeOrt(m.ort, ortRadius(stand.ort[m.ort]), stand.ort[m.ort] > 0 ? 1 : 0);
    zustand = 'frei';
    zeige(kopf, true);
    hinweis('Du bist kurz gesessen. Auch das ist ein Anfang.', 5);
    return;
  }
  const heute = new Date().toDateString();
  const bonus = stand.letzterTag !== heute && stand.letzterTag !== '' ? 3 : 0;
  const gezaehlt = voll || minuten >= 2;
  const licht = lichtFuer(minuten) + bonus;
  stand.licht += licht;
  stand.minuten += minuten;
  stand.letzterTag = heute;
  if (gezaehlt) {
    stand.sitzungen++;
    stand.ort[m.ort]++;
  }
  welt.setzeOrt(m.ort, ortRadius(Math.max(1, stand.ort[m.ort])), 1);
  speichern(stand);
  rueckkehr = { t: 0, licht, bonus, minuten, gezaehlt };
  zustand = 'rueckkehr';
}

function zeigeErgebnis(): void {
  const r = rueckkehr;
  med = null;
  zeige(kopf, true);
  zeigeLicht(true);
  const min = r.minuten >= 1 ? `${Math.round(r.minuten)} ${Math.round(r.minuten) === 1 ? 'Minute' : 'Minuten'}` : 'Ein Moment';
  const bonus = r.bonus ? ` Drei Licht davon, weil du wiedergekommen bist.` : '';
  const wahl = NACHFRAGE.antworten.map((a, k) => `<button data-a="a${k}">${a.text}</button>`).join('');
  const h: Record<string, () => void> = {};
  NACHFRAGE.antworten.forEach((a, k) => (h[`a${k}`] = () => {
    let seite = '';
    if (r.gezaehlt && stand.sitzungen >= 1) seite += neueLektion(0);
    if (r.gezaehlt && stand.sitzungen >= 3) seite += neueLektion(2);
    speichern(stand);
    const erste = stand.sitzungen === 1 && stand.geweckt.length === 0;
    tafel(`<p class="zitat">${a.erwiderung}</p>${seite}<div class="fuss"><span></span><button class="haupt" data-a="zu">Weiter</button></div>`, {
      zu: () => {
        schliesseTafel();
        if (erste) hinweis('Du trägst jetzt Licht. Geh zu einem schwebenden Licht im Tal und wecke, was dort schläft.', 10);
      },
    });
  }));
  tafel(
    `<p class="klein">${min} in Stille</p>
     <p class="gewinn"><span class="funke"></span>+${r.licht} Licht</p>
     <p>Sieh dich um: Wo du gesessen bist, ist das Tal ein wenig wacher geworden.${bonus}</p>
     <h2>${NACHFRAGE.frage}</h2>
     <div class="wahl spalte">${wahl}</div>`,
    h,
  );
}

// ---------- Abschluss ----------

let finaleT = 0;
function starteFinale(): void {
  zustand = 'finale';
  finaleT = 0;
  zeige(kopf, false);
  zeige(handlung, false);
  zeige(hinweisEl, false);
  welt.setzeGlobal(1);
  setTimeout(() => klang.gong(0.9), 3200);
}

function taktFinale(dt: number): void {
  const vorher = finaleT;
  finaleT += dt;
  const f = welt.faehrfrau, boot = welt.faehre;
  const einsteigen = Math.min(1, finaleT / 3.2);
  const fahrt = Math.min(1, Math.max(0, (finaleT - 3.6) / 15));
  const e = fahrt * fahrt * (3 - 2 * fahrt);
  boot.position.z = -38.6 - e * 66;
  boot.rotation.z = Math.sin(finaleT * 1.3) * 0.02;
  if (einsteigen < 1) {
    const s = einsteigen * einsteigen * (3 - 2 * einsteigen);
    f.position.x = 6.6 + (9.9 - 6.6) * s;
    f.position.z = -32.6 + (-38.0 + 32.6) * s;
    f.position.y = Math.max(hoehe(f.position.x, f.position.z), WASSER_Y + 0.45) + Math.abs(Math.sin(finaleT * 7)) * 0.06;
    f.rotation.y = Math.PI;
  } else {
    f.position.set(9.9, WASSER_Y + 0.45, boot.position.z + 0.6);
  }
  if (vorher < 13 && finaleT >= 13) {
    stand.fertig = true;
    speichern(stand);
    zeigeRang();
    tafel(
      `<p class="klein">Stufe 1 abgeschlossen</p>
       <h2>Die Fähre hat abgelegt</h2>
       <p>Du hast das Nebeltal geweckt, ${Math.round(stand.minuten)} Minuten lang, Atemzug für Atemzug. Die Fährfrau fährt voraus und wartet am anderen Ufer, im Flüsterwald.</p>
       <p>Bisher warst du auf der Suche. Jetzt beginnst du zu lauschen: Dein Umhang trägt Farbe, und dein Licht ist gewachsen.</p>
       <p class="fein">Der Flüsterwald folgt in der nächsten Etappe. Das Nebeltal bleibt offen: Du kannst dich jederzeit wieder hinsetzen.</p>
       <div class="fuss"><span></span><button class="haupt" data-a="zu">Im Tal bleiben</button></div>`,
      {
        zu: () => {
          schliesseTafel();
          zeige(kopf, true);
        },
      },
    );
  }
}

// ---------- Eingabe ----------

const strahl = new THREE.Raycaster();
const tasten = new Set<string>();
let zeigerUnten = false;

function setzeZiel(e: PointerEvent): void {
  const maus = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  strahl.setFromCamera(maus, kamera);
  const treffer = strahl.intersectObject(welt.gelaende, false)[0];
  if (!treffer) return;
  spieler.ziel = { x: treffer.point.x, z: treffer.point.z };
  welt.zielRing.position.set(treffer.point.x, treffer.point.y + 0.1, treffer.point.z);
  (welt.zielRing.material as THREE.MeshBasicMaterial).opacity = 0.9;
}

canvas.addEventListener('pointerdown', (e) => {
  if (zustand === 'meditation' && med) {
    med.gedrueckt = true;
    med.letzteEingabe = performance.now();
    return;
  }
  if (zustand !== 'frei') return;
  zeigerUnten = true;
  canvas.setPointerCapture?.(e.pointerId);
  setzeZiel(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (zeigerUnten && zustand === 'frei') setzeZiel(e);
});
const los = () => {
  zeigerUnten = false;
  if (med) {
    if (med.gedrueckt) med.letzteEingabe = performance.now();
    med.gedrueckt = false;
  }
};
addEventListener('pointerup', los);
addEventListener('pointercancel', los);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('keydown', (e) => {
  if (e.code === 'Space' && zustand === 'meditation' && med) {
    if (!e.repeat) {
      med.gedrueckt = true;
      med.letzteEingabe = performance.now();
    }
    e.preventDefault();
    return;
  }
  if ((e.code === 'Enter' || e.code === 'KeyE') && zustand === 'frei' && nah) handlung.click();
  tasten.add(e.code);
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space') los();
  tasten.delete(e.code);
});
addEventListener('blur', () => tasten.clear());

// ---------- Bewegung und Kamera ----------

function taktSpieler(dt: number): void {
  let dx = 0, dz = 0;
  if (zustand === 'frei') {
    if (tasten.has('ArrowUp') || tasten.has('KeyW')) dz -= 1;
    if (tasten.has('ArrowDown') || tasten.has('KeyS')) dz += 1;
    if (tasten.has('ArrowLeft') || tasten.has('KeyA')) dx -= 1;
    if (tasten.has('ArrowRight') || tasten.has('KeyD')) dx += 1;
    if (dx || dz) spieler.ziel = null;
    else if (spieler.ziel) {
      dx = spieler.ziel.x - spieler.x;
      dz = spieler.ziel.z - spieler.z;
      if (Math.hypot(dx, dz) < 0.2) {
        spieler.ziel = null;
        dx = dz = 0;
      }
    }
  }
  const l = Math.hypot(dx, dz);
  const geht = l > 0;
  if (geht) {
    const v = 4.8 * dt;
    const sx = (dx / l) * v, sz = (dz / l) * v;
    if (begehbar(spieler.x + sx, spieler.z + sz)) {
      spieler.x += sx;
      spieler.z += sz;
    } else if (begehbar(spieler.x + sx, spieler.z)) spieler.x += sx;
    else if (begehbar(spieler.x, spieler.z + sz)) spieler.z += sz;
    else spieler.ziel = null;
    const zielDreh = Math.atan2(dx, dz);
    let d = zielDreh - spieler.dreh;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    spieler.dreh += d * Math.min(1, dt * 9);
    spieler.schritt += dt * 9;
  }
  const sitzt = zustand === 'meditation' || zustand === 'rueckkehr';
  spieler.sitz += ((sitzt ? 1 : 0) - spieler.sitz) * Math.min(1, dt * 2.5);
  const g = figur.gruppe;
  const hupf = geht ? Math.abs(Math.sin(spieler.schritt)) * 0.09 : 0;
  g.position.set(spieler.x, hoehe(spieler.x, spieler.z) + hupf - spieler.sitz * 0.32, spieler.z);
  g.rotation.y = spieler.dreh;
  g.rotation.x = geht ? 0.07 : 0;
  g.scale.set(1 + spieler.sitz * 0.12, 1 - spieler.sitz * 0.16, 1 + spieler.sitz * 0.12);
  const ring = welt.zielRing.material as THREE.MeshBasicMaterial;
  ring.opacity = spieler.ziel ? Math.max(0.35, ring.opacity - dt) : Math.max(0, ring.opacity - dt * 3);
}

const kamOrt = new THREE.Vector3(0, 10, 46), kamBlick = new THREE.Vector3(0, 2, 20);
const zielOrt = new THREE.Vector3(), zielBlick = new THREE.Vector3();

function taktKamera(dt: number, zeit: number): void {
  const hoch = kamera.aspect < 0.8 ? 1.2 : 1;
  const p = figur.gruppe.position;
  let rate = 2.6;
  if (zustand === 'start') {
    zielOrt.set(Math.sin(zeit * 0.05) * 4, 9, 47);
    zielBlick.set(0, 3, 10);
    rate = 0.6;
  } else if (zustand === 'meditation') {
    const w = Math.sin(zeit * 0.04) * 0.55;
    zielOrt.set(p.x + Math.sin(w) * 9.5 * hoch, p.y + 4.4, p.z + Math.cos(w) * 9.5 * hoch);
    zielBlick.set(p.x, p.y + 1.1, p.z);
    rate = 0.5;
  } else if (zustand === 'rueckkehr') {
    zielOrt.set(p.x + 3, p.y + 11.5, p.z + 17 * hoch);
    zielBlick.set(p.x, p.y + 0.5, p.z - 4);
    rate = 0.45;
  } else if (zustand === 'finale' || (zustand === 'tafel' && finaleT > 0 && !stand.fertig)) {
    zielOrt.set(p.x - 3, p.y + 5, p.z + 9 * hoch);
    zielBlick.set(welt.faehre.position.x, 1.5, welt.faehre.position.z);
    rate = 0.7;
  } else {
    zielOrt.set(p.x, p.y + 6.3 * hoch, p.z + 10.6 * hoch);
    zielBlick.set(p.x, p.y + 1.3, p.z - 1.6);
  }
  const k = 1 - Math.exp(-dt * rate);
  kamOrt.lerp(zielOrt, k);
  kamBlick.lerp(zielBlick, k);
  const boden = hoehe(kamOrt.x, kamOrt.z) + 1.2;
  if (kamOrt.y < boden) kamOrt.y = boden;
  kamera.position.copy(kamOrt);
  kamera.lookAt(kamBlick);
}

// ---------- Hauptschleife ----------

const uhr = new THREE.Clock();
let zeit = 0, nahTimer = 0;

function bild(): void {
  requestAnimationFrame(bild);
  const dt = Math.min(0.1, uhr.getDelta());
  zeit += dt;
  const jetzt = performance.now();

  if (zustand === 'meditation' && med) taktMeditation(dt, jetzt);
  if (zustand === 'rueckkehr') {
    rueckkehr.t += dt;
    if (rueckkehr.t > (testmodus() ? 4 : 7.5)) zeigeErgebnis();
  }
  if (zustand === 'finale' || (finaleT > 0 && finaleT < 19)) taktFinale(dt);
  taktSpieler(dt);

  // Atemring und Funke
  const ring = welt.atemRing, rm = ring.material as THREE.MeshBasicMaterial;
  const aktiv = zustand === 'meditation' && med && !med.zu;
  const atem = med ? med.atem : 0.5 + 0.5 * Math.sin(zeit * 0.9);
  rm.opacity += ((aktiv ? 0.22 + 0.4 * atem : 0) - rm.opacity) * Math.min(1, dt * 2);
  ring.position.set(spieler.x, hoehe(spieler.x, spieler.z) + 0.25, spieler.z);
  ring.scale.setScalar(1.4 + 2.6 * (med ? med.atem : 0));
  const basis = stand.fertig ? 2.8 : 1.4 + stand.geweckt.length * 0.1;
  figur.funke.scale.setScalar(basis * (0.9 + 0.35 * atem * (med ? 1.6 : 0.4)));

  if (zustand === 'frei') {
    nahTimer -= dt;
    if (nahTimer <= 0) {
      nahTimer = 0.15;
      zeigeHandlung();
    }
  }

  taktKamera(dt, zeit);
  welt.takt(dt, zeit, kamera);
  klang.takt(dt);
  renderer.render(welt.scene, kamera);
}
bild();

// Wenn das Gerät gesperrt war: Die Meditation läuft nach der Uhr weiter und endet richtig.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && med && zustand === 'meditation') taktMeditation(0, performance.now());
});

if (SCHNELL) (window as any).__spiel = { stand: () => stand, spieler, welt, zustand: () => zustand, kamera };
