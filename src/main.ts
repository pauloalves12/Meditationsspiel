// Der stille Weg
// Ablauf des Spiels: Wandern, Meditieren, Licht ausgeben, Begegnung, Abschluss, Wechsel zwischen den Landschaften.

import * as THREE from 'three';
import { Nebeltal, STEG, BOOT_ORT, EINSTIEG, WASSER_Y } from './welten/nebeltal';
import { Fluesterwald } from './welten/fluesterwald';
import { Spiegelsee } from './welten/spiegelsee';
import { Windebene } from './welten/windebene';
import type { Uebergang } from './grundwelt';
import { baueWanderfigur } from './figuren';
import { u } from './material';
import { Nachbild } from './nachbild';
import { glatt, misch, klemme, dreheZu } from './geo';
import { Klang } from './audio';
import { laden, speichern, loeschen, neuesGebiet, type Spielstand, type Gebiet } from './save';
import { DAUERN, lichtFuer, type Weckbar, type Uebung } from './content';
import { STUFEN, RAENGE, stufeMit } from './stufen';
import { FAEHRFRAU_IM_WALD } from './stufen/fluesterwald';
import { FAEHRFRAU_AM_SEE } from './stufen/spiegelsee';
import type { StufenInhalt } from './stufen/typen';

const param = new URLSearchParams(location.search);
const SCHNELL = param.has('schnell'); // schaltet den Testmodus über die Adresse ein
/** Im Testmodus dauert eine Minute zwei Sekunden. */
const testmodus = () => SCHNELL || stand.test;
const sekProMin = () => (testmodus() ? 2 : 60);
const mobil = matchMedia('(pointer: coarse)').matches || innerWidth < 700;

/** Die Uhr des Spiels. Im Test lässt sie sich vorstellen. */
let versatz = 0;
const jetztMs = () => performance.now() + versatz;

// ---------- Grundgerüst ----------

const canvas = document.getElementById('buehne') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const kamera = new THREE.PerspectiveCamera(50, 1, 0.3, 1600);

const klang = new Klang();
let stand: Spielstand = laden();
const gebietVon = (s: StufenInhalt): Gebiet => (stand.gebiete[s.id] ??= neuesGebiet(s.orte.length));
/** Eine Landschaft ist offen, wenn sie die erste ist oder die vorige abgeschlossen ist. */
const offen = (s: StufenInhalt): boolean => s.nummer === 1 || !!stand.gebiete[STUFEN[s.nummer - 2].id]?.fertig;
// Wer mitten in einer Überfahrt oder einem Aufstieg aufgehört hat, ist angekommen
for (const s of STUFEN) {
  const g = stand.gebiete[s.id];
  if (g && g.geweckt.includes(s.schluss) && !g.fertig) g.fertig = true;
}
let inhalt: StufenInhalt = stufeMit(stand.stufe);
if (!offen(inhalt)) inhalt = STUFEN[0];
let gebiet: Gebiet = gebietVon(inhalt);
stand.stufe = inhalt.id;
speichern(stand);

type Welt = Nebeltal | Fluesterwald | Spiegelsee | Windebene;
const baueWelt = (s: StufenInhalt): Welt =>
  s.id === 'fluesterwald'
    ? new Fluesterwald(mobil)
    : s.id === 'spiegelsee'
      ? new Spiegelsee(mobil)
      : s.id === 'windebene'
        ? new Windebene(mobil)
        : new Nebeltal(mobil);
/** Landschaften, die mit einem gemeinsamen Aufstieg enden */
type Steigend = Fluesterwald | Spiegelsee | Windebene;
const steigend = (w: Welt): w is Steigend => w instanceof Fluesterwald || w instanceof Spiegelsee || w instanceof Windebene;
let welt: Welt = baueWelt(inhalt);

const figur = baueWanderfigur(welt.schein);
welt.scene.add(figur.gruppe);
const spieler = { x: inhalt.start[0], z: inhalt.start[1], y: 0, ziel: null as null | { x: number; z: number }, dreh: Math.PI, schritt: 0, sitz: 0, geht: false };
spieler.y = welt.bodenHoehe(spieler.x, spieler.z);

type Zustand = 'start' | 'frei' | 'tafel' | 'meditation' | 'rueckkehr' | 'finale' | 'wechsel';
let zustand: Zustand = 'start';

/** Wo man stehen muss, um etwas zu wecken */
const punkt = (w: Weckbar): [number, number] => w.stehen ?? [w.x, w.z];
/** «Die Fährfrau» wird zu «der Fährfrau», «Der Holzsammler» zu «dem Holzsammler», «Das rennende Kind» zu «dem rennenden Kind» */
const dativ = (name: string): string =>
  name.replace(/^(Die|Der|Das) ([a-zäöü]+e) /, '$1 $2n ').replace(/^Die /, 'der ').replace(/^Der /, 'dem ').replace(/^Das /, 'dem ');
/** Wie viele Landschaften abgeschlossen sind */
const abgeschlossen = (): number => STUFEN.filter((s) => stand.gebiete[s.id]?.fertig).length;
const rang = (): string => RAENGE[Math.min(RAENGE.length - 1, inhalt.nummer - 1 + (gebiet.fertig ? 1 : 0))];
/** Ab dem zweiten Abschluss trägt die Wanderfigur eine Laterne, ab dem dritten brennt sie hell. */
const laterne = (n: number): void => figur.setzeLaterne(n >= 3 ? 2 : n >= 2 ? 1 : 0);
/** Was sich an der Wanderfigur mit jedem Abschluss verändert: Laterne, ab dem vierten der lange Schal. */
const wandel = (n: number): void => {
  laterne(n);
  figur.setzeSchal(n >= 4);
};

// ---------- Grafikstufen ----------
// 2 = hoch, 1 = mittel, 0 = einfach. «Automatisch» beginnt hoch und nimmt zurück, wenn das Bild ruckelt.

type Stufe = 0 | 1 | 2;
const GRAFIK = 'der-stille-weg-grafik';
const merke = (k: string, v: string): void => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* nicht verfügbar */
  }
};
const lies = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const alsStufe = (s: string | null): Stufe | null => (s === '0' || s === '1' || s === '2' ? (Number(s) as Stufe) : null);

const erzwungen = alsStufe(param.get('q'));
let grafikWahl: 'auto' | Stufe = erzwungen ?? alsStufe(lies(GRAFIK)) ?? 'auto';
let stufe: Stufe = grafikWahl === 'auto' ? (alsStufe(lies(GRAFIK + '-auto')) ?? (mobil ? 1 : 2)) : grafikWahl;
const kannNachbild = Nachbild.moeglich(renderer);
let nachbild: Nachbild | null = null;

function groesse(): void {
  const pixel = Math.min(devicePixelRatio || 1, [1.1, 1.5, 2][stufe]);
  renderer.setPixelRatio(pixel);
  renderer.setSize(innerWidth, innerHeight, false);
  nachbild?.groesse(innerWidth, innerHeight, pixel);
  kamera.aspect = innerWidth / innerHeight;
  kamera.fov = kamera.aspect < 0.8 ? 62 : 50;
  kamera.updateProjectionMatrix();
}

function wendeGrafikAn(): void {
  // Kantenglättung nur am Computer: voll auf der hohen Stufe, halb auf der mittleren
  const glaettung = mobil ? 0 : stufe === 2 ? 4 : 2;
  if (stufe > 0 && kannNachbild && !nachbild) nachbild = new Nachbild(renderer, welt.scene, kamera, glaettung);
  nachbild?.glaettung(glaettung);
  welt.setzeQualitaet(stufe);
  groesse();
}
addEventListener('resize', groesse);
wendeGrafikAn();

let messZeit = 0, messBilder = 0, messWarten = 4;
/** Ruckelt das Bild über mehrere Sekunden, wird die Grafik eine Stufe einfacher. */
function messe(roh: number): void {
  if (grafikWahl !== 'auto' || SCHNELL || stufe === 0 || document.hidden || roh > 0.5) return;
  if (messWarten > 0) {
    messWarten -= roh;
    return;
  }
  messZeit += roh;
  messBilder++;
  if (messZeit < 4) return;
  if (messZeit / messBilder > 0.04) {
    stufe = (stufe - 1) as Stufe;
    merke(GRAFIK + '-auto', String(stufe));
    wendeGrafikAn();
    messWarten = 4;
  }
  messZeit = 0;
  messBilder = 0;
}

