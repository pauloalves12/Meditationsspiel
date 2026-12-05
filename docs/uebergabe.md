# Übergabe: Stand und nächste Schritte

Stand vom 5. Dezember 2026, abends. Dieses Dokument ist für alle gedacht, die am Spiel weiterbauen, auch ohne die bisherige Unterhaltung zu kennen.

## Wo das Spiel steht

- **Stufe 1, das Nebeltal, ist fertig und spielbar.** Zwei Orte der Stille, acht weckbare Dinge, die Fährfrau mit vier Gesprächen, Wegbuch mit vier Lektionen, gemeinsame Überfahrt als Abschluss. Die Überfahrt endet jetzt am Steg des Flüsterwalds.
- **Stufe 2, der Flüsterwald, ist gebaut und spielbar** (Fassung 6). Drei Orte der Stille, zehn weckbare Dinge, der Holzsammler mit vier Gesprächen, Körperreise mit einem Lichtband, das durch den nächsten Baum und um die Figur läuft, Aufstieg über die Stufen aus seinem Holz als Abschluss. Die Fährfrau wartet am Anlegesteg und bringt einen zurück ins Nebeltal, die Wegkarte im Wegbuch führt in beide Richtungen.
- **Stufe 3, der Spiegelsee, ist gebaut und spielbar** (Fassung 7). Drei Orte der Stille (Uferstein, Unter der Weide auf der Insel, Felsbank), neun weckbare Dinge, der Wolkenzähler mit vier Gesprächen, echte Spiegelung des Himmels im See, Wolken, die man während der Meditation antippen und auflösen kann (am Himmel oder im Wasser), die Fährfrau, die einen zur Insel und zurück fährt, und der Felspfad als Abschluss. Vom Wald steigt man zu Fuss über die Stufen hinauf, vom See zu Fuss über den Sattel hinunter. Ab hier trägt die Wanderfigur eine Laterne, nach dem See brennt sie heller.
- **Stufe 4, die Windebene, ist gebaut und spielbar** (Fassung 8). Drei Orte der Stille (Im Windschatten, Auf dem Felsbuckel, An der Kante), neun weckbare Dinge, das rennende Kind mit vier Gesprächen, ein gemeinsames Windfeld mit Böen, die als Wellen durchs Gras rollen, beim Meditieren teilt sich der Wind um die Figur, solange man gedrückt hält. Abschluss: Das Gras gibt den Pass frei, man geht mit dem Kind und seinem Drachen hinauf. Vom See zu Fuss den Felspfad hinauf, von der Ebene am Südrand hinunter. Nach der Windebene trägt die Figur einen längeren Schal.
- **Die Stufen 5 bis 7 sind in `docs/stufen.md` festgelegt** (Gelände, Übungen, Besonderheit, weckbare Dinge, Figur mit vier Schritten, Lektionen, Farbwelt, Technik).
- Der ganze Code liegt auf dem Zweig `claude/project-thread-n1axzn`. Das Repository war leer, darum gibt es keinen Hauptzweig und keinen Pull Request.

Paulos Vorgaben: immer Deutsch in Schweizer Schreibweise, Qualität vor Geschwindigkeit, bei Grösserem erst Konzept und dann sein Go, eigenständige Gestaltung (kein bestehendes Spiel nachbauen), weltlich und poetisch. Er achtet stark auf das Aussehen und schickt Bildschirmfotos mit Mängeln. Fehler gezielt im bestehenden Code beheben, nicht neu schreiben. Neue Landschaften halten sich an die Gestaltung des Nebeltals und nehmen dessen Bausteine (Wasser, Gras, Himmel) mit. Seit dem 5. Dezember 2026 gilt: Stufe für Stufe weiterbauen, pro Tag ein Teil, ohne seine Rückmeldung abzuwarten. Er spielt alles am Schluss.

## Befehle

```bash
npm install
npm run dev              # Entwicklungsserver, Testmodus mit ?schnell, Grafikstufe mit ?q=0|1|2
npx tsc --noEmit         # Typprüfung
npm run build            # dist/
npm run build:single     # dist-single/index.html, alles in einer Datei
python3 werkzeug/artifact.py   # macht daraus dist-single/artifact.html zum Veröffentlichen
```

Die veröffentlichte Fassung ist `dist-single/artifact.html` (ohne doctype, html, head und body, Titel zuerst). Wird sie immer unter derselben Adresse neu veröffentlicht, bleibt Paulos Link gleich.

## Wie das Spiel gebaut ist

