# Bauplan für die Stufen 2 bis 7

Dieses Dokument legt fest, was in den kommenden Landschaften passiert. Es baut auf dem Konzept auf (sieben Landschaften, Licht als Währung, eine Figur mit einem Hindernis pro Landschaft, vier Lektionen pro Landschaft). Stufe 2 ist vollständig ausgearbeitet, die Stufen 3 bis 7 so weit, dass man sie ohne neue Grundsatzentscheide ausschreiben kann.

Für jede Landschaft gilt dasselbe Gerüst wie im Nebeltal:

- Sie beginnt schlafend (grau, gedämpft, still) und erwacht stufenlos mit jedem geweckten Ding.
- Zwei bis drei Orte der Stille, drei Übungen im Wechsel, Dauer 3, 5 oder 10 Minuten.
- Acht bis zehn weckbare Dinge, einige mit Voraussetzung. Das letzte braucht alle anderen und das vierte Gespräch.
- Eine Figur mit vier Gesprächen. Lektion 0 kommt nach der ersten Meditation, Lektion 2 nach der dritten, die Lektionen 1 und 3 aus dem zweiten und dritten Gespräch.
- Der Abschluss ist ein gemeinsamer Weg mit der Figur in die nächste Landschaft, kein Abspann.
- Weltlich und poetisch, keine religiösen Begriffe. Niemand wird bestraft, nichts läuft ab.

Jede Landschaft bekommt eine eigene Besonderheit beim Meditieren mit offenen Augen. Sie zeigt die Übung im Bild, ohne etwas zu verlangen. Wer nur zuschaut, verpasst nichts.

## Stufe 2: Der Flüsterwald

**Thema:** Den Körper spüren. **Rang unterwegs:** Lauschende. **Figur:** Der Holzsammler.

Gebaut (Fassung 6, Dezember 2026). Texte und Werte stehen in `src/stufen/fluesterwald.ts`, die Landschaft in `src/welten/fluesterwald.ts`, der Holzsammler in `src/figuren.ts` (`baueHolzsammler`).

### Leitgedanke

Die Körperreise geht vom Scheitel bis zu den Füssen. Der Wald erwacht auf demselben Weg, von der Krone bis zur Wurzel. Was man im eigenen Körper übt, sieht man im Wald geschehen. Der Mutterbaum im Nordwesten ist das Bild dafür: Er ist der Körper des Waldes.

### Gelände

Man kommt mit der Fähre am Südufer an. Der Wald steigt nach Norden um etwa sechs Meter an. Ein gewundener Weg führt vom Steg über das Moospolster zur Lichtung in der Mitte. Dahinter schneidet ein Hohlweg von West nach Ost durch den Wald. Man kommt nur über den Wurzelsteg hinüber. Jenseits stehen der Mutterbaum (Nordwesten) und der zugewachsene Aufstieg zum Spiegelsee (Nordosten). Der Gipfel bleibt zwischen den Stämmen sichtbar, und im Rücken sieht man über den See zurück ins erwachte Nebeltal.

Die Bäume sind hier keine Tannen, sondern hohe Laubbäume mit glatten Stämmen und einem geschlossenen Dach in 14 bis 20 Metern Höhe. Die Kamera bleibt unter dem Dach. Das Dach selbst sind grosse, weiche Laubkörper, die bei tiefer Kameraneigung den Himmel fast verdecken.

### Was erwacht

| Ding | Kosten | Braucht | Was man sieht und hört |
| --- | --- | --- | --- |
| Das Blätterdach | 10 | | Graue Kronen werden grün und beginnen sich zu wiegen. Klang: Rauschen in der Höhe |
| Die Vogelstimmen | 10 | | Kleine Vögel fliegen zwischen den Stämmen. Klang: einzelne Rufe und Antworten |
| Das Moos | 10 | | Stämme und Steine bekommen ein weiches Grün. Die Schritte der Figur leuchten kurz nach |
| Die Lichtbahnen | 15 | Blätterdach | Schräge Lichtbahnen fallen durch Lücken im Dach, darin schwebt Staub |
| Der Farngrund | 15 | | Farne rollen sich auf, der Boden wird dicht und bewegt |
| Die Klanghölzer | 15 | | Aufgehängte Hölzer in den Ästen schlagen leise an. Klang: fünf weiche Holztöne |
| Die Leuchtpilze | 15 | Moos | Pilze am Wegrand glimmen bernsteinfarben, sie sind die Laternen des Waldes |
| Der Wurzelsteg | 15 | Farngrund | Wurzeln heben sich aus dem Hohlweg und bilden einen begehbaren Steg |
| Der Mutterbaum | 20 | Wurzelsteg | Ein Licht läuft von der Krone den Stamm hinunter bis in die Wurzeln. Klang: tiefer, warmer Grundton |
| Der Weg zum Spiegelsee | 25 | alles und Gespräch 4 | Das Dickicht öffnet sich, der Holzsammler legt sein Holz als Stufen aus |

