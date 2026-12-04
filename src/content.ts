// Alle Texte und Spielwerte des Nebeltals an einem Ort.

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
}

export const WECKBAR: Weckbar[] = [
  { id: 'quelle', name: 'Die Quelle', akk: 'Die Quelle', kosten: 10, x: -22, z: -4, radius: 12, geweckt: 'Die Quelle beginnt zu sprudeln.' },
  { id: 'bach', name: 'Der Bach', akk: 'Den Bach', kosten: 15, x: -6, z: -20, radius: 16, braucht: 'quelle', geweckt: 'Wasser findet seinen Weg ins Tal.' },
  { id: 'wiese', name: 'Die Blumenwiese', akk: 'Die Blumenwiese', kosten: 10, x: 6, z: 8, radius: 16, geweckt: 'Farben kehren in die Wiese zurück.' },
  { id: 'laternen', name: 'Die Wegelaternen', akk: 'Die Wegelaternen', kosten: 15, x: 3, z: -10, radius: 14, geweckt: 'Die Laternen am Weg leuchten auf.' },
  { id: 'baum', name: 'Der alte Baum', akk: 'Den alten Baum', kosten: 20, x: -17, z: -24, radius: 13, geweckt: 'Der alte Baum treibt goldenes Laub.' },
  { id: 'bruecke', name: 'Die Brücke', akk: 'Die Brücke', kosten: 15, x: -9, z: -16.5, radius: 9, braucht: 'bach', geweckt: 'Eine Brücke spannt sich über den Bach.' },
  { id: 'hain', name: 'Der Hain', akk: 'Den Hain', kosten: 15, x: 16, z: -10, radius: 15, geweckt: 'Vögel und Glühlichter kehren in den Hain zurück.' },
  { id: 'faehre', name: 'Die Fähre', akk: 'Die Fähre', kosten: 25, x: 8, z: -36, radius: 24, geweckt: 'Die Fähre ist bereit.' },
];

export const ORTE = [
  { name: 'Der Steinkreis', x: -7, z: 13 },
  { name: 'Unter dem alten Baum', x: -15.2, z: -22.4 },
];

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
}

export const UEBUNGEN: Uebung[] = [
  {
    titel: 'Den Atem beobachten',
    einleitung:
      'Setz dich bequem hin. Du musst nichts erreichen. Folge einfach deinem Atem, so wie er gerade ist.',
    zeilen: [
      'Spüre, wie du sitzt. Der Boden trägt dich.',
      'Lass den Atem kommen und gehen. Du musst ihn nicht lenken.',
      'Wo spürst du den Atem am deutlichsten? An der Nase, in der Brust, im Bauch?',
      'Bleib mit der Aufmerksamkeit an dieser einen Stelle.',
      'Wenn Gedanken kommen, ist das in Ordnung. Bemerke sie und kehre zurück.',
      'Einatmen. Ausatmen. Mehr gibt es gerade nicht zu tun.',
      'Abgeschweift? Dann kommst du jetzt freundlich zurück.',
      'Noch ein paar Atemzüge. Jeder ist neu.',
    ],
  },
  {
    titel: 'Atemzüge zählen',
    einleitung:
      'Zähle deine Atemzüge still von eins bis zehn, immer beim Ausatmen. Wenn du dich verzählst, beginne einfach wieder bei eins.',
    zeilen: [
      'Atme ein. Beim Ausatmen zählst du still: eins.',
      'Weiter bis zehn. Dann beginnst du wieder bei eins.',
      'Verzählt? Das gehört dazu. Beginne ohne Ärger wieder bei eins.',
      'Die Zahl ist nur ein Geländer. Die Aufmerksamkeit liegt beim Atem.',
      'Lass die Schultern sinken. Zähle weiter.',
      'Bemerke die kleine Pause nach dem Ausatmen.',
      'Wenn du magst, lass das Zählen jetzt los und atme einfach.',
      'Bleib noch einen Moment in dieser Ruhe.',
    ],
  },
  {
    titel: 'Den Atem im Bauch spüren',
    einleitung:
      'Leg, wenn du magst, eine Hand auf den Bauch. Spüre, wie er sich beim Einatmen hebt und beim Ausatmen senkt.',
    zeilen: [
      'Der Bauch hebt sich. Der Bauch senkt sich.',
      'Du musst nicht tiefer atmen. Spüre nur die Bewegung.',
      'Wie eine Welle, die kommt und geht.',
      'Wenn der Kopf laut wird, kehre zur Bewegung im Bauch zurück.',
      'Das Gesicht darf weich werden. Der Kiefer löst sich.',
      'Heben. Senken. Ganz von selbst.',
      'Jedes Zurückkommen ist die Übung, kein Fehler.',
      'Spüre noch einmal den ganzen Körper, wie er atmet.',
    ],
  },
];

export interface Lektion {
  satz: string;
  alltag: string;
  quelle: string;
}