Alles wird im Code erzeugt, es gibt keine Bild-, Modell- oder Tondateien. Die Dateien sind in der README aufgelistet. Die wichtigsten Mechanismen:

- **Schlafen und Erwachen** (`src/material.ts`): Jedes Material der Welt kommt aus `wachMaterial` oder `eigenMaterial` und liest dieselben gemeinsamen Werte `u`. `uFlecken` ist eine Liste von Kreisen (Ort, Radius, Stärke), in denen die Welt wach ist, `uGlobal` der Gesamtfortschritt von 0 bis 1. Schlafend heisst entsättigt, dunkler, dichter Nebel. Ein Ding wecken heisst nur: seinen Fleck weich auf 1 fahren (`Welt.setzeGeweckt`).
- **Kleine Lichter** (`uLichter`): Laternen, Funke und Bootslaterne beleuchten ihre Umgebung im Material, ohne echte Lichtquellen.
- **Nebel und Himmel**: Der Nebel hat einen Startabstand, fällt mit der Höhe ab und geht in der Ferne in die Himmelsfarbe über. Dadurch wirken Berge bläulich und der Gipfel ragt aus dem Nebel.
- **Rauschen**: `weichRausch` (mit Gefälle), `wolkig` und `weich` (Werte von 0 bis 1, direkter Ersatz für `rausch`). Das einfache `rausch` hat ein sichtbares Raster und wird in den Schattierungen nur noch für den Umriss der Waldspiegelung gebraucht.
- **Figuren** (`src/figuren.ts`): `baueKopf` (Gesicht, Augen einzeln zum Blinzeln), `Glied` (Arm oder Bein mit zwei Knochen, man gibt nur Wurzel, Ziel und Beugerichtung an), `rockFall` (Rock, der sich beim Sitzen legt). Haltungen sind Mischungen aus Zielpunkten für Stehen, Gehen und Sitzen.
- **Ablauf** (`src/main.ts`): Zustände `frei`, `tafel`, Meditation, Rückkehr, Finale. Die Kamera kreist frei (`sicht`), mit eigenen Einstellungen für Gespräch, Meditation und Finale.
- **Grafikstufen**: 0 ohne Schatten und Nachbearbeitung, 1 und 2 mit. Automatik schaltet bei Ruckeln zurück.
- **Klang** (`src/audio.ts`): Jedes geweckte Ding schaltet eine Schicht dazu (`Klang.schicht`).

## Mehrere Landschaften

- **Inhalt:** `src/stufen/` hält pro Landschaft einen `StufenInhalt` (Form in `typen.ts`), `STUFEN` in `index.ts` die Reihenfolge. `main.ts` liest alles über `inhalt` und den Spielstand der Landschaft über `gebiet`.
- **Spielstand** (`src/save.ts`): Schlüssel `der-stille-weg-v2`, gemeinsam `licht`, `minuten`, `sitzungen`, `stufe`, dazu `gebiete[id]` mit `geweckt`, `lektionen`, `gespraech`, `blumen`, `ort`, `fertig`, `sitzungen`, `minuten`. Ein alter Stand unter `v1` wird ins Nebeltal übernommen.
- **Welten:** `src/grundwelt.ts` ist die gemeinsame Grundlage (Licht, Schatten, Himmel, Nebel, Wecken, Orte mit Lichtsäulen, Atemblumen, Schwaden, Zeiger, Kamerasicht). `src/bausteine.ts` hat, was die Landschaften teilen: See und Bach (`seeFS`, `BACH_FS`), Boden mit Wegen (`bodenZusatz`), Gras, Felsen, Nadelbäume, Wege aus Strecken (`aufStrecke`, `aufWegLage`, `laenge`) und `NAH_AUS`. `src/welten/nebeltal.ts`, `fluesterwald.ts`, `spiegelsee.ts` und `windebene.ts` erben von `Grundwelt` und bringen nur ihr Eigenes mit.
- **Haken der Grundwelt**, die eine Landschaft überschreiben kann: `setzeBegegnung(n, fertig, weich)` (die Figur nach n Gesprächen), `ankunftVon(id)` (wo man steht, wenn man zu Fuss aus Landschaft `id` kommt), `meditationsBlick(x, z)` (feste Blickrichtung und Abstand der Kamera beim Meditieren), `uebergaenge` (Stellen, an denen ein Knopf in die Nachbarlandschaft führt), `windKraft` (Lautstärke des Winds), `himmelRosa` (Farbe am Horizont), `himmelZug` (Wolken am Himmel verschieben und aufreissen), `klaenge` (Geräusche, die die Landschaft selbst auslöst; `main.ts` spielt sie nach jedem Bild ab).
- **Wechsel:** `wechsle(ziel)` in `main.ts` blendet weiss, ruft `baueUm` (alte Welt freigeben, neue bauen, Nachbearbeitung und Klang umhängen) und `ankommen` (Figur an `welt.ankunftVon(vorher) ?? welt.ankunft`, Hinweis `saetze.ankunftZuFuss`, `ankunftWieder` oder `ankunft`). Zu Fuss geht es über `welt.uebergaenge`, sobald die Ziellandschaft offen ist.
- **Abschlüsse:** Im Nebeltal die Überfahrt (`starteFinale`), im Wald, am See und auf der Windebene der Aufstieg (`starteAufstieg`, Zeitplan in `taktAufstieg` in `main.ts` und in der Welt). Alle Abstände des Aufstiegs sind für den Waldhang gedacht, der nach Norden steigt. Eine andere Landschaft gibt mit `aufstiegDreh` die Richtung ihres Hangs an (Blick hinunter) und mit `aufstiegZeit` Losgehen und Ankunft oben, `gedreht` dreht dann Figur und Kamera mit. Alle zeigen danach `zeigeAbschluss`. Gibt es eine nächste Landschaft, führt der Knopf hinein, sonst steht man wieder am Fuss.
- **Laterne und Schal:** `figur.setzeLaterne(0 | 1 | 2)` und `figur.setzeSchal(lang)` nach Zahl der Abschlüsse (`wandel()` in `main.ts`), beides wechselt beim Gong oben auf dem Aufstieg.
- **Wind:** Auf der Windebene setzt `main.ts` in jedem Bild `welt.setzeStille` (wo der Wind sich teilt, solange man beim Meditieren gedrückt hält) und `figur.setzeWind` (Stärke und Richtung im Raum der Figur). In allen anderen Landschaften ist das Windfeld aus (`uWindFeld.w = 0`), und `entsorge` schaltet es beim Wechsel wieder ab.