Zusammen 150 Licht, das sind etwa 50 Minuten Meditation.

### Besonderheit: das wandernde Licht

Während einer Körperreise mit offenen Augen wandert ein weiches Lichtband durch den nächsten grossen Baum und durch die Figur, im gleichen Tempo wie die Anleitung: beim Scheitel in der Krone, bei den Füssen in den Wurzeln. Bei der Übung «Vom Boden getragen» läuft es von unten nach oben. Die Anleitungszeilen sind dafür in der Reihenfolge des Körpers geschrieben. Das Gedrückthalten für den Atem aus dem Nebeltal bleibt möglich, ist hier aber Nebensache.

### Der Holzsammler

Ein kräftiger, älterer Mann, leicht gebeugt, mit einem Bündel Äste auf dem Rücken, das höher ist als er selbst. Erdfarbene Jacke, moosgrüne Mütze, grauer Bart. Sein Hindernis: Er trägt immer zu viel und spürt seinen Rücken nicht mehr.

1. Erstes Treffen: Er sammelt für einen Winter, der nie kommt, und findet es praktisch, nichts zu spüren.
2. Nach der ersten Körperreise: Er hat es nachgemacht und ein Ziehen zwischen den Schultern bemerkt. Lektion: «Der Körper spricht leise.»
3. Später: Er hat das Bündel für zehn Atemzüge abgestellt. Sichtbar wird das Bündel bei jedem Gespräch etwas kleiner. Lektion: «Was du trägst, darfst du auch absetzen.»
4. Zum Schluss: Er hat zum ersten Mal nachgezählt und merkt, dass es reicht. Aus seinem Holz werden die Stufen zum Spiegelsee.

Gebaut wird er mit denselben Bausteinen wie die Fährfrau (`baueKopf`, `Glied`, `aufKopf` in `src/figuren.ts`). Neu sind das Bündel als eigener Körper mit einem Wert von 1 bis 0 für seine Grösse und eine gebeugte Haltung, die sich mit jedem Gespräch aufrichtet.

Die Fährfrau bleibt am Anlegesteg und bringt einen auf Wunsch jederzeit ins Nebeltal zurück. Ihre zwei Sätze (vor und nach der Hälfte des Weckens) stehen unter `FAEHRFRAU_IM_WALD`. So gebaut im Dezember 2026; die frühere Idee, dass sie weiterfährt, ist verworfen, damit der Rückweg immer offen bleibt.

### Abschluss

Der Holzsammler setzt das Bündel ab und legt die Äste als Stufen den Hang hinauf. Man steigt gemeinsam hoch. Oben sieht man durch die Stämme zurück auf den Wald, den See und das Nebeltal, alle erwacht. Beim Gong oben leuchtet zum ersten Mal die Laterne der Wanderfigur auf. Der Knopf der Abschlusskarte führt hinauf zum Spiegelsee. Der Holzsammler steht danach ohne Bündel an der Lichtung, die Stufen bleiben liegen, und oben auf den Stufen führt ein Knopf jederzeit wieder zum See.

### Farbwelt und Klang

Schlafend: graugrün, stumpf, kaum Kontrast, kein Laut ausser einem gelegentlichen Knarren. Erwacht: tiefes Grün, goldene Lichtbahnen, kühle blaugrüne Schatten, Bernstein als Akzent (Pilze, Hölzer). Die Werte stehen unter `farben`. Der Klang baut sich in Schichten auf wie im Nebeltal: Rauschen, Vogelrufe, Holztöne in einer Fünftonreihe, Wasser unter den Wurzeln, Grundton des Mutterbaums.