// ---------- Oberfläche ----------

const $ = (id: string) => document.getElementById(id)!;
const zeige = (el: HTMLElement, an: boolean): void => void el.classList.toggle('aus', !an);
const kopf = $('kopf'), handlung = $('handlung') as HTMLButtonElement, hinweisEl = $('hinweis');
const anleitung = $('anleitung'), beenden = $('beenden'), tafelEl = $('tafel'), tafelInhalt = $('tafelInhalt');
const dunkel = $('dunkel'), hell = $('hell'), lichtZahl = $('lichtZahl'), lichtKnopf = $('licht'), tonKnopf = $('tonKnopf');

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

/** Läuft gerade ein Gespräch? Dann rückt die Kamera nah an die Wanderfigur und ihr Gegenüber heran. */
let imGespraech = false;
let partner: THREE.Object3D | null = null;

/** Zeigt eine Tafel. Knöpfe mit data-a rufen die passende Handlung auf. unten = Gespräch mit partner. */
function tafel(html: string, handlungen: Record<string, (el: HTMLElement) => void> = {}, unten = false): void {
  tafelEl.classList.toggle('unten', unten);
  imGespraech = unten && partner !== null;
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
  imGespraech = false;
  partner = null;
  zustand = 'frei';
}

// ---------- Spielstand anwenden ----------

const ortRadius = (n: number) => (n > 0 ? 7 + 2.2 * Math.min(n, 7) : 5);
const globalWert = () => (gebiet.fertig ? 1 : gebiet.geweckt.length / inhalt.weckbar.length);
/** Der Funke wächst mit allem, was geweckt ist, und von Landschaft zu Landschaft. */
const funkeGroesse = () =>
  inhalt.nummer === 1 ? (gebiet.fertig ? 2.5 : 1.25 + gebiet.geweckt.length * 0.1) : gebiet.fertig ? 3.3 : 2.5 + gebiet.geweckt.length * 0.07;
const schichtNr = (id: string) => inhalt.weckbar.findIndex((w) => w.id === id);

function wendeAn(sofort: boolean): void {
  for (const id of gebiet.geweckt) {
    welt.setzeGeweckt(id, sofort);
    klang.schicht(id, schichtNr(id), true);
  }
  gebiet.ort.forEach((n, i) => welt.setzeOrt(i, ortRadius(n), n > 0 ? 1 : 0, sofort));
  welt.setzeGlobal(globalWert(), sofort);
  welt.setzeBegegnung(gebiet.gespraech, gebiet.fertig);
  figur.setzeRang(abgeschlossen() > 0);
  wandel(abgeschlossen());
  zeigeLicht();
}

for (const b of gebiet.blumen) welt.blumeDazu(b[0], b[1], b[2], false);
wendeAn(true);

// ---------- Start ----------

