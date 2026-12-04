// Was alle Landschaften teilen: die Form ihrer Inhalte, die Dauer der Meditationen und das Licht dafür.
// Die Inhalte selbst stehen in src/stufen/.

export interface Weckbar {
  id: string;
  name: string;
  akk: string; // Wen-Fall für «… wecken»
  kosten: number;
  x: number;
  z: number;
  radius: number;
  braucht?: string;
  geweckt: string; // Satz, der beim Wecken erscheint
  /** Wo man stehen muss, um es zu wecken, falls nicht in der Mitte */
  stehen?: [number, number];
  /** Der Name steht in der Mehrzahl («Die Laternen können …») */
  mehrzahl?: boolean;
}

export const DAUERN = [3, 5, 10];

/** Licht für meditierte Minuten. Lange Sitzungen bringen pro Minute etwas weniger. */
export function lichtFuer(minuten: number): number {
  let l: number;
  if (minuten <= 3) l = 4 * minuten;
  else if (minuten <= 5) l = 12 + 3 * (minuten - 3);
  else l = 18 + 2.4 * (minuten - 5);
  return Math.round(l);
}

export interface Uebung {
  titel: string;
  einleitung: string;
  zeilen: string[];
  /** Körperreise: Das Licht wandert vom Kopf zu den Füssen (ab) oder umgekehrt (auf) */
  richtung?: 'ab' | 'auf';
}

export interface Lektion {
  satz: string;
  alltag: string;
  quelle: string;
}

export interface Gespraech {
  zeilen: string[];
  antworten: { text: string; erwiderung: string }[];
  lektion?: number;
}