### Eine weitere Landschaft bauen

1. Texte und Werte als `StufenInhalt` in `src/stufen/<id>.ts`, in `STUFEN` eintragen.
2. `src/welten/<id>.ts` mit einer Klasse, die von `Grundwelt` erbt: `hoehe`, `begehbar`, `plattform` für alles Begehbare (Stege, Stufen), `begegnung`, `setzeBegegnung`, `taktFiguren`, `taktEigen`, `setzeGeweckt`, dazu nach Bedarf die Haken oben. Als Vorlage dient der Spiegelsee, er ist am saubersten von den Haken getrennt.
3. In `main.ts` die Klasse in `type Welt` und `baueWelt` eintragen. Endet die Landschaft mit einem Aufstieg, auch in `steigend`; sonst einen eigenen Abschluss anhängen (wie `starteFinale`).
4. Klang in `src/audio.ts`: Jedes weckbare Ding hat schon einen Ton, Besonderes kommt in `schicht` dazu (wie Schilf und Spiegel).
5. `werkzeug/pruefen/wind.cjs` und `windlauf.cjs` (oder die vom See) als Vorlage für Bilder und einen ganzen Durchgang nehmen.

## Prüfen im Browser

Die Skripte in `werkzeug/pruefen/` steuern das Spiel mit Playwright und legen Bildschirmfotos neben sich ab. Sie brauchen den Entwicklungsserver auf `http://127.0.0.1:5173` und nutzen den Testzugang `window.__spiel`, den es nur mit `?schnell` gibt (Spielstand, Figur, Sicht, feste Kamera, feste Haltung, Zeit vorspulen).

