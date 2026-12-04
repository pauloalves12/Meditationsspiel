// Spielstand im Browser des Geräts. Kein Konto, keine Daten auf einem Server.

export interface Spielstand {
  licht: number;
  geweckt: string[];
  sitzungen: number;
  minuten: number;
  lektionen: number[];
  gespraech: number;
  blumen: number[][]; // [x, z, farbe]
  letzterTag: string;
  ort: number[];
  fertig: boolean;
  ton: boolean;
  test: boolean; // Testmodus: eine Minute dauert zwei Sekunden
}

const SCHLUESSEL = 'der-stille-weg-v1';

export function neuerStand(): Spielstand {
  return {
    licht: 0,
    geweckt: [],
    sitzungen: 0,
    minuten: 0,
    lektionen: [],
    gespraech: 0,
    blumen: [],
    letzterTag: '',
    ort: [0, 0],
    fertig: false,
    ton: true,
    test: false,
  };
}

export function laden(): Spielstand {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (roh) return { ...neuerStand(), ...JSON.parse(roh) };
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
  } catch {
    /* ignorieren */
  }
}