export const LEKTIONEN: Lektion[] = [
  {
    satz: 'Abschweifen ist kein Fehler. Das Zurückkommen ist die Übung.',
    alltag: 'Nimm heute drei bewusste Atemzüge, bevor du dein Handy entsperrst.',
    quelle: 'Nach deiner ersten Meditation',
  },
  {
    satz: 'Anfangen geht nur jetzt.',
    alltag: 'Wähle eine Kleinigkeit, die du aufschiebst, und beginne sie heute für zwei Minuten.',
    quelle: 'Von der Fährfrau',
  },
  {
    satz: 'Der Atem ist immer da. Du kannst jederzeit zu ihm zurück.',
    alltag: 'Wenn du heute wartest, an der Ampel oder in der Schlange, spüre einen Atemzug lang deinen Bauch.',
    quelle: 'Nach deiner dritten Meditation',
  },
  {
    satz: 'Kurz und oft trägt weiter als lang und selten.',
    alltag: 'Lege eine feste Tageszeit für drei Minuten Stille fest, zum Beispiel nach dem Aufstehen.',
    quelle: 'Von der Fährfrau',
  },
];

export interface Gespraech {
  zeilen: string[];
  antworten: { text: string; erwiderung: string }[];
  lektion?: number;
}

export const GESPRAECHE: Gespraech[] = [
  {
    zeilen: [
      'Oh. Ein Gesicht im Nebel. Das hatte ich lange nicht.',
      'Ich bin die Fährfrau. Dort drüben liegt der Flüsterwald, sagt man. Ich war nie dort.',
      'Ich warte auf den richtigen Moment zum Ablegen. Klare Sicht, ruhiges Wasser. Bald, denke ich.',
    ],
    antworten: [
      { text: 'Wie lange wartest du schon?', erwiderung: 'Lange. Ich habe aufgehört, die Tage zu zählen. Der Nebel war immer zu dicht.' },
      { text: 'Der Nebel ist wirklich dicht.', erwiderung: 'Nicht wahr? Bei den Steinen im Süden soll er manchmal weichen. Setz dich dort einmal hin.' },
    ],
  },
  {
    zeilen: [
      'Du hast gesessen. Ich habe es gesehen, der Nebel ist ein Stück zurückgewichen.',
      'Du hast nicht auf einen besseren Tag gewartet. Du hast dich einfach hingesetzt.',
      'Ich übe das Warten seit Jahren. Vielleicht übe ich das Falsche.',
    ],
    antworten: [
      { text: 'Ich habe einfach angefangen.', erwiderung: 'Einfach angefangen. Das sagst du so leicht. Aber ich merke es mir.' },
      { text: 'Es war nicht perfekt.', erwiderung: 'Und trotzdem ist es heller geworden. Das gibt mir zu denken.' },
    ],
    lektion: 1,
  },
  {
    zeilen: [
      'Da bist du wieder. Du kommst oft, und nie für lange.',
      'Früher dachte ich, nur die grosse Überfahrt zählt. Alles oder nichts.',
      'Heute habe ich das Boot geputzt. Nur eine Planke. Morgen putze ich die nächste.',
    ],
    antworten: [
      { text: 'Eine Planke am Tag reicht.', erwiderung: 'So wie deine paar Minuten bei den Steinen. Das Tal sieht nicht mehr aus wie früher.' },
      { text: 'Was fehlt dem Boot noch?', erwiderung: 'Dem Boot? Nichts. Mir hat etwas gefehlt. Aber es wird weniger.' },
    ],
    lektion: 3,
  },
  {
    zeilen: [
      'Sieh dir das Tal an. Die Quelle, der Bach, die Laternen. Das warst du.',
      'Die Sicht ist immer noch nicht vollkommen klar. Das Wasser ist nicht ganz ruhig.',
      'Aber ich warte nicht mehr auf den richtigen Moment. Wecke die Fähre, und ich lege ab.',
    ],
    antworten: [
      { text: 'Ich komme mit.', erwiderung: 'Das hatte ich gehofft. Der Flüsterwald wartet auf uns beide.' },
      { text: 'Hast du keine Angst?', erwiderung: 'Doch. Aber sie darf mitfahren. Sie muss nur nicht mehr steuern.' },
    ],
  },
];

export const FUELLSAETZE = [
  'Der Nebel ist heute still. Setz dich irgendwo hin, dann sehen wir weiter.',
  'Ich schaue aufs Wasser. Komm wieder, wenn du gesessen hast.',
  'Das Tal schläft noch an vielen Stellen. Du weisst, was es weckt.',
];

export const NACHFRAGE = {
  frage: 'Was hast du bemerkt?',
  antworten: [
    { text: 'Es war ruhig', erwiderung: 'Schön. Merke dir, wie sich das anfühlt. Es ist nicht jedes Mal so, und das ist in Ordnung.' },
    { text: 'Ich war oft abgelenkt', erwiderung: 'Dann hast du oft geübt, zurückzukommen. Genau das ist Meditation.' },
    { text: 'Ich weiss es nicht', erwiderung: 'Auch das ist eine ehrliche Antwort. Du warst da, und das zählt.' },
  ],
};

export const RAENGE = ['Suchende', 'Lauschende'];