| Skript | Aufruf | Was es prüft |
| --- | --- | --- |
| `lauf.cjs` | `node lauf.cjs name 960 540 1` | Gehen, Hinsetzen, Meditation, Lektion, Wegbuch |
| `ende.cjs` | `node ende.cjs name 960 540 1` | Gespräche, Fähre wecken, Überfahrt, Rückkehr |
| `stufen.cjs` | `node stufen.cjs name 960 540` | Umschalten der Grafikstufen |
| `sicht.cjs` | `node sicht.cjs name 960 540 2 - "x,z,winkel,neigung,abstand;…"` | Ansichten von festen Standorten |
| `fest.cjs` | `node fest.cjs name 960 540 2 - "sx,sz;kx,ky,kz,bx,by,bz;…"` | Ansichten mit fester Kamera |
| `figur.cjs` | `node figur.cjs name 2 w "0,0,0;1,0,0;0,1,0;0,1,1"` | Figur aus vier Richtungen (`w` Wanderfigur: Schritt, Sitz, Bank; `f` Fährfrau: geht, stakt), danach `kachel.py` |
| `rede.cjs`, `sitz.cjs` | `node rede.cjs name 960 540 2 wach` | Nahansicht von Gespräch und Meditation |
| `bau.cjs` | `node bau.cjs` | Die gebaute Einzeldatei startet ohne Fehler |
| `wald.cjs` | `node wald.cjs name 960 540 2 alle 4 1 "start;x,z,winkel,neigung,abstand;…"` | Ansichten im Flüsterwald mit gewähltem Stand (geweckt `alle`, `-` oder Liste, Gespräche, fertig) |
| `waldlauf.cjs` | `node waldlauf.cjs name 960 540 1` | Ganzer Durchgang im Wald: Gespräche, Meditation, Wecken, Aufstieg, Fähre zurück, Neuladen (dauert rund zehn Minuten, im Hintergrund starten) |
| `see.cjs` | `AUS=ordner node see.cjs name 1280 720 2 alle 4 1 "x,z,winkel,neigung,abstand;m:0;k:…"` | Ansichten am Spiegelsee, `m:i` setzt sich an Ort i (Meditationsblick), `k:` feste Kamera, Bilder nach `AUS` |
| `seelauf.cjs` | `AUS=ordner node seelauf.cjs name 1280 720 2` | Ganzer Durchgang am See: vom Wald hinauf, Gespräche, Meditation mit angetippter Wolke, Wecken, Fähre zur Insel und zurück, Trittsteine, Aufstieg, zu Fuss hinunter, Neuladen (rund zwölf Minuten, im Hintergrund starten) |
| `wind.cjs` | `AUS=ordner node wind.cjs name 1280 720 2 alle 4 0 "x,z,winkel,neigung,abstand;m:2;k:…"` | Ansichten auf der Windebene, wie `see.cjs` |
| `windlauf.cjs` | `AUS=ordner node windlauf.cjs name 1280 720 2` | Ganzer Durchgang auf der Windebene: vom See hinauf, Gespräche mit dem Kind, Meditation mit Gedrückthalten, Wecken, Drachen, Pass, zu Fuss hinunter, Neuladen (rund 15 Minuten, im Hintergrund starten) |
| `waldszenen.cjs` | `node waldszenen.cjs name 960 540 1` | Körperreise zwischen den Wurzeln und auf der Lichtung, dann der Aufstieg als Bildfolge |
| `sonde.cjs` | `node sonde.cjs 960 540 "x,z,winkel,neigung,abstand" "px,py;…"` | Welcher Körper an einem Bildpunkt zu sehen ist |
| `versteck.cjs` | `node versteck.cjs "x,z,winkel,neigung,abstand"` | Bilder ohne Sprites, Punkte oder durchsichtige Körper, um Fremdkörper zu finden |
| `raster.py` | `python3 raster.py ziel.png 2 a.png b.png …` | Mehrere Bilder zu einem Raster zusammenfügen |

Das dritte Argument nach der Grösse ist die Grafikstufe, `-` steht für einen leeren Spielstand, `wach.json` ist ein vollständig geweckter. Handyformat: 390 mal 780.

## Stolpersteine

