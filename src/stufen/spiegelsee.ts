// Stufe 3: Der Spiegelsee. Thema: Gedanken ziehen lassen. Figur: der Wolkenzähler.
//
// Lage (Norden ist -z, der See liegt um den Ursprung, Wasserlinie etwa 19 m vom Mittelpunkt):
//   z = +31          Ankunft auf dem Pass im Süden, oben an den Stufen aus dem Flüsterwald
//   Ring r = 22.5    Uferweg ganz um den See
//   (-12.5, 15.6)    Der Uferstein, erster Ort der Stille, im Südwesten
//   (-5.5, -3)       Die Insel mit der Weide, zweiter Ort der Stille; Trittsteine vom Westufer aus
//   (13.5, -16.5)    Die Felsbank, dritter Ort der Stille, im Nordosten
//   (21.5, 2.5)      Der Wolkenzähler am Ostufer
//   (10, 19)         Die Fährfrau mit dem Boot am Südostufer
//   (-14.5, -19.5)   Beginn des Felspfads zur Windebene im Nordwesten

import type { StufenInhalt } from './typen';

export const SPIEGELSEE: StufenInhalt = {
  id: 'spiegelsee',
  nummer: 3,
  name: 'Der Spiegelsee',
  thema: 'Gedanken ziehen lassen',
  rang: 'Betrachtende',
  begegnung: 'Der Wolkenzähler',
  begegnungOrt: [21.5, 2.5],
  start: [0.5, 30],

  weckbar: [
    { id: 'windstille', name: 'Die Windstille', akk: 'Die Windstille', kosten: 10, x: 3, z: 9, radius: 16, geweckt: 'Der Wind legt sich. Das Wasser wird glatt.', stehen: [3, 21.6] },
    { id: 'wasser', name: 'Das klare Wasser', akk: 'Das klare Wasser', kosten: 15, x: -8, z: 11, radius: 14, geweckt: 'Das Wasser klärt sich. Du siehst die Steine am Grund.', stehen: [-9.6, 20.3] },
    { id: 'schilf', name: 'Das Schilf', akk: 'Das Schilf', kosten: 10, x: -16.5, z: 8, radius: 11, geweckt: 'Das Schilf richtet sich auf und wiegt sich leise.', stehen: [-20.6, 9.4] },
    { id: 'seerosen', name: 'Die Seerosen', akk: 'Die Seerosen', mehrzahl: true, kosten: 15, x: 10, z: -10, radius: 12, geweckt: 'Auf dem Wasser öffnen sich weisse Blüten.', stehen: [15.7, -16.0] },
    { id: 'libellen', name: 'Die Libellen', akk: 'Die Libellen', mehrzahl: true, kosten: 15, x: -15, z: 3, radius: 10, braucht: 'schilf', geweckt: 'Über dem Schilf schwirren blaue Flügel.', stehen: [-22.0, 4.2] },
    { id: 'trittsteine', name: 'Die Trittsteine', akk: 'Die Trittsteine', mehrzahl: true, kosten: 20, x: -14, z: -3.8, radius: 9, braucht: 'wasser', geweckt: 'Flache Steine heben sich aus dem Wasser. Sie führen zur Insel.', stehen: [-21.4, -4.6] },
    { id: 'weide', name: 'Die Inselweide', akk: 'Die Inselweide', kosten: 20, x: -5.8, z: -3.4, radius: 10, geweckt: 'Die Weide lässt ihre Zweige bis ins Wasser hängen.', stehen: [-7.4, -1.3] },
    { id: 'spiegel', name: 'Der Spiegel', akk: 'Den Spiegel', kosten: 20, x: 0, z: -4, radius: 26, braucht: 'windstille', geweckt: 'Der See spiegelt den Himmel und den Gipfel, als gäbe es ihn zweimal.', stehen: [-3.4, 22.2] },
    { id: 'felspfad', name: 'Der Felspfad zur Windebene', akk: 'Den Felspfad zur Windebene', kosten: 25, x: -17, z: -25, radius: 16, geweckt: 'Steine rücken zu Stufen zusammen. Der Pfad führt hinauf in den Wind.', stehen: [-14.6, -19.4] },
  ],
  schluss: 'felspfad',
  sperrsatz: 'Der Pfad verliert sich im Geröll. Der Wolkenzähler kennt ihn, sprich zuerst mit ihm.',

  orte: [
    { name: 'Der Uferstein', x: -12.5, z: 15.6 },
    { name: 'Unter der Weide', x: -4.4, z: -1.6 },
    { name: 'Die Felsbank', x: 13.5, z: -16.5 },
  ],

  uebungen: [
    {
      titel: 'Gedanken wie Wolken',
      einleitung:
        'Setz dich bequem hin und lass den Atem kommen und gehen. Gedanken werden auftauchen. Du musst sie nicht vertreiben. Sieh ihnen zu wie Wolken, die über einen weiten Himmel ziehen.',
      zeilen: [
        'Spüre zuerst ein paar Atemzüge lang, wie du sitzt. Der Himmel über dir ist weit.',
        'Bald taucht ein Gedanke auf. Sieh ihn kommen, wie eine Wolke am Rand des Himmels.',
        'Du musst ihm nicht folgen. Lass ihn über den Himmel ziehen.',
        'Manche Wolken sind klein und leicht, manche dunkel und schwer. Alle ziehen weiter.',
        'Hast du dich in einem Gedanken verloren? Das ist gut bemerkt. Kehre zum Himmel zurück.',
        'Zwischen zwei Wolken ist ein Stück blauer Himmel. Ruhe dich dort einen Atemzug lang aus.',
        'Du bist nicht die Wolke. Du bist der Himmel, in dem sie ziehen.',
        'Bleib noch ein wenig und schau. Der Himmel bleibt, was auch vorüberzieht.',
      ],
    },
    {
      titel: 'Leise benennen',
      einleitung:
        'Bei dieser Übung gibst du jedem Gedanken ein leises Wort, bevor du ihn ziehen lässt: «Denken». Das Wort schafft ein wenig Abstand. Danach kehrst du zum Atem zurück, so freundlich, wie du einem Kind die Hand gibst.',
      zeilen: [
        'Ruh mit der Aufmerksamkeit beim Atem. Spüre ihn an der Nase oder im Bauch.',
        'Wenn ein Gedanke kommt, sag innerlich leise: «Denken.»',
        'Dann kehre zum Atem zurück. Kein Ärger, kein Lob. Nur zurück.',
        'Ist es eine Erinnerung? Ein Plan? Eine Sorge? Du kannst auch genauer benennen: «Planen», «Erinnern».',
        'Das Wort ist leise, wie ein Finger, der auf eine Wolke zeigt.',
        'Zurück zum Atem. Er war die ganze Zeit da.',
        'Merkst du, wie ein benannter Gedanke ein wenig leichter wird?',
        'Lass zum Schluss das Benennen sein. Sitz einfach da und atme.',
      ],
    },
    {
      titel: 'Blätter auf dem Wasser',
      einleitung:
        'Stell dir einen ruhigen Bach vor, auf dem Blätter treiben. Jeden Gedanken, der auftaucht, legst du auf ein Blatt und lässt ihn davontreiben. Was danach kommt, darf auch kommen.',
      zeilen: [
        'Sieh das Wasser vor dir, ruhig und klar. Hin und wieder treibt ein Blatt vorbei.',
        'Taucht ein Gedanke auf, leg ihn auf ein Blatt. Ein Wort, ein Bild, ein Gefühl.',
        'Sieh zu, wie das Blatt mit dem Gedanken langsam davontreibt.',
        'Du musst das Wasser nicht schneller machen. Es fliesst von selbst.',
        'Kommt derselbe Gedanke wieder, leg ihn wieder auf ein Blatt. So oft es nötig ist.',
        'Wenn kein Gedanke da ist, schau einfach dem Wasser zu.',
        'Hast du ein Blatt festgehalten? Dann lass es jetzt los.',
        'Zum Schluss: Spüre, wie du sitzt, hier am Ufer, und das Wasser fliesst weiter.',
      ],
    },
  ],

  lektionen: [
    {
      satz: 'Gedanken sind Wetter, nicht der Himmel.',
      alltag: 'Schau heute einmal zum Himmel und such eine Wolke. Sieh ihr zu, bis sie sich verändert hat.',
      quelle: 'Nach deiner ersten Stille am See',
    },
    {
      satz: 'Du musst einen Gedanken nicht zu Ende denken.',
      alltag: 'Wenn sich heute ein Gedanke im Kreis dreht, sag ihm leise «später» und kehre für drei Atemzüge zu dem zurück, was du gerade tust.',
      quelle: 'Vom Wolkenzähler',
    },
    {
      satz: 'Ein Wort schafft Abstand: Das ist ein Gedanke.',
      alltag: 'Benenne heute eine Sorge mit dem Satz «Ich habe den Gedanken, dass …». Spüre, ob sich der Abstand verändert.',
      quelle: 'Nach deiner dritten Stille am See',
    },
    {
      satz: 'Was du nicht festhältst, kann weiterziehen.',
      alltag: 'Schreib heute Abend einen Gedanken, der dich beschäftigt, auf einen Zettel. Leg ihn weg und lass ihn bis morgen liegen.',
      quelle: 'Vom Wolkenzähler',
    },
  ],

  gespraeche: [
    {
      zeilen: [
        'Siebenhundertzwölf, siebenhundertdreizehn … Nein! Jetzt hast du mich herausgebracht.',
        'Ich bin der Wolkenzähler. Ich schreibe jede Wolke auf, die über den See zieht. Jede einzelne.',
        'Wenn ich eine verpasse, ist sie verloren. Dann weiss niemand, dass es sie gab.',
      ],
      antworten: [
        { text: 'Entschuldige, ich wollte nicht stören.', erwiderung: 'Schon gut. Ich fange einfach bei der nächsten wieder an. Oder bei der übernächsten. Ach, sie warten ja nicht.' },
        { text: 'Wie viele hast du schon?', erwiderung: 'Elf Bücher voll. Und der Himmel ist immer noch nicht leer. Seltsam, nicht?' },
      ],
    },
    {
      zeilen: [
        'Gestern habe ich eine verpasst. Eine grosse, mit einem rosa Rand. Ich habe gerade eine kleine aufgeschrieben.',
        'Erst habe ich mich geärgert. Dann habe ich ihr nachgeschaut, bis sie hinter dem Gipfel verschwunden ist.',
        'Sie war schön. Auch ohne dass ich sie aufgeschrieben habe.',
      ],
      antworten: [
        { text: 'Vielleicht gerade deshalb.', erwiderung: 'Das ist ein unbequemer Gedanke. Ich schreibe ihn nicht auf. Mal sehen, ob er trotzdem bleibt.' },
        { text: 'Du hast sie ja gesehen.', erwiderung: 'Ja. Und sie ist trotzdem weitergezogen. Ich hätte sie nicht festhalten können, auch nicht mit Tinte.' },
      ],
      lektion: 1,
    },
    {
      zeilen: [
        'Schau, dort auf dem Wasser. Das ist eine Seite aus meinem Buch.',
        'Ich habe sie herausgerissen, zu einem Schiffchen gefaltet und losgelassen. Dreiundvierzig Wolken stehen darauf.',
        'Ich dachte, es würde wehtun. Aber es ist eher, wie wenn man eine schwere Tasche absetzt.',
      ],
      antworten: [
        { text: 'Wohin treibt es?', erwiderung: 'Keine Ahnung. Zum ersten Mal muss ich das nicht wissen.' },
        { text: 'Die Wolken sind trotzdem gezogen.', erwiderung: 'Eben. Sie brauchen mein Buch nicht. Vielleicht habe ich es gebraucht.' },
      ],
      lektion: 3,
    },
    {
      zeilen: [
        'Sieh, wie still der See geworden ist. Er spiegelt alles, und er hält nichts davon fest.',
        'Ich habe das Buch zugeklappt. Heute schaue ich nur hinauf. Es ist viel mehr Himmel, als ich dachte.',
        'Hinter dem See führt ein Felspfad hinauf zur Windebene. Er liegt voller Geröll. Wecke ihn, dann gehen wir ein Stück zusammen.',
      ],
      antworten: [
        { text: 'Und dein Buch?', erwiderung: 'Das lasse ich hier auf dem Stein. Vielleicht findet es jemand, der gern Wolken zählt. Er darf auch aufhören.' },
        { text: 'Ich komme gern mit.', erwiderung: 'Gut. Oben weht es stark, habe ich gehört. Dann ziehen die Wolken schnell. Ich werde nicht mitzählen.' },
      ],
    },
  ],

  offenHinweis: ' Über dem See ziehen Wolken. Tippst du eine an, löst sie sich auf.',

  fuellsaetze: [
    'Achthundertneun … achthundertzehn … Setz dich ruhig, ich zähle leise.',
    'Siehst du die da drüben? Nein, die ist schon vorbei. Macht nichts.',
    'Der See ist noch matt. Er spiegelt nichts, solange er so unruhig ist wie ich.',
  ],

  nachfrage: {
    frage: 'Was ist dir begegnet?',
    antworten: [
      { text: 'Viele Gedanken', erwiderung: 'Dann hast du viele Wolken gesehen. Jede, die du bemerkt hast, ist schon am Weiterziehen.' },
      { text: 'Ein Gedanke kam immer wieder', erwiderung: 'Manche Wolken kreisen eine Weile über dem See. Du darfst sie jedes Mal neu ziehen lassen.' },
      { text: 'Kurze stille Momente', erwiderung: 'Das war der Himmel zwischen den Wolken. Er ist immer da, auch wenn er sich versteckt.' },
    ],
  },

  saetze: {
    start: 'Hoch oben in einer Mulde aus Fels liegt ein runder See. Er ist matt und grau und spiegelt nichts. Hier lernst du, Gedanken ziehen zu lassen, und mit jeder Minute wird das Wasser klarer.',
    startWieder: 'Willkommen zurück am Spiegelsee. Der Himmel ist weit wie immer.',
    startFertig: 'Der Spiegelsee ist erwacht. Du kannst jederzeit hierher zurückkehren und dich setzen.',
    ersterWeg: 'Folge dem Weg hinunter ans Ufer, zur Lichtsäule beim flachen Stein.',
    licht: 'Licht bekommst du für jede Minute in Stille. Gib es bei den schwebenden Lichtern aus, um den See zu wecken.',
    ergebnis: 'Sieh dich um: Wo du gesessen bist, ist der See ein wenig klarer geworden.',
    ersteLicht: 'Du trägst jetzt Licht. Geh zu einem schwebenden Licht am Ufer und wecke, was dort schläft.',
    schlussSchlaeft: 'Der Pfad liegt voller Geröll. Wecke zuerst alles andere am See.',
    allesWach: 'Der ganze See ist wach. Der Wolkenzähler möchte mit dir sprechen.',
    nochNichtWach: 'Der See ist noch nicht ganz still. Wenn er alles spiegelt, zeige ich dir den Pfad.',
    bereit: 'Ich warte beim Felspfad. Wecke ihn, dann gehen wir hinauf.',
    ankunft: 'Oben an den Stufen öffnet sich eine Mulde aus Fels. Darin liegt der Spiegelsee, grau und matt.',
    ankunftWieder: 'Der Spiegelsee liegt still in seiner Mulde aus Fels. Die Wolken ziehen zweimal vorbei: oben und im Wasser.',
    ankunftZuFuss: 'Du steigst den Felspfad hinab. Unter dir liegt der Spiegelsee, still und klar.',
  },

  abschluss: {
    titel: 'Der See hält still',
    text: (minuten) =>
      `Du hast den Spiegelsee geweckt, ${minuten} Minuten lang, Gedanke um Gedanke. Der Wolkenzähler hat sein Buch zugeklappt und ist mit dir den Felspfad hinaufgestiegen, dem Wind entgegen.`,
    wandel: 'Bisher hast du betrachtet. Jetzt lernst du, standzuhalten: Deine Laterne brennt heller.',
    fein: 'Oben wartet die Windebene. Der See bleibt offen: Der Felspfad führt jederzeit hinunter, und über die Wegkarte im Wegbuch erreichst du auch Wald und Tal.',
    knopf: 'Hinauf zur Windebene',
    danach: 'Der Pfad liegt fest. Oben wartet die Windebene. Geh hinauf, wann immer du magst, und komm herunter, wenn dir nach Stille ist.',
  },
};

/** Die Fährfrau liegt mit dem Boot am Ufer. Sie bringt einen zur Insel und zurück. */
export const FAEHRFRAU_AM_SEE = {
  saetze: [
    'Frag mich nicht, wie das Boot hier heraufgekommen ist. Soll ich dich zur Insel bringen?',
    'Die Steine tragen dich jetzt. Ich fahre dich trotzdem gern, wenn du magst.',
  ],
  /** Wenn man mit ihr auf der Insel ist */
  aufInsel: 'Die Weide hat Zeit, ich auch. Soll ich dich wieder ans Ufer bringen?',
  hin: 'Zur Insel',
  zurueck: 'Ans Ufer',
  nein: 'Lieber nicht',
};