## Stufe 3: Der Spiegelsee

**Thema:** Gedanken ziehen lassen. **Rang unterwegs:** Betrachtende (die Figur trägt jetzt eine Laterne). **Figur:** Der Wolkenzähler.

Gebaut (Fassung 7, Dezember 2026). Texte und Werte in `src/stufen/spiegelsee.ts`, die Landschaft in `src/welten/spiegelsee.ts`, der Wolkenzähler in `src/figuren.ts` (`baueWolkenzaehler`). Was beim Bauen festgelegt wurde, steht unter «So gebaut» am Ende dieses Abschnitts.

- **Gelände:** Ein hoch gelegener, kreisrunder See in einer Felsmulde. Ein Uferweg führt ganz herum, Trittsteine führen zu einer kleinen Insel mit einer Weide. Schlafend ist das Wasser matt und trüb und spiegelt nichts.
- **Übungen:** «Gedanken wie Wolken» (kommen sehen, ziehen lassen), «Leise benennen» (jedem Gedanken das Wort «Denken» geben und zurückkehren), «Blätter auf dem Wasser» (jeden Gedanken auf ein Blatt legen und treiben lassen).
- **Besonderheit:** Mit offenen Augen ziehen Wolken über den Himmel und ihr Spiegelbild über den See. Tippt man eine an, hält man sie nicht fest: Sie bekommt einen hellen Rand und löst sich im Weiterziehen auf. Ohne Tippen ziehen sie von selbst vorbei. Es gibt nichts zu sammeln.
- **Weckbar (9):** Die Windstille, Das klare Wasser, Das Schilf, Die Seerosen, Die Libellen, Die Trittsteine (führen zur Insel, zweiter Ort der Stille), Die Inselweide, Der Spiegel (der See spiegelt Himmel und Gipfel vollständig), zum Schluss Der Felspfad zur Windebene.
- **Der Wolkenzähler:** Ein hagerer Mann mit einem dicken Buch, der jede Wolke aufschreiben will. (1) Er verzählt sich, sobald man ihn anspricht, und ist verzweifelt. (2) Er merkt, dass die Wolke, die er verpasst hat, trotzdem schön war. Lektion 1. (3) Er lässt eine Buchseite als Schiffchen auf dem Wasser treiben. Lektion 3. (4) Er klappt das Buch zu und schaut zum ersten Mal einfach hinauf.
- **Lektionen:** «Gedanken sind Wetter, nicht der Himmel.» · «Du musst einen Gedanken nicht zu Ende denken.» · «Ein Wort schafft Abstand: Das ist ein Gedanke.» · «Was du nicht festhältst, kann weiterziehen.»
- **Wiedersehen:** Die Fährfrau liegt mit dem Boot am Ufer. Sie fährt einen zur Insel, bevor die Trittsteine geweckt sind.
- **Farbwelt:** Silberblau, Weiss, ein blasses Rosa am Horizont. Sehr ruhig, viel Himmel.
- **Technik:** Der See braucht eine echte Spiegelung (Szene ein zweites Mal von unten gerendert, halbe Auflösung, auf Stufe «Einfach» die bisherige vorgetäuschte). Die Wolken sind eine Schicht im Himmelsmaterial, die auch im Wasser erscheint. Das weiche Rauschen (`wolkig` in `src/material.ts`) ist dafür schon da.

**So gebaut:**

