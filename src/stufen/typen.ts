// Was eine Landschaft an Inhalt mitbringt: Texte und Spielwerte. Wie sie aussieht, steht in src/welten/.

import type { Weckbar, Uebung, Lektion, Gespraech } from '../content';

export interface Ort {
  name: string;
  x: number;
  z: number;
  /** Erst erreichbar, wenn dieses Ding geweckt ist (z. B. ein Steg). */
  braucht?: string;
}

export interface Saetze {
  /** Startbildschirm: beim ersten Besuch, beim Wiederkommen, wenn alles erwacht ist */
  start: string;
  startWieder: string;
  startFertig: string;
  /** Erster Hinweis nach der Steuerung, zum Beispiel «Folge dem Weg zur Lichtsäule.» */
  ersterWeg: string;
  /** Wenn man die Lichtanzeige antippt */
  licht: string;
  /** Nach einer Meditation */
  ergebnis: string;
  /** Nach der ersten Meditation in diesem Gebiet */
  ersteLicht: string;
  /** Wenn man das Schlussding wecken will, bevor alles andere wach ist */
  schlussSchlaeft: string;
  /** Wenn alles andere wach ist und das letzte Gespräch noch fehlt */
  allesWach: string;
  /** Die Figur, wenn das letzte Gespräch noch warten muss, weil nicht alles wach ist */
  nochNichtWach: string;
  /** Die Figur nach dem letzten Gespräch, bevor das Schlussding geweckt ist */
  bereit: string;
  /** Hinweis, wenn man in diesem Gebiet ankommt */
  ankunft: string;
  /** Hinweis beim Ankommen, wenn hier schon etwas erwacht ist */
  ankunftWieder?: string;
  /** Hinweis, wenn man zu Fuss aus der Nachbarlandschaft herüberkommt */
  ankunftZuFuss?: string;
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
  /** Zusatz zur Wahl «Mit offenen Augen», wenn es in dieser Landschaft dabei etwas Besonderes gibt */
  offenHinweis?: string;
  fuellsaetze: string[];
  nachfrage: { frage: string; antworten: { text: string; erwiderung: string }[] };
  saetze: Saetze;
  abschluss: {
    titel: string;
    text: (minuten: number) => string;
    /** Wie sich die Wanderfigur verändert hat */
    wandel: string;
    /** Kleingedrucktes: wie es weitergeht */
    fein: string;
    /** Knopf unter der Abschlusskarte */
    knopf: string;
    /** Was die Figur sagt, wenn man sie nach dem Abschluss wieder anspricht. */
    danach: string;
  };
}
