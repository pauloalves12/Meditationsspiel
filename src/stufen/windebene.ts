// Stufe 4: Die Windebene. Thema: Mit Unruhe umgehen. Figur: das rennende Kind.
//
// Lage (Norden ist -z, der Wind kommt von Westen und weht nach Osten):
//   z = +42          Ankunft im Süden, oben am Felspfad vom Spiegelsee
//   (-14.5, 20..33)  Eine niedrige Mauer von Nord nach Süd; im Windschatten dahinter der erste Ort der Stille
//   (6, 0)           Der Felsbuckel mitten in der Ebene, zweiter Ort der Stille
//   (-40, -16)       Die Kante im Westen, unter ihr ein Wolkenmeer; dritter Ort der Stille
//   (12, 16)         Das rennende Kind läuft hier im Kreis
//   (2, -34)         Fuss des Passes zum Garten im Norden

import type { StufenInhalt } from './typen';

export const WINDEBENE: StufenInhalt = {
  id: 'windebene',
  nummer: 4,
  name: 'Die Windebene',
  thema: 'Mit Unruhe umgehen',
  rang: 'Standhafte',
  begegnung: 'Das rennende Kind',
  begegnungOrt: [12, 16],
  start: [0, 42],

  weckbar: [
    { id: 'windschatten', name: 'Der Windschatten', akk: 'Den Windschatten', kosten: 15, x: -14.5, z: 26, radius: 10, geweckt: 'Die Mauer schliesst ihre Lücken. Dahinter wird es still.', stehen: [-11.5, 31] },
    { id: 'graeser', name: 'Die Gräser', akk: 'Die Gräser', mehrzahl: true, kosten: 20, x: 0, z: 10, radius: 30, geweckt: 'Das Gras richtet sich auf. Es wiegt sich, statt zu peitschen.', stehen: [4, 31] },
    { id: 'wimpel', name: 'Die Wimpel', akk: 'Die Wimpel', mehrzahl: true, kosten: 15, x: 19, z: 13, radius: 9, geweckt: 'Bunte Wimpel flattern an der Leine. Sie zeigen, woher der Wind kommt.', stehen: [15.4, 12.8] },
    { id: 'windraeder', name: 'Die Windräder', akk: 'Die Windräder', mehrzahl: true, kosten: 20, x: 31, z: 6, radius: 12, geweckt: 'Die kleinen Windräder drehen sich und klappern leise.', stehen: [26, 7] },
    { id: 'schafgarbe', name: 'Die Schafgarbe', akk: 'Die Schafgarbe', kosten: 15, x: -26, z: 6, radius: 13, geweckt: 'Zwischen den Halmen öffnen sich weisse Dolden. Sie duften herb.', stehen: [-21, 11] },
    { id: 'steinmaennchen', name: 'Die Steinmännchen', akk: 'Die Steinmännchen', mehrzahl: true, kosten: 20, x: -3, z: -20, radius: 13, geweckt: 'Steine stapeln sich zu kleinen Türmen. Sie stehen, auch wenn es weht.', stehen: [-2, -14] },
    { id: 'wolkenluecke', name: 'Die Wolkenlücke', akk: 'Die Wolkenlücke', kosten: 20, x: -4, z: -2, radius: 40, braucht: 'graeser', geweckt: 'Die Wolkendecke reisst auf. Goldenes Licht fällt über die Ebene.', stehen: [-5, -3] },
    { id: 'drachen', name: 'Der Drachen', akk: 'Den Drachen', kosten: 20, x: 23, z: -18, radius: 9, braucht: 'wimpel', geweckt: 'Ein Drachen steigt in den Wind. Seine Schnur ist am Pfosten festgebunden.', stehen: [20, -13] },
    { id: 'pass', name: 'Der Pass zum Garten', akk: 'Den Pass zum Garten', kosten: 25, x: 3, z: -42, radius: 14, geweckt: 'Auf dem Pfad legt sich der Wind. Das Gras beugt sich zur Seite und gibt den Weg frei.', stehen: [1, -31] },
  ],
  schluss: 'pass',
  sperrsatz: 'Der Pass ist verweht. Das Kind kennt den Weg, sprich zuerst mit ihm.',

  orte: [
    { name: 'Im Windschatten', x: -12.5, z: 26 },
    { name: 'Auf dem Felsbuckel', x: 6, z: 0 },
    { name: 'An der Kante', x: -40, z: -16 },
  ],

  uebungen: [
    {
      titel: 'Gefühle benennen',
      einleitung:
        'Setz dich hin und spüre, wie es dir gerade geht. Vielleicht ist da Unruhe, Ärger, Freude oder Müdigkeit. Du musst nichts ändern. Du gibst dem, was da ist, nur einen leisen Namen.',
      zeilen: [
        'Spüre ein paar Atemzüge lang, wie du sitzt. Der Wind streicht um dich herum.',
        'Frag dich leise: Wie geht es mir gerade? Warte, was sich meldet.',
        'Wo im Körper spürst du es? Im Bauch, in der Brust, in den Schultern?',
        'Gib ihm einen Namen. Sag innerlich: «Da ist Unruhe.» Oder: «Da ist Ärger.»',
        'Das Gefühl darf bleiben. Du musst es weder wegschicken noch festhalten.',
        'Verändert es sich, wenn du es benennst? Wird es lauter, leiser, anders?',
        'Kommt ein neues Gefühl, benenne auch dieses. Eines nach dem anderen.',
        'Spüre zum Schluss wieder den Atem. Er war die ganze Zeit da, unter allem Wetter.',
      ],
    },
    {
      titel: 'Sitzen wie ein Fels',
      einleitung:
        'Setz dich aufrecht und schwer hin, wie ein Fels auf der Ebene. Böen kommen und gehen, und der Fels bleibt, wo er ist. Du darfst spüren, wie es um dich weht.',
      zeilen: [
        'Spüre den Boden unter dir. Dein Gewicht sinkt nach unten, ganz von selbst.',
        'Richte dich auf, ohne steif zu werden. Wie ein Fels, der ruhig daliegt.',
        'Gedanken und Gefühle kommen wie Böen. Manche sind sanft, manche reissen an dir.',
        'Du musst nicht mitgehen. Lass die Böe um dich herumwehen.',
        'Spüre, wie sie stärker wird, ihren höchsten Punkt erreicht und wieder nachlässt.',
        'Zwischen zwei Böen ist es still. Ruhe dich dort einen Atemzug lang aus.',
        'Hat dich eine Böe mitgenommen? Kehre zurück und setz dich wieder schwer hin.',
        'Bleib noch ein wenig sitzen. Der Wind zieht weiter. Du bleibst.',
      ],
    },
    {
      titel: 'Die Welle abwarten',
      einleitung:
        'Manchmal spürt man einen Drang: aufstehen, etwas nachsehen, sich kratzen, davonlaufen. In dieser Übung bemerkst du so einen Drang und schaust zu, wie er steigt und wieder abklingt, ohne ihm zu folgen.',
      zeilen: [
        'Setz dich bequem hin und atme ruhig. Lass den Körper zur Ruhe kommen.',
        'Bald meldet sich vielleicht ein Drang. Ein Jucken, der Wunsch, dich zu bewegen, ein Gedanke, der drängt.',
        'Bemerke ihn und sag leise: «Da ist ein Drang.»',
        'Folge ihm noch nicht. Schau zu, wie er stärker wird, wie eine Welle, die anrollt.',
        'Atme ruhig weiter. Jede Welle hat einen höchsten Punkt.',
        'Spüre, wie sie danach wieder kleiner wird. Ein Drang hat einen Anfang und ein Ende.',
        'Bist du ihm doch gefolgt? Das ist in Ordnung. Beim nächsten Mal schaust du wieder zu.',
        'Spüre zum Schluss, wie ruhig du jetzt sitzt, nach der Welle.',
      ],
    },
  ],

  lektionen: [
    {
      satz: 'Ein Gefühl ist wie eine Böe. Es kommt, und es zieht vorbei.',
      alltag: 'Wenn dich heute etwas aufwühlt, sag leise «Das ist eine Böe» und spüre drei Atemzüge lang, wie sie sich verändert.',
      quelle: 'Nach deiner ersten Stille im Wind',
    },
    {
      satz: 'Unruhe wird kleiner, wenn man stehen bleibt.',
      alltag: 'Bleib heute mitten in einer eiligen Minute einmal stehen. Spüre die Füsse am Boden, bevor du weitergehst.',
      quelle: 'Vom rennenden Kind',
    },
    {
      satz: 'Du musst einem Drang nicht folgen. Er hat einen Anfang und ein Ende.',
      alltag: 'Wenn du heute nach dem Telefon greifen willst, ohne es zu brauchen, warte drei Atemzüge. Schau, was mit dem Drang geschieht.',
      quelle: 'Nach deiner dritten Stille im Wind',
    },
    {
      satz: 'Benennen hilft: Da ist Unruhe.',
      alltag: 'Gib heute einem Gefühl einen Namen, sobald du es bemerkst. «Da ist Ärger.» «Da ist Freude.» Mehr musst du nicht tun.',
      quelle: 'Vom rennenden Kind',
    },
  ],

  gespraeche: [
    {
      zeilen: [
        'Nicht stehen bleiben! Der Wind holt dich sonst!',
        'Ich renne schon den ganzen Tag, rundherum, immer im Kreis. Wenn ich anhalte, wirft er mich um.',
        'Du stehst ja einfach da. Hast du keine Angst?',
      ],
      antworten: [
        { text: 'Ein bisschen. Ich bleibe trotzdem.', erwiderung: 'Komisch. Vielleicht probiere ich das auch mal. Später! Jetzt muss ich rennen!' },
        { text: 'Wovor rennst du denn davon?', erwiderung: 'Vor dem Wind natürlich! Er ist so laut. Und so gross. Ich muss weiter!' },
      ],
    },
    {
      zeilen: [
        'Ich bin vorhin stehen geblieben. Einfach so, einen ganzen Atemzug lang.',
        'Der Wind hat an mir gezogen und gezerrt. Und dann … ist nichts passiert. Gar nichts.',
        'Ich stand einfach da, und er ist um mich herumgeweht. Wie um einen Stein.',
      ],
      antworten: [
        { text: 'Wie hat sich das angefühlt?', erwiderung: 'Erst hat es im Bauch gekribbelt. Dann ist das Kribbeln kleiner geworden. Seltsam, oder?' },
        { text: 'Das war mutig.', erwiderung: 'Findest du? Ich hatte trotzdem Angst. Vielleicht geht beides zusammen.' },
      ],
      lektion: 1,
    },
    {
      zeilen: [
        'Ich habe dem Wind einen Namen gegeben. Er heisst Brausebart.',
        'Brausebart ist laut, aber er tut nichts. Er will nur, dass alle merken, dass er da ist.',
        'Und das Kribbeln im Bauch heisst Zappel. Wenn ich sage «Da ist Zappel», wird es gleich ein bisschen ruhiger.',
      ],
      antworten: [
        { text: 'Gute Namen.', erwiderung: 'Gell? Brausebart hat gerade geschnaubt. Ich glaube, er mag seinen Namen.' },
        { text: 'Ist Zappel gerade da?', erwiderung: 'Ein bisschen. Er sitzt ganz unten im Bauch. Aber er muss nicht bestimmen, wohin ich renne.' },
      ],
      lektion: 3,
    },
    {
      zeilen: [
        'Hast du den Drachen am Pfosten gesehen? Ich habe ihn zerrissen in der Mauer gefunden und geflickt. Und jetzt fliegt er!',
        'Früher bin ich vor dem Wind davongerannt. Jetzt lasse ich ihn den Drachen tragen.',
        'Im Norden führt ein Pass über den Kamm, aber er ist ganz verweht. Ich hole den Drachen und warte unten am Pass. Wecke ihn, dann gehen wir zusammen hinüber. Ich renne auch nicht, versprochen.',
      ],
      antworten: [
        { text: 'Darf ich die Schnur halten?', erwiderung: 'Klar! Aber nicht zu fest. Er zieht, und du lässt ihn ziehen. Das ist der ganze Trick.' },
        { text: 'Wohin führt der Pass?', erwiderung: 'Zu einem Garten, sagt man. Dort soll es nach Äpfeln riechen. Ich war noch nie dort, ich bin ja immer nur im Kreis gerannt.' },
      ],
    },
  ],

  offenHinweis: ' Über die Ebene rollen Böen. Solange du gedrückt hältst, teilen sie sich um dich.',

  fuellsaetze: [
    'Schneller, schneller! Er ist direkt hinter mir!',
    'Hui! Hast du die Böe gesehen? Die war riesig!',
    'Ich kann nicht reden, ich muss rennen! Später vielleicht!',
  ],

  nachfrage: {
    frage: 'Wie war der Wind in dir?',
    antworten: [
      { text: 'Stürmisch', erwiderung: 'Dann bist du sitzen geblieben, obwohl es gestürmt hat. Das ist nicht wenig.' },
      { text: 'Mal stark, mal schwach', erwiderung: 'So ist Wind. Er kommt in Böen, und dazwischen wird es still.' },
      { text: 'Fast windstill', erwiderung: 'Schön. Merk dir, wie sich das anfühlt. Du kannst dich daran erinnern, wenn es wieder weht.' },
    ],
  },

  saetze: {
    start: 'Über dem See liegt eine weite Hochebene. Ein grauer Sturm fegt darüber, und das Gras liegt flach. Hier lernst du, mit Unruhe umzugehen, und mit jeder Minute wird der Wind freundlicher.',
    startWieder: 'Willkommen zurück auf der Windebene. Der Wind ist schon da und wartet.',
    startFertig: 'Die Windebene ist erwacht. Der Drachen steht im Wind, und du kannst dich jederzeit hierher setzen.',
    ersterWeg: 'Folge der Lichtsäule zur Mauer. Dahinter ist es ruhiger.',
    licht: 'Licht bekommst du für jede Minute in Stille. Gib es bei den schwebenden Lichtern aus, um die Ebene zu wecken.',
    ergebnis: 'Sieh dich um: Wo du gesessen bist, wiegt sich das Gras ein wenig ruhiger.',
    ersteLicht: 'Du trägst jetzt Licht. Geh zu einem schwebenden Licht und wecke, was dort schläft.',
    schlussSchlaeft: 'Der Pass ist verweht. Wecke zuerst alles andere auf der Ebene.',
    allesWach: 'Die ganze Ebene ist wach. Das Kind möchte dir etwas zeigen.',
    nochNichtWach: 'Ich habe etwas gefunden, aber der Wind ist noch zu wild dafür. Weck die ganze Ebene, dann zeige ich es dir.',
    bereit: 'Ich warte unten am Pass. Weck ihn, dann gehen wir zusammen hinüber.',
    ankunft: 'Oben am Felspfad öffnet sich eine weite Ebene. Ein grauer Sturm fegt darüber, das Gras liegt flach.',
    ankunftWieder: 'Die Windebene liegt weit und offen vor dir. Der Wind streicht durchs Gras.',
  },

  abschluss: {
    titel: 'Der Wind trägt',
    text: (minuten) =>
      `Du hast die Windebene geweckt, ${minuten} Minuten lang, Böe um Böe. Das Kind hat aufgehört zu rennen und ist mit dir zum Pass hinaufgegangen, den Drachen hoch im Wind.`,
    wandel: 'Bisher hast du standgehalten. Jetzt lernst du, freundlich zu sein: Dein Schal ist länger geworden und weht ruhig im Wind.',
    fein: 'Der Garten der Begegnung folgt in der nächsten Etappe. Bis dahin bleibt die Ebene offen, und über die Wegkarte im Wegbuch erreichst du auch See, Wald und Tal.',
    knopf: 'Zurück auf die Ebene',
    danach: 'Der Garten ist noch nicht so weit. Bis dahin lassen wir den Drachen steigen. Setz dich, wann immer du magst!',
  },
};