- **Gelände:** See mit 19 Metern Halbmesser auf derselben Wasserhöhe wie im Tal, Kiesufer, Uferweg rundum, silbergrüne Wiese, dahinter ein Felsrand mit Geröll, Flechten und Schneeflecken. Im Süden ein Sattel, über den der Weg aus dem Wald heraufkommt. Im Nordwesten eine Kerbe im Fels, durch die der Felspfad hinaufführt. Die Insel mit der Weide liegt westlich der Mitte, die Trittsteine kommen vom Westufer, der Steg mit Boot und Fährfrau liegt im Südosten, die Seerosen im Nordosten. Die Sonne steht im Südwesten, damit man beim Blick auf den See und den Gipfel nicht ins Licht schaut.
- **Spiegelung:** `Reflector` aus Three.js, in 35 % (Mittel) oder 50 % (Hoch) der Bildgrösse. Mit der Windstille wird das Wasser glatt, mit dem Spiegel wird die Spiegelung vollständig. Auf «Einfach» bleibt eine vorgetäuschte Spiegelung des Felsrands.
- **Wolken:** Statt einer Schicht im Himmelsmaterial sind es einzelne weiche Wolkenkörper, die von Westen nach Osten ziehen. So kann man jede einzeln antippen, und das Spiegelbild entsteht von selbst. Angetippt bekommt eine Wolke einen hellen Rand, löst sich auf, ein heller Doppelton klingt, und später kommt an anderer Stelle eine neue.
- **Meditationsblick:** Die Kamera steht beim Meditieren hinter der Figur und schaut über sie hinweg auf See und Himmel (auf der Insel unter der Weide hindurch nach Norden). Sie pendelt nur leicht.
- **Fährfrau:** Sie fährt einen zur Insel und wieder ans Ufer, vor und nach dem Wecken der Trittsteine. Die Fahrt ist ein kurzes Hellwerden, kein ganzer Ablauf.
- **Wolkenzähler:** Hager, pflaumenfarbener Mantel, senfgelber Schal, runde Brille, offenes Buch und Bleistift. Er wird mit jedem Gespräch ruhiger. Nach dem dritten treibt sein Papierschiffchen auf dem See, nach dem vierten liegt das Buch auf einem Stein und er geht zum Fuss des Felspfads. Danach steht er mit den Händen auf dem Rücken am Ufer und schaut hinauf.
- **Abschluss:** Die Steine im Geröll rücken zu Stufen zusammen, man steigt gemeinsam durch die Kerbe hinauf und sieht zurück auf den ganzen See. Die Laterne brennt heller. Solange die Windebene nicht gebaut ist, führt der Knopf zurück an den Fuss des Pfads.
- **Klang:** Der Wind wird mit der Windstille leiser. Dazu Wasser, ein feines Rascheln im Schilf und ein leiser, gläserner Ton mit dem Spiegel. Beim Legen der Felsstufen setzt sich jeder Stein mit einem dumpfen Schlag.

## Stufe 4: Die Windebene

**Thema:** Mit Unruhe umgehen. **Rang unterwegs:** Standhafte (der Umhang weht ruhig, auch im Wind). **Figur:** Das rennende Kind.

Gebaut (Fassung 8, Dezember 2026). Texte und Werte in `src/stufen/windebene.ts`, die Landschaft in `src/welten/windebene.ts`, das Windfeld in `src/material.ts`, das Kind in `src/figuren.ts` (`baueKind`). Was beim Bauen festgelegt wurde, steht unter «So gebaut» am Ende dieses Abschnitts.

- **Gelände:** Eine weite, offene Hochebene mit hohem Gras, Steinmauern und einzelnen Felsen. Schlafend peitscht ein grauer Sturm, das Gras liegt flach, die Sicht ist kurz.
- **Übungen:** «Gefühle benennen» (da ist Unruhe, da ist Ärger), «Sitzen wie ein Fels» (Böen kommen und gehen, man bleibt), «Die Welle abwarten» (einen Drang bemerken, steigen und abklingen lassen, ohne ihm zu folgen).
- **Besonderheit:** Der Wind kommt in Böen. Mit offenen Augen sieht man jede Böe als Welle durchs Gras auf sich zukommen und vorbeiziehen. Hält man gedrückt, bleibt die Figur sichtbar ruhig, und die Böe teilt sich um sie. Lässt man los, passiert nichts Schlimmes, der Umhang flattert nur.
- **Weckbar (9):** Der Windschatten (eine Mauer, erster Ort der Stille), Die Gräser (sie wiegen statt zu peitschen), Die Wimpel, Die Windräder, Die Schafgarbe, Die Steinmännchen, Die Wolkenlücke (Sonne bricht durch), Der Drachen, zum Schluss Der Pass zum Garten.
- **Das rennende Kind:** Es läuft vor dem Wind davon und bleibt nie stehen. (1) Es rennt vorbei und ruft einem nur einen Satz zu. (2) Es bleibt einen Atemzug lang neben einem stehen und wundert sich, dass nichts passiert. Lektion 1. (3) Es gibt dem Wind einen Namen: «Er ist laut, aber er tut nichts.» Lektion 3. (4) Es baut einen Drachen und geht mit dem Wind, statt vor ihm zu fliehen.
- **Lektionen:** «Ein Gefühl ist wie eine Böe. Es kommt, und es zieht vorbei.» · «Unruhe wird kleiner, wenn man stehen bleibt.» · «Du musst einem Drang nicht folgen. Er hat einen Anfang und ein Ende.» · «Benennen hilft: Da ist Unruhe.»
- **Farbwelt:** Schiefergrau und fahles Ocker, erwacht warmes Gold mit langen Schatten und schnellen Wolkenschatten über der Ebene.
- **Technik:** Ein gemeinsames Windfeld (Richtung, Böenstärke, Böenfront als wandernde Linie) für Gras, Stoff, Staub und Klang. Das Gras hat schon eine Windbewegung, sie braucht nur diese Werte. Die Figur braucht einen Wert für «Umhang weht».