const hatFortschritt = stand.sitzungen > 0 || gebiet.gespraech > 0;
$('startStufe').textContent = `Stufe ${inhalt.nummer} · ${inhalt.name}`;
$('startText').textContent = inhalt.saetze.start;
if (hatFortschritt) {
  $('startText').textContent = gebiet.fertig ? inhalt.saetze.startFertig : gebiet.sitzungen > 0 || gebiet.gespraech > 0 ? inhalt.saetze.startWieder : inhalt.saetze.start;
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
  for (const id of gebiet.geweckt) klang.schicht(id, schichtNr(id), true);
  tonKnopf.classList.toggle('stumm', !stand.ton);
  zeige($('start'), false);
  zeige(kopf, true);
  zustand = 'frei';
  zeigeTest();
  const heute = new Date().toDateString();
  if (!hatFortschritt) {
    hinweis(
      (mobil
        ? 'Tippe auf den Boden, um zu gehen. Ziehe mit dem Finger, um dich umzusehen. '
        : 'Klicke auf den Boden oder nutze die Pfeiltasten, um zu gehen. Ziehe mit der Maus, um dich umzusehen. ') + inhalt.saetze.ersterWeg,
      12,
    );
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

/** Kurzer Stand einer Landschaft für die Wegkarte */
function stufenStand(s: StufenInhalt): string {
  const g = stand.gebiete[s.id];
  if (!g) return 'Noch nicht betreten';
  if (g.fertig) return `Erwacht · ${g.lektionen.length} von ${s.lektionen.length} Lektionen`;
  return `${g.geweckt.length} von ${s.weckbar.length} geweckt · ${g.lektionen.length} von ${s.lektionen.length} Lektionen`;
}

function zeigeWegbuch(): void {
  const seiten = inhalt.lektionen.map((l, i) =>
    gebiet.lektionen.includes(i)
      ? `<div class="lektion"><b>${l.satz}</b><span>Für den Alltag: ${l.alltag}</span></div>`
      : `<div class="lektion offen">Noch nicht gefunden · ${l.quelle}</div>`,
  ).join('');
  const wahl = (w: 'auto' | Stufe, text: string) => `<button data-a="g${w}" class="${grafikWahl === w ? 'gewaehlt' : ''}">${text}</button>`;
  const h: Record<string, () => void> = { zu: schliesseTafel };
  const offene = STUFEN.filter(offen);
  const karte =
    offene.length > 1
      ? `<div class="lektion"><p class="klein">Wegkarte</p><div class="wahl spalte">${offene
          .map((s) => `<button data-a="k${s.id}" class="${s.id === inhalt.id ? 'gewaehlt' : ''}">${s.name}<small>${s.id === inhalt.id ? 'Hier bist du · ' : ''}${stufenStand(s)}</small></button>`)
          .join('')}</div></div>`
      : '';
  for (const s of offene) h[`k${s.id}`] = () => (s.id === inhalt.id ? undefined : wechsle(s));
  for (const w of ['auto', 2, 1, 0] as const) {
    h[`g${w}`] = () => {
      grafikWahl = w;
      merke(GRAFIK, String(w));
      if (w === 'auto') {
        stufe = mobil ? 1 : 2;
        merke(GRAFIK + '-auto', String(stufe));
        messWarten = 4;
        messZeit = messBilder = 0;
      } else stufe = w;
      wendeGrafikAn();
      zeigeWegbuch();
    };
  }
  tafel(
    `<p class="klein">Wegbuch · ${rang()}</p>
     <h2>${inhalt.name}</h2>
     <div class="werte">
       <div>${gebiet.sitzungen}<small>Meditationen</small></div>
       <div>${Math.round(gebiet.minuten)}<small>Minuten Stille</small></div>
       <div>${gebiet.geweckt.length}/${inhalt.weckbar.length}<small>geweckt</small></div>
     </div>
     ${seiten}
     ${karte}
     <div class="lektion"><p class="klein">Grafik</p>
       <div class="wahl">${wahl('auto', 'Automatisch')}${wahl(2, 'Hoch')}${wahl(1, 'Mittel')}${wahl(0, 'Einfach')}</div>
     </div>
     <div class="fuss"><span></span><button class="haupt" data-a="zu">Schliessen</button></div>`,
    h,
  );
}
$('wegbuchKnopf').addEventListener('click', () => zustand === 'frei' && zeigeWegbuch());
lichtKnopf.addEventListener('click', () => {
  if (zustand === 'frei') hinweis(inhalt.saetze.licht, 7);
});

function neueLektion(i: number): string {
  if (gebiet.lektionen.includes(i)) return '';
  gebiet.lektionen.push(i);
  const l = inhalt.lektionen[i];
  return `<div class="lektion"><p class="klein">Neue Seite im Wegbuch</p><b>${l.satz}</b><span>Für den Alltag: ${l.alltag}</span></div>`;
}

// ---------- Handlungen in der Welt ----------

type Nah =
  | { typ: 'ort'; i: number }
  | { typ: 'begegnung' }
  | { typ: 'faehre' }
  | { typ: 'uebergang'; u: Uebergang }
  | { typ: 'wecken'; w: Weckbar; grund: string | null };
let nah: Nah | null = null;

const andereWach = () => inhalt.weckbar.filter((w) => w.id !== inhalt.schluss).every((w) => gebiet.geweckt.includes(w.id));

function sperrgrund(w: Weckbar): string | null {
  if (w.id === inhalt.schluss) {
    if (!andereWach()) return inhalt.saetze.schlussSchlaeft;
    if (gebiet.gespraech < inhalt.gespraeche.length) return inhalt.sperrsatz;
  }
  if (w.braucht && !gebiet.geweckt.includes(w.braucht)) {
    const v = inhalt.weckbar.find((x) => x.id === w.braucht)!;
    return `${w.name} ${w.mehrzahl ? 'können' : 'kann'} erst erwachen, wenn ${v.name.replace(/^D/, 'd')} wach ${v.mehrzahl ? 'sind' : 'ist'}.`;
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
  inhalt.orte.forEach((o, i) => {
    if (!o.braucht || gebiet.geweckt.includes(o.braucht)) pruefe(o.x, o.z, 2.8, { typ: 'ort', i });
  });
  const f = welt.begegnung.position;
  pruefe(f.x, f.z, 3, { typ: 'begegnung' });
  if (welt instanceof Fluesterwald || welt instanceof Spiegelsee) {
    const ff = welt.faehrfrau.gruppe.position;
    pruefe(ff.x, ff.z, 3, { typ: 'faehre' });
  }
  // Wege in die Nachbarlandschaft, sobald sie offen ist
  for (const u of welt.uebergaenge) if (offen(stufeMit(u.ziel))) pruefe(u.x, u.z, 2.4, { typ: 'uebergang', u });
  for (const w of inhalt.weckbar) {
    if (gebiet.geweckt.includes(w.id)) continue;
    const [x, z] = punkt(w);
    pruefe(x, z, 3.2, { typ: 'wecken', w, grund: sperrgrund(w) });
  }
  return best;
}

function zeigeHandlung(): void {
  const n = (nah = findeNah());
  if (!n) return zeige(handlung, false);
  let text = '', matt = false;
  if (n.typ === 'ort') text = `Hinsetzen · ${inhalt.orte[n.i].name}`;
  else if (n.typ === 'begegnung') text = `Mit ${dativ(inhalt.begegnung)} sprechen`;
  else if (n.typ === 'faehre') text = 'Mit der Fährfrau sprechen';
  else if (n.typ === 'uebergang') text = n.u.text;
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
  else if (nah.typ === 'begegnung') sprich();
  else if (nah.typ === 'faehre') sprichFaehre();
  else if (nah.typ === 'uebergang') wechsle(stufeMit(nah.u.ziel));
  else if (nah.grund) hinweis(nah.grund, 6);
  else wecke(nah.w);
});

function wecke(w: Weckbar): void {
  stand.licht -= w.kosten;
  gebiet.geweckt.push(w.id);
  welt.setzeGeweckt(w.id);
  welt.setzeGlobal(globalWert());
  klang.klingen(1 + gebiet.geweckt.length * 0.03);
  klang.schicht(w.id, schichtNr(w.id));
  zeigeLicht(true);
  speichern(stand);
  if (w.id === inhalt.schluss) return welt instanceof Nebeltal ? starteFinale() : starteAufstieg();
  hinweis(w.geweckt, 6);
  if (andereWach() && gebiet.gespraech < inhalt.gespraeche.length) {
    setTimeout(() => zustand === 'frei' && hinweis(inhalt.saetze.allesWach, 8), 6500);
  }
}

// ---------- Begegnung ----------

/** Eine Frage mit zwei Antworten. Die erste führt los aus. */
function frage(wer: string, satz: string, ja: string, nein: string, los: () => void): void {
  tafel(
    `<p class="sprecher">${wer}</p><p class="zitat">«${satz}»</p><div class="wahl spalte"><button data-a="ja">${ja}</button><button data-a="nein">${nein}</button></div>`,
    { ja: los, nein: schliesseTafel },
    true,
  );
}

function sprich(): void {
  const i = gebiet.gespraech, n = inhalt.gespraeche.length, wer = inhalt.begegnung;
  partner = welt.begegnung;
  const bereit = [true, gebiet.sitzungen >= 1, gebiet.sitzungen >= 3, andereWach()][i];
  // Die Fährfrau bringt einen nach dem Abschluss jederzeit wieder hinüber
  if (gebiet.fertig && welt instanceof Nebeltal) return frage(wer, inhalt.abschluss.danach, 'Ja, fahren wir', 'Noch nicht', () => starteFinale(true));
  if (gebiet.fertig || i >= n || !bereit) {
    let satz = inhalt.fuellsaetze[(gebiet.sitzungen + gebiet.geweckt.length) % inhalt.fuellsaetze.length];
    if (i === 3) satz = inhalt.saetze.nochNichtWach;
    if (i >= n) satz = inhalt.saetze.bereit;
    if (gebiet.fertig) satz = inhalt.abschluss.danach;
    tafel(`<p class="sprecher">${wer}</p><p class="zitat">«${satz}»</p><div class="fuss"><span></span><button class="haupt" data-a="zu">Weiter</button></div>`, { zu: schliesseTafel }, true);
    return;
  }
  const g = inhalt.gespraeche[i];
  let zeile = 0;
  const zeigeZeile = () => {
    if (zeile < g.zeilen.length) {
      tafel(`<p class="sprecher">${wer}</p><p class="zitat">«${g.zeilen[zeile]}»</p><div class="fuss"><span></span><button class="haupt" data-a="w">Weiter</button></div>`, {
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
    gebiet.gespraech = i + 1;
    const seite = g.lektion !== undefined ? neueLektion(g.lektion) : '';
    speichern(stand);
    tafel(`<p class="sprecher">${wer}</p><p class="zitat">«${erwiderung}»</p>${seite}<div class="fuss"><span></span><button class="haupt" data-a="zu">Weiter</button></div>`, {
      zu: () => {
        schliesseTafel();
        // Die Figur verändert sich nach jedem Gespräch. Nach dem letzten geht sie voraus zum Ort des Abschlusses.
        welt.setzeBegegnung(gebiet.gespraech, false, true);
      },
    }, true);
  };
  zeigeZeile();
}

/** Die Fährfrau im Flüsterwald bringt einen zurück ins Nebeltal. Am Spiegelsee fährt sie zur Insel und zurück. */
function sprichFaehre(): void {
  if (welt instanceof Spiegelsee) {
    const fs = FAEHRFRAU_AM_SEE;
    partner = welt.faehrfrau.gruppe;
    if (welt.faehreAufInsel) return frage('Die Fährfrau', fs.aufInsel, fs.zurueck, fs.nein, () => setzeUeber(false));
    const satz = fs.saetze[gebiet.geweckt.includes('trittsteine') ? 1 : 0];
    return frage('Die Fährfrau', satz, fs.hin, fs.nein, () => setzeUeber(true));
  }
  if (!(welt instanceof Fluesterwald)) return;
  partner = welt.faehrfrau.gruppe;
  const satz = FAEHRFRAU_IM_WALD.saetze[gebiet.geweckt.length * 2 >= inhalt.weckbar.length ? 1 : 0];
  frage('Die Fährfrau', satz, FAEHRFRAU_IM_WALD.ja, FAEHRFRAU_IM_WALD.nein, () => wechsle(STUFEN[0]));
}

/** Die Fähre am Spiegelsee: Das Bild wird kurz hell, dann ist man drüben. */
function setzeUeber(insel: boolean): void {
  if (!(welt instanceof Spiegelsee) || zustand === 'wechsel') return;
  const w = welt;
  schliesseTafel();
  zustand = 'wechsel';
  spieler.ziel = null;
  zeige(kopf, false);
  zeige(handlung, false);
  zeige(hinweisEl, false);
  hell.classList.add('schnell', 'an');
  setTimeout(() => {
    if (welt !== w) return;
    const a = w.setzeFaehre(insel);
    spieler.x = a.x;
    spieler.z = a.z;
    spieler.y = w.bodenHoehe(a.x, a.z);
    spieler.dreh = a.dreh;
    spieler.geht = false;
    sicht.winkel = a.blick;
    springeKamera = true;
    zustand = 'frei';
    hell.classList.remove('an');
    setTimeout(() => hell.classList.remove('schnell'), 3300);
    zeige(kopf, true);
  }, 1500);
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
  const uebung = inhalt.uebungen[gebiet.sitzungen % inhalt.uebungen.length];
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
      `<p class="klein">${inhalt.orte[ort].name}</p>
       <h2>${uebung.titel}</h2>
       <p>${uebung.einleitung}</p>
       <div class="wahl">${dauern}</div>
       <div class="wahl spalte">
         <button data-a="offen" class="${wahlZu ? '' : 'gewaehlt'}">Mit offenen Augen<small>Die Welt atmet mit. Halte beim Einatmen gedrückt, lass beim Ausatmen los. Oder schau einfach zu.${inhalt.offenHinweis ?? ''}</small></button>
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
  spieler.x = inhalt.orte[ort].x;
  spieler.z = inhalt.orte[ort].z;
  spieler.ziel = null;
  // Wo die Landschaft einen Blick vorgibt, sitzt die Figur in diese Richtung
  const mb = welt.meditationsBlick(spieler.x, spieler.z);
  if (mb.ziel) spieler.dreh = Math.atan2(mb.ziel[0] - spieler.x, mb.ziel[1] - spieler.z);
  med = {
    ort, minuten: wahlMinuten, zu: wahlZu, start: jetztMs(), dauer: wahlMinuten * sekProMin(), uebung,
    zeile: -2, atem: 0, steigt: true, gedrueckt: false, letzteEingabe: -1e9, letzteBlume: 0, blumen: 0, fertig: false,
  };
  if (gebiet.ort[ort] === 0) welt.setzeOrt(ort, 5, 1);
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
  const n = gebiet.blumen.length, o = inhalt.orte[m.ort];
  for (let versuch = 0; versuch < 6; versuch++) {
    const w = (n + versuch) * 2.399963 + m.ort;
    const r = 1.5 + Math.sqrt((n % 90) + versuch) * 0.62;
    const x = o.x + Math.cos(w) * r, z = o.z + Math.sin(w) * r;
    if (!welt.blumeMoeglich(x, z) || gebiet.blumen.some((b) => (b[0] - x) ** 2 + (b[1] - z) ** 2 < 0.09)) continue;
    const farbe = Math.floor(Math.random() * 6);
    if (gebiet.blumen.length < 400) gebiet.blumen.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100, farbe]);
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
  const minuten = voll ? m.minuten : (jetztMs() - m.start) / 1000 / sekProMin();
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
    welt.setzeOrt(m.ort, ortRadius(gebiet.ort[m.ort]), gebiet.ort[m.ort] > 0 ? 1 : 0);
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
  gebiet.minuten += minuten;
  stand.letzterTag = heute;
  if (gezaehlt) {
    stand.sitzungen++;
    gebiet.sitzungen++;
    gebiet.ort[m.ort]++;
  }
  welt.setzeOrt(m.ort, ortRadius(Math.max(1, gebiet.ort[m.ort])), 1);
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
  const nf = inhalt.nachfrage;
  const wahl = nf.antworten.map((a, k) => `<button data-a="a${k}">${a.text}</button>`).join('');
  const h: Record<string, () => void> = {};
  nf.antworten.forEach((a, k) => (h[`a${k}`] = () => {
    let seite = '';
    if (r.gezaehlt && gebiet.sitzungen >= 1) seite += neueLektion(0);
    if (r.gezaehlt && gebiet.sitzungen >= 3) seite += neueLektion(2);
    speichern(stand);
    const erste = gebiet.sitzungen === 1 && gebiet.geweckt.length === 0;
    tafel(`<p class="zitat">${a.erwiderung}</p>${seite}<div class="fuss"><span></span><button class="haupt" data-a="zu">Weiter</button></div>`, {
      zu: () => {
        schliesseTafel();
        if (erste) hinweis(inhalt.saetze.ersteLicht, 10);
      },
    });
  }));
  tafel(
    `<p class="klein">${min} in Stille</p>
     <p class="gewinn"><span class="funke"></span>+${r.licht} Licht</p>
     <p>${inhalt.saetze.ergebnis}${bonus}</p>
     <h2>${nf.frage}</h2>
     <div class="wahl spalte">${wahl}</div>`,
    h,
  );
}

// ---------- Abschluss im Nebeltal: die Überfahrt ----------
// Die Fährfrau und die Wanderfigur gehen über den Steg, steigen ein und fahren zusammen los.
// Nach dem Abschluss bringt die Fährfrau einen auf dieselbe Weise hinüber, dann ohne Abschlusskarte.

interface Finale {
  t: number;
  weg: number[][];
  frauWeg: number[][];
  hell: boolean;
  karte: boolean;
  gong: boolean;
  nurFahrt: boolean;
}
let finale: Finale | null = null;
let frauGeht = false, frauStakt = false;

/** Ort auf einem Weg aus Strecken, t von 0 bis 1 nach der Länge gemessen. */
function aufWeg(weg: number[][], t: number): { x: number; z: number; dreh: number } {
  const laengen = weg.slice(1).map((p, i) => Math.hypot(p[0] - weg[i][0], p[1] - weg[i][1]));
  let rest = klemme(t, 0, 1) * laengen.reduce((a, b) => a + b, 0);
  for (let i = 0; i < laengen.length; i++) {
    if (rest <= laengen[i] || i === laengen.length - 1) {
      const a = weg[i], b = weg[i + 1], k = laengen[i] > 1e-6 ? Math.min(1, rest / laengen[i]) : 1;
      return { x: misch(a[0], b[0], k), z: misch(a[1], b[1], k), dreh: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    rest -= laengen[i];
  }
  return { x: weg[0][0], z: weg[0][1], dreh: 0 };
}

function starteFinale(nurFahrt = false): void {
  if (!(welt instanceof Nebeltal)) return;
  schliesseTafel();
  zustand = 'finale';
  spieler.ziel = null;
  const f = welt.faehrfrau.gruppe.position;
  finale = {
    t: 0,
    weg: [[spieler.x, spieler.z], [8.0, klemme(spieler.z, EINSTIEG.vorn[1], STEG.z1 - 0.6)], EINSTIEG.vorn],
    frauWeg: [[f.x, f.z], [7.9, STEG.z1 - 0.5], EINSTIEG.hinten],
    hell: false,
    karte: false,
    gong: false,
    nurFahrt,
  };
  zeige(kopf, false);
  zeige(handlung, false);
  zeige(hinweisEl, false);
  welt.setzeGlobal(1);
}

function taktFinale(dt: number): void {
  const f = finale!, w = welt as Nebeltal;
  f.t += dt;
  const t = f.t, boot = w.boot, b = boot.gruppe.position, frau = w.faehrfrau.gruppe;

  // Die Fähre gleitet nach Norden über den See
  const e = glatt(0, 1, (t - 4.8) / 16);
  b.set(BOOT_ORT[0] + e * 3.5, WASSER_Y + Math.sin(t * 1.1) * 0.025, BOOT_ORT[1] - e * 74);
  boot.gruppe.rotation.set(0, -0.06 * Math.sin(e * Math.PI), Math.sin(t * 1.3) * 0.018);
  if (!f.gong && t > 4.6) {
    f.gong = true;
    klang.gong(0.9);
    // Mit dem Ablegen zieht die Farbe in den Umhang
    if (!f.nurFahrt) figur.setzeRang(true, true);
  }

  // Einsteigen: erst über den Steg gehen, dann mit einem kleinen Sprung ins Boot
  const steige = (weg: number[][], platz: THREE.Vector3, los: number, an: number, ding: { x: number; y: number; z: number }): number => {
    if (t < an) {
      const p = aufWeg(weg, glatt(0, 1, (t - los) / (an - los)));
      ding.x = p.x;
      ding.z = p.z;
      ding.y = w.bodenHoehe(p.x, p.z);
      return t > los ? p.dreh : NaN;
    }
    const s = glatt(0, 1, (t - an) / 0.85), von = weg[weg.length - 1];
    ding.x = misch(von[0], b.x + platz.x, s);
    ding.z = misch(von[1], b.z + platz.z, s);
    ding.y = misch(STEG.y, b.y + platz.y, s) + Math.sin(s * Math.PI) * 0.32;
    return s < 1 ? Math.atan2(b.x + platz.x - von[0], b.z + platz.z - von[1]) : Math.PI;
  };
  const fd = steige(f.frauWeg, boot.platzHinten, 0, 2.4, frau.position);
  if (!Number.isNaN(fd)) frau.rotation.y = dreheZu(frau.rotation.y, fd, dt * 7);
  frauGeht = t < 3.2;
  frauStakt = t > 4.2;
  const sd = steige(f.weg, boot.platzVorn, 0.5, 3.3, spieler);
  if (!Number.isNaN(sd)) spieler.dreh = dreheZu(spieler.dreh, sd, dt * 7);
  spieler.geht = t > 0.5 && t < 4.1;
  if (spieler.geht) spieler.schritt += dt * 9;

  // Am Ende wird das Bild hell. Beim ersten Mal folgt die Abschlusskarte, sonst gleich das andere Ufer.
  if (!f.hell && t > 16.2) {
    f.hell = true;
    hell.classList.add('an');
  }
  if (f.nurFahrt) {
    if (!f.karte && t > 19.4) {
      f.karte = true;
      beendeFinale();
    }
    return;
  }
  if (!f.karte && t > 19.6) {
    f.karte = true;
    gebiet.fertig = true;
    speichern(stand);
    figur.setzeRang(true);
    zeigeAbschluss(beendeFinale);
  }
}

/** Abschlusskarte einer Landschaft */
function zeigeAbschluss(weiter: () => void): void {
  const a = inhalt.abschluss;
  tafel(
    `<p class="klein">Stufe ${inhalt.nummer} abgeschlossen</p>
     <h2>${a.titel}</h2>
     <p>${a.text(Math.round(gebiet.minuten))}</p>
     <p>${a.wandel}</p>
     <p class="fein">${a.fein}</p>
     <div class="fuss"><span></span><button class="haupt" data-a="zu">${a.knopf}</button></div>`,
    { zu: weiter },
  );
}

/** Nach der Überfahrt legt die Fähre am anderen Ufer an, im Flüsterwald. */
function beendeFinale(): void {
  finale = null;
  frauGeht = frauStakt = false;
  baueUm(STUFEN[1]);
  ankommen();
}

// ---------- Abschluss im Flüsterwald und am Spiegelsee: der Aufstieg ----------
// Im Wald setzt der Holzsammler sein Bündel ab und legt die Äste als Stufen den Hang hinauf.
// Am See rücken die Steine des Felspfads zu Stufen zusammen, während der Wolkenzähler zuschaut.
// Dann steigen beide hoch, und oben sieht man zurück auf das, was man hinter sich lässt.
// Alle Abstände sind für den Hang im Wald gedacht, der nach Norden ansteigt. Andere Hänge drehen sie mit.

interface Aufstieg {
  t: number;
  weg: number[][];
  gong: boolean;
  karte: boolean;
}
let aufstieg: Aufstieg | null = null;

/** Dreht einen Versatz vom Waldhang auf den Hang der aktuellen Landschaft. */
function gedreht(dx: number, dz: number, phi: number): [number, number] {
  const c = Math.cos(phi), s = Math.sin(phi);
  return [dx * c + dz * s, -dx * s + dz * c];
}

function starteAufstieg(): void {
  if (!steigend(welt)) return;
  zustand = 'finale';
  spieler.ziel = null;
  const fuss = welt.aufstiegWeg[0], [vx, vz] = gedreht(-0.9, 1.6, welt.aufstiegDreh);
  aufstieg = { t: 0, weg: [[spieler.x, spieler.z], [fuss[0] + vx, fuss[1] + vz]], gong: false, karte: false };
  zeige(kopf, false);
  zeige(handlung, false);
  zeige(hinweisEl, false);
  welt.setzeGlobal(1);
  welt.starteAufstieg();
}

function taktAufstieg(dt: number): void {
  const a = aufstieg!, w = welt as Steigend, { los, oben } = w.aufstiegZeit, phi = w.aufstiegDreh;
  a.t += dt;
  const t = a.t;
  w.taktAufstieg(t, klang);
  let p: { x: number; z: number; dreh: number };
  if (t < los) {
    // Zum Fuss des Hangs gehen und zuschauen, wie die Stufen entstehen
    p = aufWeg(a.weg, glatt(0, 1, t / 2.6));
    spieler.geht = t < 2.6 && Math.hypot(a.weg[0][0] - a.weg[1][0], a.weg[0][1] - a.weg[1][1]) > 0.3;
    if (!spieler.geht) p.dreh = Math.PI + phi;
  } else {
    const k = klemme((t - los) / (oben - los), 0, 1);
    p = aufWeg([a.weg[1], ...w.aufstiegWeg], k * (2 - k) * 0.5 + k * 0.5);
    spieler.geht = k < 1;
    // Oben dreht sich die Figur um und schaut zurück
    if (!spieler.geht) p.dreh = phi;
  }
  spieler.x = p.x;
  spieler.z = p.z;
  spieler.y += (w.bodenHoehe(p.x, p.z) - spieler.y) * Math.min(1, dt * 12);
  spieler.dreh = dreheZu(spieler.dreh, p.dreh, dt * (spieler.geht ? 7 : 2));
  if (spieler.geht) spieler.schritt += dt * 9;

  if (!a.gong && t > oben + 1.2) {
    a.gong = true;
    klang.gong(0.9);
    // Mit dem Gong leuchtet die Laterne auf (oder brennt heller)
    wandel(abgeschlossen() + (gebiet.fertig ? 0 : 1));
  }
  if (!a.karte && t > oben + 4.2) {
    a.karte = true;
    gebiet.fertig = true;
    speichern(stand);
    // Gibt es eine nächste Landschaft, führt der Knopf hinein. Sonst steht man wieder am Fuss der Stufen.
    const naechste = STUFEN[inhalt.nummer];
    zeigeAbschluss(naechste ? () => wechsle(naechste) : beendeAufstieg);
  }
}

/** Nach dem Aufstieg steht man wieder am Fuss der Stufen. Die Figur der Landschaft wartet an ihrem Platz. */
function beendeAufstieg(): void {
  if (!steigend(welt)) return;
  aufstieg = null;
  const [x, z] = welt.aufstiegWeg[0], phi = welt.aufstiegDreh, [vx, vz] = gedreht(-0.6, 2.2, phi);
  spieler.x = x + vx;
  spieler.z = z + vz;
  spieler.y = welt.bodenHoehe(spieler.x, spieler.z);
  spieler.dreh = phi;
  spieler.geht = false;
  sicht.winkel = Math.PI * 0.95 + phi;
  sicht.neigung = 0.42;
  springeKamera = true;
  schliesseTafel();
  zeige(kopf, true);
  wendeAn(false);
  hinweis(inhalt.abschluss.danach, 9);
}

// ---------- Wechsel zwischen den Landschaften ----------

/** Baut die Landschaft um: Die alte wird freigegeben, die neue entsteht an ihrer Stelle. */
function baueUm(ziel: StufenInhalt): void {
  const vorher = inhalt.id;
  aufstieg = null;
  zuFuss = false;
  welt.scene.remove(figur.gruppe);
  welt.entsorge();
  inhalt = ziel;
  gebiet = gebietVon(ziel);
  stand.stufe = ziel.id;
  speichern(stand);
  welt = baueWelt(ziel);
  welt.scene.add(figur.gruppe);
  nachbild?.szene(welt.scene);
  welt.setzeQualitaet(stufe);
  klang.leere();
  for (const b of gebiet.blumen) welt.blumeDazu(b[0], b[1], b[2], false);
  wendeAn(true);
  // Wer zu Fuss aus der Nachbarlandschaft kommt, steht dort, wo der Weg herüberführt
  const von = welt.ankunftVon(vorher);
  zuFuss = von !== null;
  const a = von ?? welt.ankunft;
  spieler.x = a.x;
  spieler.z = a.z;
  spieler.y = welt.bodenHoehe(a.x, a.z);
  spieler.dreh = a.dreh;
  spieler.sitz = 0;
  spieler.geht = false;
  spieler.ziel = null;
  sicht.winkel = a.blick;
  sicht.neigung = 0.4;
  sicht.abstand = 10.4;
  springeKamera = true;
  renderer.compile(welt.scene, kamera);
}

/** Kam man beim letzten Wechsel zu Fuss aus der Nachbarlandschaft? */
let zuFuss = false;

/** Kurz hell werden, die andere Landschaft aufbauen, dort ankommen. */
function wechsle(ziel: StufenInhalt): void {
  if (zustand === 'wechsel' || !offen(ziel)) return;
  schliesseTafel();
  zustand = 'wechsel';
  spieler.ziel = null;
  zeige(kopf, false);
  zeige(handlung, false);
  zeige(hinweisEl, false);
  hell.classList.add('schnell', 'an');
  setTimeout(() => {
    baueUm(ziel);
    ankommen();
  }, 1500);
}

function ankommen(): void {
  schliesseTafel();
  hell.classList.remove('an');
  setTimeout(() => hell.classList.remove('schnell'), 3300);
  zeige(kopf, true);
  messWarten = 4;
  const s = inhalt.saetze;
  hinweis((zuFuss && s.ankunftZuFuss) || (gebiet.geweckt.length > 0 && s.ankunftWieder) || s.ankunft, 9);
}

// ---------- Eingabe ----------
// Tippen oder klicken: dorthin gehen. Ziehen: sich umsehen. Zwei Finger oder Mausrad: näher und weiter.

const sicht = { winkel: 0, neigung: 0.46, abstand: 10.4 };
const strahl = new THREE.Raycaster();
const tasten = new Set<string>();
const zeiger = new Map<number, { x: number; y: number }>();
let zug: null | { id: number; x0: number; y0: number; x: number; y: number; gezogen: boolean } = null;
let kneif = 0;

function setzeZiel(px: number, py: number): void {
  strahl.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), kamera);
  const treffer = strahl.intersectObjects(welt.klickbar, true)[0];
  if (!treffer) return;
  spieler.ziel = { x: treffer.point.x, z: treffer.point.z };
  welt.zielRing.position.set(treffer.point.x, treffer.point.y + 0.1, treffer.point.z);
  (welt.zielRing.material as THREE.MeshBasicMaterial).opacity = 0.9;
}

const zoome = (faktor: number): void => {
  sicht.abstand = klemme(sicht.abstand * faktor, 3.2, 26);
};

canvas.addEventListener('pointerdown', (e) => {
  if (zustand === 'meditation' && med) {
    // Am Spiegelsee löst sich eine Wolke auf, wenn man sie antippt (am Himmel oder im Wasser)
    if (!med.zu && welt instanceof Spiegelsee) {
      strahl.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), kamera);
      if (welt.tippeWolke(strahl)) klang.loesen();
    }
    med.gedrueckt = true;
    med.letzteEingabe = jetztMs();
    return;
  }
  if (zustand !== 'frei') return;
  zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.setPointerCapture?.(e.pointerId);
  if (zeiger.size === 1) zug = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, gezogen: false };
  else {
    zug = null;
    kneif = 0;
  }
});

canvas.addEventListener('pointermove', (e) => {
  const z = zeiger.get(e.pointerId);
  if (!z) return;
  z.x = e.clientX;
  z.y = e.clientY;
  if (zeiger.size >= 2) {
    const [a, b] = [...zeiger.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (kneif > 0 && d > 0) zoome(kneif / d);
    kneif = d;
    return;
  }
  if (!zug || zug.id !== e.pointerId) return;
  const dx = e.clientX - zug.x, dy = e.clientY - zug.y;
  zug.x = e.clientX;
  zug.y = e.clientY;
  if (!zug.gezogen && Math.hypot(e.clientX - zug.x0, e.clientY - zug.y0) > 8) {
    zug.gezogen = true;
    canvas.style.cursor = 'grabbing';
  }
  if (zug.gezogen) {
    sicht.winkel -= dx * 0.0055;
    sicht.neigung = klemme(sicht.neigung + dy * 0.0042, 0.08, 1.3);
  }
});

const los = (e: PointerEvent) => {
  if (med) {
    if (med.gedrueckt) med.letzteEingabe = jetztMs();
    med.gedrueckt = false;
  }
  if (!zeiger.has(e.pointerId)) return;
  zeiger.delete(e.pointerId);
  kneif = 0;
  canvas.style.cursor = '';
  if (zug && zug.id === e.pointerId && !zug.gezogen && e.type === 'pointerup' && zustand === 'frei') setzeZiel(e.clientX, e.clientY);
  zug = null;
};
addEventListener('pointerup', los);
addEventListener('pointercancel', los);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (zustand === 'frei') zoome(Math.exp(klemme(e.deltaY, -200, 200) * 0.0012));
  },
  { passive: false },
);

addEventListener('keydown', (e) => {
  if (e.code === 'Space' && zustand === 'meditation' && med) {
    if (!e.repeat) {
      med.gedrueckt = true;
      med.letzteEingabe = jetztMs();
    }
    e.preventDefault();
    return;
  }
  if ((e.code === 'Enter' || e.code === 'KeyE') && zustand === 'frei' && nah) handlung.click();
  tasten.add(e.code);
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space' && med) {
    if (med.gedrueckt) med.letzteEingabe = jetztMs();
    med.gedrueckt = false;
  }
  tasten.delete(e.code);
});
addEventListener('blur', () => tasten.clear());

// ---------- Bewegung und Kamera ----------

function taktSpieler(dt: number): void {
  if (!finale && !aufstieg) {
    let vor = 0, seit = 0, dx = 0, dz = 0;
    if (zustand === 'frei') {
      if (tasten.has('ArrowUp') || tasten.has('KeyW')) vor += 1;
      if (tasten.has('ArrowDown') || tasten.has('KeyS')) vor -= 1;
      if (tasten.has('ArrowLeft') || tasten.has('KeyA')) seit -= 1;
      if (tasten.has('ArrowRight') || tasten.has('KeyD')) seit += 1;
      if (vor || seit) {
        // Die Tasten richten sich nach dem Blick: «vor» heisst von der Kamera weg
        const sw = Math.sin(sicht.winkel), cw = Math.cos(sicht.winkel);
        dx = -sw * vor + cw * seit;
        dz = -cw * vor - sw * seit;
        spieler.ziel = null;
      } else if (spieler.ziel) {
        dx = spieler.ziel.x - spieler.x;
        dz = spieler.ziel.z - spieler.z;
        if (Math.hypot(dx, dz) < 0.2) {
          spieler.ziel = null;
          dx = dz = 0;
        }
      }
    }
    const l = Math.hypot(dx, dz);
    spieler.geht = l > 0;
    if (spieler.geht) {
      const v = 4.8 * dt;
      const sx = (dx / l) * v, sz = (dz / l) * v;
      if (welt.begehbar(spieler.x + sx, spieler.z + sz)) {
        spieler.x += sx;
        spieler.z += sz;
      } else if (welt.begehbar(spieler.x + sx, spieler.z)) spieler.x += sx;
      else if (welt.begehbar(spieler.x, spieler.z + sz)) spieler.z += sz;
      else spieler.ziel = null;
      spieler.dreh = dreheZu(spieler.dreh, Math.atan2(dx, dz), dt * 9);
      spieler.schritt += dt * 9;
    }
    // Die Figur steht immer auf dem, was unter ihr ist: Boden, Brücke oder Steg
    const boden = welt.bodenHoehe(spieler.x, spieler.z);
    spieler.y += (boden - spieler.y) * Math.min(1, dt * 14);
  }
  const sitzt = zustand === 'meditation' || zustand === 'rueckkehr' || (finale !== null && finale.t > 4.1);
  spieler.sitz += ((sitzt ? 1 : 0) - spieler.sitz) * Math.min(1, dt * 2.5);
  // Beim Meditieren sitzt die Figur auf dem Stein, nicht darin. Steht sie schon auf einer Steinplatte, bleibt sie dort.
  const ueberBoden = spieler.y - welt.hoehe(spieler.x, spieler.z);
  figur.gruppe.position.set(spieler.x, spieler.y + (finale ? 0 : spieler.sitz * Math.max(0, 0.16 - ueberBoden)), spieler.z);
  figur.gruppe.rotation.y = spieler.dreh;
  const ring = welt.zielRing.material as THREE.MeshBasicMaterial;
  ring.opacity = spieler.ziel ? Math.max(0.35, ring.opacity - dt) : Math.max(0, ring.opacity - dt * 3);
}

const kamOrt = welt.startBlick.ort.clone(), kamBlick = welt.startBlick.blick.clone();
const zielOrt = new THREE.Vector3(), zielBlick = new THREE.Vector3();
const fokus = new THREE.Vector3(spieler.x, spieler.y, spieler.z), hilf = new THREE.Vector3();
let freiSeit = 0, springeKamera = false, sichtFrei = 1;
let festeKamera: number[] | null = null;
/** Nur zum Prüfen: Schrittstellung (0 = steht), Sitzen und Bank fest vorgeben */
let testHaltung: number[] | null = null;

function taktKamera(dt: number, zeit: number): void {
  const hoch = kamera.aspect < 0.8 ? 1.2 : 1;
  hilf.set(spieler.x, spieler.y, spieler.z);
  if (springeKamera) fokus.copy(hilf);
  else fokus.lerp(hilf, 1 - Math.exp(-dt * 7));
  const p = fokus;
  const sw = Math.sin(sicht.winkel), cw = Math.cos(sicht.winkel);
  const frei = (zustand === 'frei' || zustand === 'tafel') && !finale && !aufstieg && !imGespraech;
  freiSeit = frei ? freiSeit + dt : 0;
  let rate = 2.6, decke = true;
  if (zustand === 'start') {
    const sb = welt.startBlick;
    zielOrt.copy(sb.ort).x += Math.sin(zeit * 0.05) * sb.schwenk;
    zielBlick.copy(sb.blick);
    rate = 0.6;
    decke = false;
  } else if (finale) {
    // Schräg von hinten, damit beide im Boot zu sehen sind. Zum Schluss bleibt die Kamera zurück.
    const b = (welt as Nebeltal).boot.gruppe.position, weit = glatt(9.5, 17, finale.t);
    decke = false;
    if (kamera.aspect < 0.8) {
      zielOrt.set(b.x - 6.2, 5.4 + weit * 3, b.z + 6.8 + weit * 5);
      zielBlick.set(b.x + 0.3, 1.0, b.z - 1.5);
    } else {
      zielOrt.set(b.x - 6.5, 3.8 + weit * 2.4, b.z + 7 + weit * 5);
      zielBlick.set(b.x + 1.5, 1.0, b.z - 5);
    }
    rate = 2.2;
  } else if (aufstieg) {
    // Erst von schräg unten auf den Hang, dann hinter den beiden die Stufen hinauf, oben der Blick zurück
    const w = welt as Steigend, t = aufstieg.t, [fx, fz] = w.aufstiegWeg[0], fy = w.hoehe(fx, fz);
    const { los, oben: hinauf } = w.aufstiegZeit, phi = w.aufstiegDreh;
    const oben = glatt(hinauf - 1.5, hinauf + 2.5, t);
    const hoch = kamera.aspect < 0.8 ? 1.25 : 1;
    /** Setzt v auf einen Punkt neben (bx, by, bz), der Versatz gedreht auf den Hang */
    const neben = (v: THREE.Vector3, bx: number, by: number, bz: number, dx: number, dy: number, dz: number): void => {
      const [rx, rz] = gedreht(dx, dz, phi);
      v.set(bx + rx, by + dy, bz + rz);
    };
    if (t < los - 0.6) {
      neben(zielOrt, fx, fy, fz, -6.5 * hoch, 3.6, 9.5 * hoch);
      neben(zielBlick, fx, fy, fz, 0.8, 3.2, -6.5);
      rate = 1.4;
    } else {
      neben(zielOrt, p.x, p.y, p.z, -1.6, 3.4, 7.2 * hoch);
      neben(zielBlick, p.x, p.y, p.z, 0.3, 1.6, -4);
      rate = 1.6;
    }
    if (oben > 0) {
      // Von hinten über die Schultern der beiden hinunter auf das, was hinter ihnen liegt
      const [ox, oz] = w.aufstiegWeg[w.aufstiegWeg.length - 1], oy = w.bodenHoehe(ox, oz);
      neben(hilf, ox, oy, oz, 1.2, 3.6, -5.5 * hoch);
      zielOrt.lerp(hilf, oben);
      neben(hilf, ox, oy, oz, -2, -6, 40);
      zielBlick.lerp(hilf, oben);
      rate = misch(rate, 0.7, oben);
    }
    decke = false;
  } else if (imGespraech && partner) {
    // Über die Schulter der Wanderfigur auf das Gegenüber. Es steht in der oberen Bildhälfte, über der Sprechkarte.
    const f = partner.position;
    let dx = p.x - f.x, dz = p.z - f.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const ab = Math.max(l, 1.7) + 2.5 * hoch, seite = kamera.aspect < 0.8 ? 1.5 : 2.2;
    zielOrt.set(f.x + dx * ab - dz * seite, f.y + 1.9, f.z + dz * ab + dx * seite);
    zielBlick.set(f.x + dx * 0.55, f.y + 0.4, f.z + dz * 0.55);
    rate = 2.4;
  } else if (zustand === 'meditation') {
    // Die Kamera kreist langsam. Gibt die Landschaft einen Blick vor, bleibt sie hinter der Figur und pendelt nur leicht.
    const mb = welt.meditationsBlick(p.x, p.z);
    const w = mb.ziel ? Math.atan2(p.x - mb.ziel[0], p.z - mb.ziel[1]) + Math.sin(zeit * 0.04) * 0.3 : sicht.winkel + Math.sin(zeit * 0.04) * 0.55;
    zielOrt.set(p.x + Math.sin(w) * mb.abstand * hoch, p.y + mb.hoehe, p.z + Math.cos(w) * mb.abstand * hoch);
    zielBlick.set(p.x, p.y + mb.blick, p.z);
    rate = 0.5;
  } else if (zustand === 'rueckkehr') {
    zielOrt.set(p.x + sw * 17 * hoch + cw * 3, p.y + 11.5, p.z + cw * 17 * hoch - sw * 3);
    zielBlick.set(p.x - sw * 4, p.y + 0.5, p.z - cw * 4);
    rate = 0.45;
  } else {
    const a = sicht.abstand * hoch, cn = Math.cos(sicht.neigung);
    zielOrt.set(p.x + sw * cn * a, p.y + 1.3 + Math.sin(sicht.neigung) * a, p.z + cw * cn * a);
    zielBlick.set(p.x - sw * 1.4, p.y + 1.3, p.z - cw * 1.4);
    // Steht ein Baum zwischen Kamera und Figur, rückt die Kamera näher heran
    hilf.set(p.x, p.y + 1.3, p.z);
    const soll = klemme(welt.freieSicht(hilf, zielOrt) - 0.06, Math.min(1, 3.2 / a), 1);
    sichtFrei += (soll - sichtFrei) * Math.min(1, dt * (soll < sichtFrei ? 12 : 2.5));
    if (sichtFrei < 0.999) zielOrt.lerpVectors(hilf, zielOrt, sichtFrei);
    // Nach einer Meditation gleitet die Kamera langsam zurück, danach folgt sie dem Finger unmittelbar
    rate = misch(2.4, 16, glatt(1.2, 3.2, freiSeit));
  }
  const k = springeKamera ? 1 : 1 - Math.exp(-dt * rate);
  springeKamera = false;
  kamOrt.lerp(zielOrt, k);
  kamBlick.lerp(zielBlick, k);
  const boden = Math.max(welt.hoehe(kamOrt.x, kamOrt.z), welt.wasserY) + 1.0;
  if (kamOrt.y < boden) kamOrt.y = boden;
  // Unter dem Blätterdach bleibt die Kamera unter den Kronen
  if (decke) kamOrt.y = Math.min(kamOrt.y, Math.max(boden + 0.5, welt.kameraDecke(kamOrt.x, kamOrt.z)));
  kamera.position.copy(kamOrt);
  kamera.lookAt(kamBlick);
  // Nur zum Prüfen: feste Kamera aus dem Testzugang
  if (festeKamera) {
    kamera.position.fromArray(festeKamera, 0);
    kamera.lookAt(festeKamera[3], festeKamera[4], festeKamera[5]);
  }
}

// ---------- Hauptschleife ----------

const uhr = new THREE.Clock();
let zeit = 0, nahTimer = 0;
/** Auf der Windebene: wie sehr der Wind sich um die Sitzende teilt, solange sie gedrückt hält */
let stille = 0;

/** Ein Schritt der Spielwelt. Gezeichnet wird getrennt davon. */
function schritt(dt: number): void {
  zeit += dt;
  const jetzt = jetztMs();

  if (zustand === 'meditation' && med) taktMeditation(dt, jetzt);
  if (zustand === 'rueckkehr') {
    rueckkehr.t += dt;
    if (rueckkehr.t > (testmodus() ? 4 : 7.5)) zeigeErgebnis();
  }
  if (finale) taktFinale(dt);
  if (aufstieg) taktAufstieg(dt);
  taktSpieler(dt);
  if (spieler.geht) welt.fussspur(spieler.x, spieler.z, spieler.dreh);

  // Atemring und Funke
  const ring = welt.atemRing, rm = ring.material as THREE.MeshBasicMaterial;
  const aktiv = zustand === 'meditation' && med && !med.zu;
  const atem = med ? med.atem : 0.5 + 0.5 * Math.sin(zeit * 0.9);
  rm.opacity += ((aktiv ? 0.2 + 0.4 * atem : 0) - rm.opacity) * Math.min(1, dt * 2);
  ring.position.set(spieler.x, spieler.y + 0.25, spieler.z);
  ring.scale.setScalar(1.4 + 2.6 * (med ? med.atem : 0));
  const puls = 0.9 + 0.35 * atem * (med ? 1.6 : 0.4);
  // Im Boot sitzt die Figur auf der Bank, sonst im Schneidersitz
  // Aus der Nähe leuchtet der Schein des Funkens schwächer, damit er die Figuren nicht überstrahlt
  const nah = klemme((kamera.position.distanceTo(figur.funkeOrt) - 2) / 6.5, 0.2, 1);
  if (testHaltung) figur.takt(dt, zeit, testHaltung[0] > 0, testHaltung[0], testHaltung[1], funkeGroesse() * puls, testHaltung[2], nah);
  else figur.takt(dt, zeit, spieler.geht, spieler.schritt, spieler.sitz, funkeGroesse() * puls, finale ? 1 : 0, nah);
  welt.setzeFunke(figur.funkeOrt, 4.6 + funkeGroesse() * 1.3, 0.75 * puls);

  // Die Figuren der Landschaft schauen der Wanderfigur nach. Im Gespräch wendet sich die Wanderfigur ihrem Gegenüber zu.
  welt.taktFiguren(dt, zeit, spieler.x, spieler.z, !finale && !aufstieg, frauGeht, frauStakt);
  if (imGespraech && partner) spieler.dreh = dreheZu(spieler.dreh, Math.atan2(partner.position.x - spieler.x, partner.position.z - spieler.z), dt * 5);

  // Auf der Windebene weht der Schal. Wer beim Meditieren gedrückt hält, um den teilt sich der Wind.
  if (welt instanceof Windebene) {
    const haelt = zustand === 'meditation' && !!med && !med.zu && med.gedrueckt;
    stille += ((haelt ? 1 : 0) - stille) * Math.min(1, dt * (haelt ? 0.9 : 0.6));
    welt.setzeStille(spieler.x, spieler.z, 2.2 + 3.2 * (med ? med.atem : 0), stille);
    // Die Windrichtung in den Raum der Figur drehen (z = vorn)
    const r = u.uWindRicht.value, c = Math.cos(spieler.dreh), sn = Math.sin(spieler.dreh);
    figur.setzeWind(welt.windAn(spieler.x, spieler.z) * (1 - 0.7 * stille), r.x * c - r.y * sn, r.x * sn + r.y * c, stille);
  } else {
    stille = 0;
    figur.setzeWind(0, 0, 1, 0);
  }

  // Bei der Körperreise im Flüsterwald wandert ein Lichtband durch Baum und Figur, im Tempo der Anleitung
  let band = -1;
  if (zustand === 'meditation' && med && !med.zu && med.uebung.richtung) {
    const anzahl = Math.min(med.uebung.zeilen.length, 3 + med.minuten);
    const rel = (jetzt - med.start) / 1000 - med.dauer * 0.03;
    band = klemme(rel / (((med.dauer * 0.92) / anzahl) * (anzahl - 0.6)), 0, 1);
    if (med.uebung.richtung === 'auf') band = 1 - band;
  }
  welt.koerperLicht(band, figur.gruppe.position, dt);

  if (zustand === 'frei') {
    nahTimer -= dt;
    if (nahTimer <= 0) {
      nahTimer = 0.15;
      zeigeHandlung();
    }
  }

  taktKamera(dt, zeit);
  welt.takt(dt, zeit, kamera);
  // Geräusche, die die Landschaft selbst auslöst: gelegte Steine, anrollende Böen
  for (const k of welt.klaenge) {
    if (k.art === 'stein') klang.stein(k.laut, k.i ?? 0);
    else if (k.art === 'boe') klang.boe(k.laut);
  }
  welt.klaenge.length = 0;
  klang.wind(welt.windKraft);
  klang.takt(dt);
}

function male(): void {
  if (nachbild && stufe > 0) nachbild.male(zeit);
  else renderer.render(welt.scene, kamera);
}

function bild(): void {
  requestAnimationFrame(bild);
  const roh = uhr.getDelta();
  schritt(Math.min(0.1, roh));
  messe(roh);
  male();
}
bild();

// Wenn das Gerät gesperrt war: Die Meditation läuft nach der Uhr weiter und endet richtig.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && med && zustand === 'meditation') taktMeditation(0, jetztMs());
});

if (SCHNELL) {
  (window as any).__spiel = {
    stand: () => stand,
    gebiet: () => gebiet,
    inhalt: () => inhalt,
    spieler,
    get welt() {
      return welt;
    },
    /** Wechselt sofort in eine andere Landschaft, ohne Überblendung */
    wechsle: (id: string) => {
      baueUm(stufeMit(id));
      ankommen();
    },
    sicht,
    kamera,
    zustand: () => zustand,
    stufe: () => stufe,
    /** Stellt die Kamera fest: Ort (x, y, z) und Blickpunkt (x, y, z). Ohne Angabe folgt sie wieder der Figur. */
    kameraFest: (werte: number[] | null) => void (festeKamera = werte),
    haltung: (werte: number[] | null) => void (testHaltung = werte),
    frau: (geht: boolean, stakt: boolean) => {
      frauGeht = geht;
      frauStakt = stakt;
    },
    /** Stellt die Spielwelt um so viele Sekunden vor, ohne jedes Bild zu zeichnen. */
    vor: (sek: number) => {
      for (let t = 0; t < sek; t += 0.05) {
        versatz += 50;
        schritt(0.05);
      }
    },
  };
}
