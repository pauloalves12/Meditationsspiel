// Was eine Landschaft an Inhalt mitbringt. Das Nebeltal steht noch in `content.ts`
// und wird beim Umbau auf mehrere Landschaften in diese Form gebracht
// (siehe docs/uebergabe.md).

import type { Weckbar, Uebung, Lektion, Gespraech } from '../content';

export interface Ort {
  name: string;
  x: number;
  z: number;
  /** Erst erreichbar, wenn dieses Ding geweckt ist (z. B. ein Steg). */
  braucht?: string;
}

export interface Farbwelt {
  /** Nebel und Himmel im schlafenden Zustand. */
  schlafNebel: string;
  schlafHimmel: string;
  /** Nebel, Himmel oben und am Horizont im erwachten Zustand. */
  wachNebel: string;
  wachHimmel: string;
  wachHorizont: string;
  /** Farbe des Sonnenlichts und der Schatten im erwachten Zustand. */
  sonne: string;
  schatten: string;
  /** Leitfarben für Boden, Pflanzen und Lichter. */
  boden: string;
  laub: string;
  akzent: string;
}

export interface StufenInhalt {
  id: string;
  nummer: number;
  name: string;
  thema: string;
  /** Rang der Wanderfigur, solange sie in dieser Landschaft unterwegs ist. */
  rang: string;
  /** Name der Figur, wie er über ihren Sätzen steht. */
  begegnung: string;
  /** Wo die Figur steht, bis die Landschaft abgeschlossen ist. */
  begegnungOrt: [number, number];
  /** Wo man die Landschaft betritt. */
  start: [number, number];
  weckbar: Weckbar[];
  /** id des Dings, das die Landschaft abschliesst. Braucht alle anderen und das letzte Gespräch. */
  schluss: string;
  /** Satz, wenn man den Schluss wecken will, bevor das letzte Gespräch geführt ist. */
  sperrsatz: string;
  orte: Ort[];
  uebungen: Uebung[];
  /** Vier Lektionen: 0 nach der ersten Meditation, 2 nach der dritten, 1 und 3 aus Gesprächen. */
  lektionen: Lektion[];
  gespraeche: Gespraech[];
  fuellsaetze: string[];
  nachfrage: { frage: string; antworten: { text: string; erwiderung: string }[] };
  abschluss: {
    titel: string;
    text: (minuten: number) => string;
    /** Was die Figur sagt, wenn man sie nach dem Abschluss wieder anspricht. */
    danach: string;
  };
  farben: Farbwelt;
}