**So gebaut:**

- **Gelände:** Eine Hochebene, die im Süden vom Felspfad des Spiegelsees heraufkommt (Ankunft bei 0, 41). In der Mitte der Felsbuckel (zweiter Ort der Stille), im Westen alte Steinmauern, dahinter die Kante (dritter Ort der Stille) mit dem Wolkenmeer darunter. Im Osten Hügel mit dem Drachenpfosten, im Norden ein Kamm mit einem Sattel, über den der Pass zum Garten führt. Hohes Gras überall, Wege als ausgetretene Pfade. Die Berge liegen tiefer und weiter weg als am See, nur der Gipfel im Norden ist nah. Nach Westen bleibt die Sicht offen.
- **Windfeld:** Gemeinsame Werte in `src/material.ts`: `uWindRicht` (Richtung, hier von West nach Ost), `uWindFeld` (Grundwind, Böen, Sturm, aktiv), `uStill` (Stelle, an der sich der Wind teilt), `uSchutz` (Windschatten hinter der Mauer). Die Böen sind Fronten, die alle 52 Meter mit 6,5 Metern pro Sekunde über die Ebene ziehen (`boeBei` in JavaScript, `boeAn` im Shader rechnen dasselbe). Jedes Material mit `biege` neigt sich im Wind um seinen Fuss, je höher, desto mehr, und glänzt in der Böe leicht auf. Gras, Schafgarbe, Wimpel und Figuren lesen dieselben Werte.
- **Schlafend und erwacht:** Schlafend peitscht der Sturm, das Gras liegt flach, graue Fetzen jagen vorbei. Mit den Gräsern wird der Wind zu Böen und das Gras wiegt sich. Mit der Wolkenlücke reisst die Decke auf, Sonne und schnelle Wolkenschatten ziehen über die Ebene.
- **Gedrückt halten:** Beim Meditieren mit offenen Augen teilt sich der Wind um die Sitzende, solange man gedrückt hält. Der Kreis atmet mit. Schal und Umhang beruhigen sich, das Gras rundum steht still, die Böen werden leiser. Loslassen schadet nicht, der Stoff weht nur wieder.
- **Wanderfigur:** Schal und Umhang wehen im Wind (`setzeWind`). Ab dem vierten Abschluss ist der Schal länger und hat eine Quaste (`setzeSchal`, über `wandel()` in `main.ts` zusammen mit der Laterne).
- **Das Kind:** Blaue Jacke, orange Mütze mit Bommel, rote Fäustlinge, grüne Stiefel. Vor dem ersten Gespräch rennt es eine Runde um die Mitte und kommt angerannt, wenn man nah ist, dort rennt es auf der Stelle. Nach dem zweiten Gespräch steht es still im Wind. Nach dem vierten holt es den Drachen vom Pfosten und wartet damit am Fuss des Passes.
- **Weckbares:** Der Windschatten legt die losen Steine zu einer Mauer (Stein für Stein, mit Klang), die Wimpel hängen an einer Leine zwischen zwei Stangen, sieben Windräder stehen auf einem Hügel im Osten, die Steinmännchen stapeln sich am Weg nach Norden, der Drachen steigt vom Pfosten auf. Am Pass liegt verwehtes Gras über dem Pfad, bis er geweckt ist.
- **Abschluss:** Der Wind legt sich auf dem Pfad, das Gras teilt sich nach beiden Seiten, drei Böen rauschen vorbei. Dann geht man mit dem Kind und dem Drachen über den Pass hinauf und schaut von oben über die Ebene zurück. Mit dem Gong wird der Schal länger. Solange der Garten nicht gebaut ist, führt der Knopf zurück auf die Ebene.
- **Klang:** Jede Böe, die die Figur erreicht, rauscht hörbar an (leiser mit den Gräsern und beim Gedrückthalten). Die Gräser bringen ein helleres Rauschen, die Windräder ein leises Klappern, Mauer und Steinmännchen setzen jeden Stein mit einem dumpfen Schlag.
- **Wechsel:** Vom See oben am Felspfad hinauf («Hinauf zur Windebene»), von der Ebene am Südrand hinunter («Hinunter zum Spiegelsee»), man kommt dann oben auf dem Felspfad an.

