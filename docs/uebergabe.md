# Übergabe: Stand und nächste Schritte

Stand vom 4. Dezember 2026. Dieses Dokument ist für alle gedacht, die am Spiel weiterbauen, auch ohne die bisherige Unterhaltung zu kennen.

## Wo das Spiel steht

- **Stufe 1, das Nebeltal, ist fertig und spielbar.** Zwei Orte der Stille, acht weckbare Dinge, die Fährfrau mit vier Gesprächen, Wegbuch mit vier Lektionen, gemeinsame Überfahrt als Abschluss.
- **Stufe 2, der Flüsterwald, ist inhaltlich fertig, aber nicht gebaut.** Texte und Werte stehen in `src/stufen/fluesterwald.ts`, die Gestaltung in `docs/stufen.md`.
- **Die Stufen 3 bis 7 sind in `docs/stufen.md` festgelegt** (Gelände, Übungen, Besonderheit, weckbare Dinge, Figur mit vier Schritten, Lektionen, Farbwelt, Technik).
- Der ganze Code liegt auf dem Zweig `claude/project-thread-n1axzn`. Das Repository war leer, darum gibt es keinen Hauptzweig und keinen Pull Request.

Paulos Vorgaben: immer Deutsch in Schweizer Schreibweise, Qualität vor Geschwindigkeit, bei Grösserem erst Konzept und dann sein Go, eigenständige Gestaltung (kein bestehendes Spiel nachbauen), weltlich und poetisch. Er achtet stark auf das Aussehen und schickt Bildschirmfotos mit Mängeln. Jede weitere Stufe erst nach seiner Rückmeldung zur vorherigen bauen.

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

## Umbau auf mehrere Landschaften

Im Moment kennt das Spiel genau eine Landschaft. `main.ts` greift direkt auf `content.ts` und auf `Welt` zu. Empfohlene Reihenfolge, jeder Schritt einzeln prüfbar:

1. **Inhalt in die neue Form bringen.** `content.ts` nach `src/stufen/nebeltal.ts` als `StufenInhalt` umziehen (Form in `src/stufen/typen.ts`). `main.ts` liest alles über eine Variable `stufe: StufenInhalt`. Die Sonderfälle mit der Kennung `'faehre'` werden zu `stufe.schluss`, «Die Fährfrau» zu `stufe.begegnung`. Verhalten bleibt gleich.
2. **Spielstand erweitern** (`src/save.ts`). Neue Form: gemeinsam `licht`, `minuten`, `sitzungen`, `ton`, `test`, `letzterTag`, `stufe` (aktuelle Kennung), dazu pro Landschaft `geweckt`, `lektionen`, `gespraech`, `blumen`, `ort`, `fertig`. Neuer Schlüssel `der-stille-weg-v2`, beim Laden einen vorhandenen Stand unter `der-stille-weg-v1` ins Nebeltal übernehmen. Sitzungen pro Landschaft zählen, weil die Lektionen 0 und 2 daran hängen.
3. **Gemeinsames aus `world.ts` herauslösen.** `world.ts` mischt heute Bausteine und Nebeltal. Trennen in gemeinsame Bausteine (Licht und Schatten, Himmel, Gelände aus einer Höhenfunktion, See und Bach, Gras und Blumen, Ferne mit Bergen und Gipfel, Luftteilchen, Zielring und Atemring) und in `src/stufen/nebeltal/welt.ts` mit dem, was nur das Nebeltal hat (Höhenfunktion, Steinkreis, alter Baum, Brücke, Steg, Laternen, Hain).
4. **Schnittstelle der Landschaft.** `main.ts` braucht von der Welt genau das hier, daraus wird die Schnittstelle `Landschaft`: `scene`, `klickbar`, `bodenHoehe`, `begehbar`, `freieSicht`, `setzeGeweckt`, `setzeOrt`, `setzeGlobal`, `setzeFunke`, `setzeQualitaet`, `blumeDazu`, `zielRing`, `atemRing`, `schein`, `takt`, dazu die Figur der Begegnung und ein Abschluss. Der Abschluss (heute die Bootsfahrt, fest in `main.ts`) wird zu einem Ablauf, den die Landschaft selbst mitbringt: `abschluss.takt(dt)` liefert Kameraziel und meldet, wann er fertig ist.
5. **Feste Grössen lösen.** `ANZAHL_FLECKEN` (10) und `ANZAHL_LICHTER` (8) in `material.ts` sind auf das Nebeltal zugeschnitten. Der Flüsterwald braucht 13 Flecken (10 Dinge, 3 Orte). Auf 16 und 12 erhöhen. Die Farben für Nebel, Himmel und Sonne werden aus `stufe.farben` gesetzt.
6. **Landschaft wechseln.** Ein Renderer, beim Wechsel Weissblende (gibt es schon im Finale), alte Szene freigeben (`dispose` für Geometrien, Materialien und Schattenkarten), neue bauen. Wegkarte im Wegbuch zum Zurückkehren.
7. **Dann Stufe 2 bauen:** Gelände und Hohlweg, Laubbäume mit Dach, Lichtbahnen, Moos und leuchtende Schritte, Farn, Pilze, Klanghölzer, Wurzelsteg, Mutterbaum, Holzsammler, wanderndes Licht bei der Körperreise, Abschluss mit den Stufen.

Die Schritte 1 bis 6 ändern am Nebeltal nichts Sichtbares. Nach jedem Schritt `werkzeug/pruefen/lauf.cjs` und `ende.cjs` laufen lassen.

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

## Offen

- Paulos Rückmeldung zur Fassung mit den neuen Figuren.
- Belohnung für Regelmässigkeit (wärmerer Himmel an Folgetagen) ist im Konzept zugesagt und nicht gebaut.
- Die Augen der Fährfrau waren in zwei Testbildern des Gesprächs geschlossen, vermutlich ein Blinzeln im Moment der Aufnahme. Beim nächsten Durchgang kurz gegenprüfen.