- **Raster im Rauschen:** Werterauschen zeigt gerade Linien und Kacheln, im Grossen (See, Wolken) wie im Kleinen (Bach, Weg, Kiesel, aus der Nähe gut sichtbar). In Schattierungen immer `weich`, `weichRausch` oder `wolkig` nehmen, nie `rausch`.
- **Nebel und Silhouetten:** Ferne Dinge müssen gleich stark im Nebel liegen wie das, was hinter ihnen steht, sonst schneiden sie harte Zacken heraus.
- **Begehbare Bauten:** Brücke und Steg sind eigene Flächen in `bodenHoehe`. Jede neue begehbare Konstruktion (Wurzelsteg, Stufen, Trittsteine) braucht dasselbe, sonst versinkt die Figur.
- **Zusammengefügte Körper:** `verbinde` in `geo.ts` verwenden, es gleicht die Körper vorher an.
- **Kantenglättung:** Beim Umschalten der Grafikstufe über `Nachbild.glaettung` setzen, sonst bleibt sie auf dem Anfangswert.
- **Der Funke überstrahlt Gesichter:** Sein Schein wird bei naher Kamera abgeschwächt. Bei neuen Nahansichten daran denken.
- **Bildrate:** Auf echten Geräten nie gemessen, im Test läuft nur Software-Rendering. Vor einer aufwendigen Landschaft (Laubdach, echte Spiegelung) Paulo nach seinem Eindruck auf Handy und Computer fragen.
- **Hochformat:** Jede Kameraeinstellung auch in 390 mal 780 ansehen, Figuren verdecken sich dort schneller.
- **Quellcode während eines Testlaufs ändern:** Der Entwicklungsserver lädt die Seite dann neu und der Lauf bricht mitten drin ab. Erst den Lauf beenden lassen.
- **Stämme vor der Kamera:** Im Wald hält der Blick `kameraRand` Abstand von Stämmen, und was näher als drei Meter an der Kamera ist, löst sich in ein feines Raster auf (`NAH_AUS`). Neue grosse Körper mit diesem Zusatz bauen.
- **Bach und Hohlweg an den Rändern:** Was an den seitlichen Hügeln hinaufläuft, sieht von weitem wie ein Fremdkörper aus. Der Bach beginnt darum zwischen Steinen und läuft im Osten aus, der Hohlweg wird draussen flach.
- **Schwaden im erwachten Gebiet:** `schwadenRest` bestimmt, wie viel Nebel bleibt, wenn alles geweckt ist (Nebeltal 0.3, Wald 0, See 0.12).
- **Echte Spiegelung am See:** `Reflector` aus Three.js zeichnet die Szene ein zweites Mal von unten, in 35 % (Mittel) oder 50 % (Hoch) der Bildgrösse, auf «Einfach» gar nicht (dann bleibt die vorgetäuschte Spiegelung im Wasser). Was nicht gespiegelt werden soll (Gras, Blumen, Atemring, Zielring, Seerosen), steht in `ohneSpiegel`. Neue Dinge am See dort eintragen, wenn sie im Spiegel stören oder viel kosten.
- **Wolken antippen:** Sprites lassen sich nur treffen, wenn der Strahl eine Kamera kennt (`strahl.setFromCamera`). Für das Spiegelbild wird der Strahl an der Wasserfläche gespiegelt (`tippeWolke`).
- **Meditationsblick:** Am See steht die Kamera beim Meditieren fest hinter der Figur. Auf dieser Linie wachsen keine Bäume und liegen keine grossen Felsen (`imMeditationsBlick`). Die Anleitung steht unten in der Mitte, die Figur muss darüber bleiben (`hoehe` und `blick` in `meditationsBlick`).
- **Farben in eigenen Schattierungen sind linear:** Was im Shader steht, wird erst danach in sRGB umgerechnet und abgebildet. Ein Grau von 0.5 sieht hell aus. Das Wolkenmeer war darum zuerst nur weiss; Mulden brauchen Werte um 0.1 bis 0.2.
- **Windfeld auf dem Handy:** Die Biegung läuft im Vertex-Shader für jeden Halm. Auf «Einfach» gibt es weniger Gras, die Rechnung bleibt dieselbe. Bildrate auf echten Geräten unbekannt.
- **Felsen an Kerben und Hängen:** Brocken, die auf der Kante einer Senke stehen, hängen in der Luft. In der Nähe des Felspfads stehen darum keine.

## Offen

- Als Nächstes Stufe 5, der Garten der Begegnung (Plan in `docs/stufen.md`). Der Pass am Nordrand der Windebene ist schon der Weg dorthin: In `src/welten/windebene.ts` einen Übergang bei `PASS_OBEN` eintragen und in `src/stufen/windebene.ts` die Texte von `abschluss` und `saetze.ankunftZuFuss` anpassen, wie es beim See für die Windebene gemacht wurde.
- Paulo spielt alle Stufen am Schluss. Seine Rückmeldungen zu Nebeltal bis Windebene stehen noch aus.
- Eine gesprochene Anleitung war im Konzept ab der dritten Etappe vorgesehen und ist noch nicht gebaut (möglich mit der Sprachausgabe des Browsers).
- Bildrate der echten Spiegelung auf echten Geräten unbekannt. Auf «Mittel» ist sie kleiner gerechnet, auf «Einfach» aus.
- Belohnung für Regelmässigkeit (wärmerer Himmel an Folgetagen) ist im Konzept zugesagt und nicht gebaut.
- Bildrate des Waldes auf echten Geräten unbekannt (270 Bäume, 26 000 Grasbüschel am Computer, weniger auf dem Handy). Paulo nach seinem Eindruck fragen.