## Stufe 5: Der Garten der Begegnung

**Thema:** Freundlichkeit. **Rang unterwegs:** Freundliche (ein Tier begleitet die Figur, ein junger Fuchs). **Figur:** Die strenge Gärtnerin.

- **Gelände:** Ein ummauerter Terrassengarten am Hang, mit Beeten, Brunnen, Laube und einem alten Obstbaum. Schlafend ist er verwildert und braun.
- **Übungen:** «Gute Wünsche für dich» (Möge es mir gut gehen), «Gute Wünsche für jemand Vertrauten», «Gute Wünsche für alle» (auch für jemand Schwierigen, nur wenn man mag).
- **Besonderheit:** Nach jeder Meditation darf man ein Licht verschenken: Man wählt eines der Beete der früheren Figuren, dort wächst etwas. Es kostet nichts vom eigenen Licht. Mit offenen Augen öffnen sich bei jedem Ausatmen ringsum Blüten.
- **Weckbar (10):** Der Brunnen, Das Beet der Fährfrau, Das Beet des Holzsammlers, Das Beet des Wolkenzählers, Das Beet des Kindes, Die Laube, Der Obstbaum, Die Bienen, Die Bank am Brunnen (zweiter Ort der Stille), zum Schluss Das Gartentor zum Sternenpass. Mit jedem Beet trifft die dazugehörige Figur im Garten ein.
- **Die strenge Gärtnerin:** Sie findet an jeder Blume einen Fehler. (1) Sie bemängelt die erste Blume, die man geweckt hat. (2) Sie gibt zu, dass sie mit ihrem eigenen Beet am härtesten ist. Lektion 1. (3) Sie lässt eine krumme Blume stehen. Lektion 3. (4) Sie pflanzt zum ersten Mal etwas nur für sich.
- **Lektionen:** «Ein Wunsch ist keine Leistung. Er darf einfach gemeint sein.» · «Freundlichkeit beginnt bei dir selbst.» · «Auch wer dich ärgert, möchte, dass es ihm gut geht.» · «Krumm gewachsen ist auch gewachsen.»
- **Farbwelt:** Die bunteste Landschaft. Warmes Abendlicht, viele Blütenfarben, Terrakotta.
- **Technik:** Alle bisherigen Figuren stehen gleichzeitig in einer Szene, darum sollte jede Figur ein eigenes Modul sein. Der Fuchs folgt der Figur mit Abstand und setzt sich beim Meditieren daneben.

## Stufe 6: Der Sternenpass

**Thema:** Weite. **Rang unterwegs:** Weite (ein Lichtschweif folgt der Bewegung). **Figur:** Der Sternsucher.

