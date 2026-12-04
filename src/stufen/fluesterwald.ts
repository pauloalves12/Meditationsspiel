// Stufe 2: Der Flüsterwald. Alle Texte und Spielwerte. Wie der Wald aussieht, steht in src/welten/fluesterwald.ts.
//
// Leitgedanke: Die Körperreise geht vom Scheitel bis zu den Füssen, und der Wald
// erwacht auf demselben Weg, von der Krone bis zur Wurzel. Was oben beginnt
// (Blätterdach, Lichtbahnen, Vogelstimmen), kommt unten an (Moos, Farn, Pilze, Wurzeln).
//
// Lageplan (Norden ist -z, der Gipfel liegt im Norden, die Sonne steht im Nordosten):
//   z = +36 bis +44  Anlegesteg der Fähre im See, hier kommt man an
//   z = +21          Moospolster, erster Ort der Stille, westlich am Weg
//   z = +9           Holzsammler mit seinem Holzstapel, östlich am Weg
//   z = -1           Lichtung, zweiter Ort der Stille; von dort ein Pfad zu den Klanghölzern im Osten
//   z = -11 bis -18  Hohlweg mit Bach von West nach Ost, nur über den Wurzelsteg bei x = -10 zu queren
//   z = -23          Mutterbaum im Nordwesten, dritter Ort der Stille zwischen seinen Wurzeln
//   z = -33          Fuss des Hangs mit dem zugewachsenen Aufstieg zum Spiegelsee
// Das Gelände steigt vom Ufer bis zum Hangfuss um etwa sechs Meter an.

import type { StufenInhalt } from './typen';

