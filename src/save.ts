// Spielstand im Browser des Geräts. Kein Konto, keine Daten auf einem Server.
// Gemeinsam sind Licht, Zeit und Einstellungen. Jede Landschaft hat ihren eigenen Fortschritt.

export interface Gebiet {
  geweckt: string[];
  lektionen: number[];
  gespraech: number;
  blumen: number[][]; // [x, z, farbe]
  /** Sitzungen pro Ort der Stille */
  ort: number[];
  fertig: boolean;
  sitzungen: number;
  minuten: number;
}

export interface Spielstand {
  licht: number;
  sitzungen: number;
  minuten: number;
  letzterTag: string;
  ton: boolean;
  test: boolean; // Testmodus: eine Minute dauert zwei Sekunden
  /** Wo man gerade ist */
  stufe: string;
  gebiete: Record<string, Gebiet>;
}

const SCHLUESSEL = 'der-stille-weg-v2';
const ALT = 'der-stille-weg-v1';

export function neuesGebiet(orte: number): Gebiet {
  return { geweckt: [], lektionen: [], gespraech: 0, blumen: [], ort: new Array(orte).fill(0), fertig: false, sitzungen: 0, minuten: 0 };
}

export function neuerStand(): Spielstand {
  return { licht: 0, sitzungen: 0, minuten: 0, letzterTag: '', ton: true, test: false, stufe: 'nebeltal', gebiete: {} };
}

/** Ein Spielstand aus der Zeit, als es nur das Nebeltal gab, wird zum Nebeltal. */
function ausAltem(a: any): Spielstand {
  const s = neuerStand();
  s.licht = a.licht ?? 0;
  s.sitzungen = a.sitzungen ?? 0;
  s.minuten = a.minuten ?? 0;
  s.letzterTag = a.letzterTag ?? '';
  s.ton = a.ton ?? true;
  s.test = a.test ?? false;
  s.gebiete.nebeltal = {
    geweckt: a.geweckt ?? [],
    lektionen: a.lektionen ?? [],
    gespraech: a.gespraech ?? 0,
    blumen: a.blumen ?? [],
    ort: a.ort ?? [0, 0],
    fertig: a.fertig ?? false,
    sitzungen: a.sitzungen ?? 0,
    minuten: a.minuten ?? 0,
  };
  return s;
}

export function laden(): Spielstand {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (roh) return { ...neuerStand(), ...JSON.parse(roh) };
    const alt = localStorage.getItem(ALT);
    if (alt) return ausAltem(JSON.parse(alt));
  } catch {
    /* Speicher nicht verfügbar: Spiel läuft trotzdem */
  }
  return neuerStand();
}

export function speichern(s: Spielstand): void {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(s));
  } catch {
    /* ignorieren */
  }
}

export function loeschen(): void {
  try {
    localStorage.removeItem(SCHLUESSEL);
    localStorage.removeItem(ALT);
  } catch {
    /* ignorieren */
  }
}