- **Gelände:** Ein Hochpass bei Nacht, Schnee, Felsbögen, ein kleines Feuer. Schlafend ist der Himmel schwarz und leer.
- **Übungen:** «Lauschen ohne Ziel» (alle Geräusche kommen und gehen lassen), «Der weite Himmel» (Aufmerksamkeit so weit wie der Himmel, alles hat darin Platz), «Einfach sitzen» (ohne Anker, fast ohne Worte).
- **Besonderheit:** Es gibt nichts zu tun. Die Anleitung wird sparsam, zwischen den Zeilen liegt viel Stille. Mit offenen Augen füllt sich der Himmel langsam mit Sternen, ohne dass man etwas dafür tut.
- **Weckbar (9):** Die ersten Sterne, Das Feuer am Pass, Der Mond, Das Glitzern im Schnee, Die Windbänder, Die Sternschnuppen, Die Milchstrasse, Das Nordlicht, zum Schluss Der Grat zum Gipfel.
- **Der Sternsucher:** Er sucht mit dem Fernrohr den einen besonderen Stern. (1) Er schaut nur durchs Rohr und sieht den Himmel nicht. (2) Er hat eine Sternschnuppe verpasst, die man selbst gesehen hat. Lektion 1. (3) Er legt das Fernrohr für eine Nacht zur Seite. Lektion 3. (4) «Es gibt keinen besonderen. Sie sind alle da.»
- **Lektionen:** «Gewahrsein ist schon da, bevor du es suchst.» · «Es gibt nichts zu erreichen.» · «Alles darf kommen, alles darf gehen.» · «Weite hat Platz für alles, auch für Unruhe.»
- **Farbwelt:** Tiefes Indigo, türkisgrünes Nordlicht, ein warmer Punkt Feuer.
- **Technik:** Nachtlicht (Mond als Hauptlicht, wenig Umgebungslicht, eigene Belichtung pro Landschaft), Sternenfeld und Nordlicht im Himmelsmaterial, stärkerer Schein.

## Stufe 7: Der Gipfel

**Thema:** Heimkehr in den Alltag. **Rang:** Heimgekehrte (die Figur leuchtet von innen). **Figuren:** Alle.

- **Gelände:** Der Gipfel, den man seit dem Nebeltal sieht. Ein kleines Plateau im Morgenlicht mit Blick auf alle sechs Landschaften.
- **Übung:** Freie Praxis mit frei gewählter Dauer von 1 bis 30 Minuten, wahlweise still oder mit einer beliebigen früheren Übung.
- **Weckbar:** Statt Dinge weckt man sechs Ausblicke, einen pro Landschaft. Jeder lässt die entsprechende Landschaft in der Ferne aufleuchten. Dazu der Steinmann: An jedem Tag, an dem man meditiert, legt man einen Stein dazu. Er wächst über Wochen und ist die einzige Anzeige für Regelmässigkeit. Zum Schluss Der Weg hinunter.
- **Begegnung:** Alle sechs Figuren kommen nacheinander herauf. Jede ist inzwischen selbst unterwegs und gibt einem einen Satz und eine Alltagsübung mit.
- **Lektionen:** «Die Übung gehört in den Alltag.» · «Ein Atemzug genügt, um anzukommen.» · «Du kannst jederzeit neu beginnen.» · «Der Weg ist nicht zu Ende. Er ist jetzt deiner.»
- **Abschluss:** Kein Ende. Man geht hinunter und kann von da an über eine Wegkarte im Wegbuch jede Landschaft betreten und dort meditieren.
- **Technik:** Die sechs Landschaften als stark vereinfachte Fernansichten, Wegkarte zum Wechseln, freier Zeitgeber.

## Was über alle Stufen hinweg gilt

- **Wegbuch:** Bekommt pro Landschaft eine Seite mit ihren vier Lektionen und ab Stufe 2 eine Wegkarte. Abgeschlossene Landschaften kann man über die Karte jederzeit wieder betreten.
- **Licht:** Bleibt eine einzige Währung über alle Landschaften. Die Kosten steigen leicht (125, 150, 160, 170, 185, 180 Licht).
- **Regelmässigkeit:** Wer an mehreren Tagen kommt, sieht einen wärmeren Himmel. Pausen kosten nichts. Das ist im Konzept zugesagt und noch nicht gebaut.
- **Stimme:** Laut Entscheid ab Stufe 3 als Möglichkeit. Bis dahin Text, Gong und Klang.
- **Reihenfolge beim Bauen:** Der Umbau auf mehrere Landschaften und Stufe 2 sind gebaut (siehe `docs/uebergabe.md`). Seit dem 5. Dezember 2026 baut Claude Stufe für Stufe weiter, ohne Paulos Rückmeldung abzuwarten. Paulo spielt alles am Schluss.