export const FLUESTERWALD: StufenInhalt = {
  id: 'fluesterwald',
  nummer: 2,
  name: 'Der Flüsterwald',
  thema: 'Den Körper spüren',
  rang: 'Lauschende',
  begegnung: 'Der Holzsammler',
  begegnungOrt: [5.2, 9.4],
  start: [-0.1, 40.5],

  weckbar: [
    { id: 'kronen', name: 'Das Blätterdach', akk: 'Das Blätterdach', kosten: 10, x: -1, z: 29, radius: 14, geweckt: 'Hoch oben rauscht wieder Laub.' },
    { id: 'voegel', name: 'Die Vogelstimmen', akk: 'Die Vogelstimmen', mehrzahl: true, kosten: 10, x: 8, z: 16, radius: 13, geweckt: 'Ein Ruf, dann eine Antwort. Die Vögel sind zurück.' },
    { id: 'moos', name: 'Das Moos', akk: 'Das Moos', kosten: 10, x: -7, z: 10, radius: 13, geweckt: 'Das Moos wird weich und grün. Deine Schritte leuchten darin nach.' },
    { id: 'strahlen', name: 'Die Lichtbahnen', akk: 'Die Lichtbahnen', mehrzahl: true, kosten: 15, x: 7, z: -1, radius: 14, braucht: 'kronen', geweckt: 'Licht fällt in langen Bahnen zwischen die Stämme.', stehen: [10.2, -4.2] },
    { id: 'farn', name: 'Der Farngrund', akk: 'Den Farngrund', kosten: 15, x: -6, z: -2, radius: 14, geweckt: 'Die Farne rollen sich auf, Wedel für Wedel.' },
    { id: 'klang', name: 'Die Klanghölzer', akk: 'Die Klanghölzer', mehrzahl: true, kosten: 15, x: 16, z: -10, radius: 12, geweckt: 'In den Ästen schlagen Hölzer leise aneinander.' },
    { id: 'pilze', name: 'Die Leuchtpilze', akk: 'Die Leuchtpilze', mehrzahl: true, kosten: 15, x: -2, z: -8.5, radius: 12, braucht: 'moos', geweckt: 'Am Wegrand glimmen kleine Pilze auf.' },
    { id: 'steg', name: 'Der Wurzelsteg', akk: 'Den Wurzelsteg', kosten: 15, x: -10, z: -14.6, radius: 9, braucht: 'farn', geweckt: 'Die Wurzeln heben sich und tragen dich über den Hohlweg.', stehen: [-9.3, -10.4] },
    { id: 'mutter', name: 'Der Mutterbaum', akk: 'Den Mutterbaum', kosten: 20, x: -15.5, z: -26.5, radius: 13, braucht: 'steg', geweckt: 'Der älteste Baum des Waldes atmet auf, von der Krone bis zur Wurzel.', stehen: [-11.4, -27.6] },
    { id: 'stufen', name: 'Der Weg zum Spiegelsee', akk: 'Den Weg zum Spiegelsee', kosten: 25, x: 10, z: -34, radius: 22, geweckt: 'Das Dickicht öffnet sich. Der Weg ist frei.', stehen: [10, -32.2] },
  ],
  schluss: 'stufen',
  sperrsatz: 'Der Weg ist zugewachsen. Der Holzsammler kennt ihn, sprich zuerst mit ihm.',

  orte: [
    { name: 'Das Moospolster', x: -5.6, z: 21.4 },
    { name: 'Die Lichtung', x: 7, z: -1 },
    { name: 'Zwischen den Wurzeln', x: -13.3, z: -22.7, braucht: 'steg' },
  ],

  uebungen: [
    {
      titel: 'Körperreise von Kopf bis Fuss',
      richtung: 'ab',
      einleitung:
        'Setz dich bequem hin oder lehn dich an. Du wanderst langsam mit der Aufmerksamkeit durch den Körper, vom Scheitel bis zu den Füssen. Du musst nichts verändern, nur hinspüren.',
      zeilen: [
        'Beginne ganz oben am Scheitel. Spüre die Kopfhaut, die Stirn, die Augen.',
        'Lass den Kiefer locker. Die Zunge darf im Mund ruhen.',
        'Wandere in den Nacken und in die Schultern. Wie liegen sie gerade?',
        'Spüre die Arme hinunter bis in die Hände. Vielleicht Wärme, vielleicht Kribbeln, vielleicht nichts.',
        'Jetzt die Brust und der Rücken. Der Atem bewegt sie ganz von selbst.',
        'Der Bauch hebt und senkt sich. Lass ihn weich werden.',
        'Spüre das Becken und die Beine. Wo berührst du den Boden?',
        'Zuletzt die Füsse, bis in die Zehen. Dann spüre den ganzen Körper auf einmal.',
      ],
    },
    {
      titel: 'Vom Boden getragen',
      richtung: 'auf',
      einleitung:
        'Diesmal beginnst du unten. Spüre, wo dein Körper aufliegt, und lass dich Stück für Stück vom Boden tragen.',
      zeilen: [
        'Spüre die Füsse. Die Sohlen, die Fersen, die Zehen.',
        'Wo liegt dein Gewicht? Gib ein wenig mehr davon an den Boden ab.',
        'Die Beine dürfen schwer werden. Sie müssen dich gerade nirgends hintragen.',
        'Spüre das Becken, wie es aufliegt. Es ist dein Fundament.',
        'Der Rücken richtet sich von unten her auf, Wirbel für Wirbel, ohne Mühe.',
        'Die Schultern sinken. Sie tragen jetzt nichts.',
        'Der Kopf ruht oben auf, leicht wie eine Baumkrone im Wind.',
        'Unten verwurzelt, oben frei. Bleib noch ein paar Atemzüge so.',
      ],
    },
    {
      titel: 'Der leisen Stelle zuhören',
      einleitung:
        'Suche eine Stelle im Körper, die sich heute meldet: ein Ziehen, ein Druck, eine Unruhe. Du musst sie nicht wegmachen. Hör ihr einen Moment zu. Wenn etwas stark schmerzt, ändere jederzeit deine Haltung.',
      zeilen: [
        'Geh einmal rasch durch den Körper. Welche Stelle meldet sich am deutlichsten?',
        'Bleib bei dieser Stelle. Wie gross ist sie? Wo hört sie auf?',
        'Ist es eher Druck, Ziehen, Wärme oder Enge? Finde ein Wort dafür.',
        'Atme, als würde der Atem bis zu dieser Stelle fliessen.',
        'Du musst nichts lösen. Bemerken genügt.',
        'Hat sich etwas verändert? Auch «gleich geblieben» ist eine Antwort.',
        'Weite die Aufmerksamkeit. Welche Stellen fühlen sich gerade gut oder neutral an?',
        'Spüre zum Schluss den ganzen Körper, die leisen und die lauten Stellen zusammen.',
      ],
    },
  ],

  lektionen: [
    {
      satz: 'Du musst nichts Besonderes spüren. Auch «nichts» ist gespürt.',
      alltag: 'Spüre heute beim Händewaschen fünf Atemzüge lang nur das Wasser auf der Haut.',
      quelle: 'Nach deiner ersten Körperreise',
    },
    {
      satz: 'Der Körper spricht leise. Wer still wird, hört ihn.',
      alltag: 'Halte heute dreimal kurz inne und frage dich: Wie sitze oder stehe ich gerade?',
      quelle: 'Vom Holzsammler',
    },
    {
      satz: 'Anspannung, die bemerkt wird, beginnt sich zu lösen.',
      alltag: 'Lass heute bei jeder Tür, durch die du gehst, die Schultern sinken.',
      quelle: 'Nach deiner dritten Körperreise',
    },
    {
      satz: 'Was du trägst, darfst du auch absetzen.',
      alltag: 'Leg heute Abend bewusst etwas ab: die Tasche, das Handy, einen Gedanken an morgen. Spüre, wie sich das anfühlt.',
      quelle: 'Vom Holzsammler',
    },
  ],

  gespraeche: [
    {
      zeilen: [
        'Vorsicht, nicht anstossen. Das Bündel ist heute gut gebunden.',
        'Ich bin der Holzsammler. Der Winter kommt, sagt man. Ich sammle lieber zu viel als zu wenig.',
        'Mein Rücken? Den spüre ich schon lange nicht mehr. Das ist praktisch.',
      ],
      antworten: [
        { text: 'Das sieht schwer aus.', erwiderung: 'Schwer? Ich weiss es nicht mehr. Man gewöhnt sich an alles, auch an das, woran man sich nicht gewöhnen sollte.' },
        { text: 'Wie lange sammelst du schon?', erwiderung: 'Seit der Wald still geworden ist. Wer trägt, muss nicht hinhören.' },
      ],
    },
    {
      zeilen: [
        'Du hast auf dem Moos gesessen und nichts getan. Und trotzdem rauscht es wieder in den Kronen.',
        'Ich habe es dir nachgemacht. Nur kurz, mit dem Bündel auf dem Rücken.',
        'Da war etwas zwischen den Schultern. Ein Ziehen. Ich hatte vergessen, dass dort etwas ist.',
      ],
      antworten: [
        { text: 'Was hast du dann getan?', erwiderung: 'Weitergesammelt, natürlich. Aber das Ziehen ist mitgekommen. Jetzt, wo ich es kenne, höre ich es.' },
        { text: 'Der Körper spricht leise.', erwiderung: 'Leise, ja. Und ich war jahrelang laut. Holz knackt, wenn man es bricht.' },
      ],
      lektion: 1,
    },
    {
      zeilen: [
        'Heute habe ich das Bündel abgestellt. Nur für zehn Atemzüge.',
        'Der Rücken hat sich sofort gemeldet. Erst hat er geklagt, dann wurde er warm.',
        'Ich dachte immer: Wenn ich es absetze, hebe ich es nie wieder auf.',
      ],
      antworten: [
        { text: 'Und, hast du es wieder aufgehoben?', erwiderung: 'Ja. Aber es war leichter. Vielleicht habe ich auch zwei Äste liegen lassen. Sag es keinem.' },
        { text: 'Zehn Atemzüge sind ein Anfang.', erwiderung: 'Morgen zwanzig. Du mit deinen paar Minuten auf dem Moos hast mich angesteckt.' },
      ],
      lektion: 3,
    },
    {
      zeilen: [
        'Hör dir den Wald an. Die Kronen, die Vögel, das Wasser unter den Wurzeln. Er flüstert wieder.',
        'Ich habe Holz für drei Winter. Ich habe nachgezählt, zum ersten Mal.',
        'Oben am Hang beginnt der Weg zum Spiegelsee. Er ist zugewachsen. Wecke ihn, dann lege ich mein Holz dort als Stufen aus.',
      ],
      antworten: [
        { text: 'Dann trägst du nichts mehr?', erwiderung: 'Nur noch, was ich brauche. Und den Rücken, den nehme ich mit. Ich spüre ihn wieder.' },
        { text: 'Kommst du mit hinauf?', erwiderung: 'Ein Stück. Jemand muss dir ja zeigen, wo die Stufen wackeln.' },
      ],
    },
  ],

  fuellsaetze: [
    'Ich muss weiter, das Holz sammelt sich nicht von selbst. Setz dich ruhig, das Moos ist weich.',
    'Hörst du das? Nein? Ich auch nicht. Früher hat es hier geflüstert.',
    'Der Wald schläft noch an vielen Stellen. Du weisst, was ihn weckt.',
  ],

  nachfrage: {
    frage: 'Was hast du gespürt?',
    antworten: [
      { text: 'Wärme oder Kribbeln', erwiderung: 'Der Körper antwortet, wenn man ihn fragt. Merke dir, wo es war.' },
      { text: 'Eine angespannte Stelle', erwiderung: 'Gut, dass du sie bemerkt hast. Sie hat vermutlich schon länger gerufen.' },
      { text: 'Fast nichts', erwiderung: 'Auch das ist gespürt. Manche Stellen brauchen ein paar Besuche, bis sie antworten.' },
    ],
  },

  saetze: {
    start: 'Der Wald steht still und grau. Kein Blatt bewegt sich, kein Vogel ruft. Hier lernst du, deinen Körper zu spüren, und mit jeder Minute kehrt der Wald zurück.',
    startWieder: 'Willkommen zurück im Flüsterwald. Er hat auf dich gewartet.',
    startFertig: 'Der Flüsterwald ist erwacht. Du kannst jederzeit hierher zurückkehren und dich setzen.',
    ersterWeg: 'Folge dem Weg in den Wald, zur Lichtsäule beim Moos.',
    licht: 'Licht bekommst du für jede Minute in Stille. Gib es bei den schwebenden Lichtern aus, um den Wald zu wecken.',
    ergebnis: 'Sieh dich um: Wo du gesessen bist, ist der Wald ein wenig wacher geworden.',
    ersteLicht: 'Du trägst jetzt Licht. Geh zu einem schwebenden Licht im Wald und wecke, was dort schläft.',
    schlussSchlaeft: 'Der Weg hinauf ist dicht zugewachsen. Wecke zuerst alles andere im Wald.',
    allesWach: 'Der ganze Wald ist wach. Der Holzsammler möchte mit dir sprechen.',
    nochNichtWach: 'Der Wald ist noch nicht ganz wach. Wenn er überall flüstert, zeige ich dir den Weg hinauf.',
    bereit: 'Ich warte unten am Hang. Wecke den Weg, dann lege ich die Stufen.',
    ankunft: 'Die Fähre legt am Ufer des Flüsterwalds an. Grau und still stehen die Stämme vor dir.',
    ankunftWieder: 'Die Fähre legt am Ufer des Flüsterwalds an. Der Wald empfängt dich mit seinen Geräuschen.',
    ankunftZuFuss: 'Du steigst die Stufen hinab. Unter dir liegt der Flüsterwald.',
  },

  abschluss: {
    titel: 'Der Wald flüstert wieder',
    text: (minuten) =>
      `Du hast den Flüsterwald geweckt, ${minuten} Minuten lang, von der Krone bis zur Wurzel. Der Holzsammler hat sein Bündel abgesetzt und aus seinem Holz die Stufen zum Spiegelsee gelegt.`,
    wandel: 'Bisher hast du gelauscht. Jetzt beginnst du zu betrachten: Von nun an trägst du eine Laterne.',
    fein: 'Oben wartet der Spiegelsee. Der Wald bleibt offen: Die Stufen führen jederzeit hinunter, und über die Wegkarte im Wegbuch erreichst du auch das Nebeltal.',
    knopf: 'Hinauf zum Spiegelsee',
    danach: 'Die Stufen liegen fest. Oben wartet der Spiegelsee. Geh hinauf, wann immer du magst, und komm herunter, wenn dir nach Wald ist.',
  },
};

/** Die Fährfrau wartet am Anlegesteg. Sie bringt einen zurück ins Nebeltal, wenn man möchte. */
export const FAEHRFRAU_IM_WALD = {
  saetze: [
    'Ich bleibe noch ein wenig am Ufer. Das Boot und ich gewöhnen uns ans Ankommen.',
    'Hörst du ihn? Der Wald hat wieder eine Stimme. Ich höre, weiter oben soll ein See den Himmel spiegeln.',
  ],
  ja: 'Zurück ins Nebeltal',
  nein: 'Hierbleiben',
};
