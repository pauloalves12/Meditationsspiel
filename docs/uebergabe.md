# Übergabe: Stand und nächste Schritte

Stand vom 4. Dezember 2026. Dieses Dokument ist für alle gedacht, die am Spiel weiterbauen, auch ohne die bisherige Unterhaltung zu kennen.

## Wo das Spiel steht

- **Stufe 1, das Nebeltal, ist fertig und spielbar.** Zwei Orte der Stille, acht weckbare Dinge, die Fährfrau mit vier Gesprächen, Wegbuch mit vier Lektionen, gemeinsame Überfahrt als Abschluss. Die Überfahrt endet jetzt am Steg des Flüsterwalds.
- **Stufe 2, der Flüsterwald, ist gebaut und spielbar** (Fassung 6). Drei Orte der Stille, zehn weckbare Dinge, der Holzsammler mit vier Gesprächen, Körperreise mit einem Lichtband, das durch den nächsten Baum und um die Figur läuft, Aufstieg über die Stufen aus seinem Holz als Abschluss. Die Fährfrau wartet am Anlegesteg und bringt einen zurück ins Nebeltal, die Wegkarte im Wegbuch führt in beide Richtungen.
- **Die Stufen 3 bis 7 sind in `docs/stufen.md` festgelegt** (Gelände, Übungen, Besonderheit, weckbare Dinge, Figur mit vier Schritten, Lektionen, Farbwelt, Technik).
- Der ganze Code liegt auf dem Zweig `claude/project-thread-n1axzn`. Das Repository war leer, darum gibt es keinen Hauptzweig und keinen Pull Request.

Paulos Vorgaben: immer Deutsch in Schweizer Schreibweise, Qualität vor Geschwindigkeit, bei Grösserem erst Konzept und dann sein Go, eigenständige Gestaltung (kein bestehendes Spiel nachbauen), weltlich und poetisch. Er achtet stark auf das Aussehen und schickt Bildschirmfotos mit Mängeln. Fehler gezielt im bestehenden Code beheben, nicht neu schreiben. Neue Landschaften halten sich an die Gestaltung des Nebeltals und nehmen dessen Bausteine (Wasser, Gras, Himmel) mit. Jede weitere Stufe erst nach seiner Rückmeldung zur vorherigen bauen.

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
- **Welten:** `src/grundwelt.ts` ist die gemeinsame Grundlage (Licht, Schatten, Himmel, Nebel, Wecken, Orte mit Lichtsäulen, Atemblumen, Schwaden, Zeiger, Kamerasicht). `src/bausteine.ts` hat, was beide Landschaften teilen: See und Bach (`seeFS`, `BACH_FS`), Boden mit Wegen (`bodenZusatz`), Gras, Felsen, Nadelbäume. `src/welten/nebeltal.ts` und `src/welten/fluesterwald.ts` erben von `Grundwelt` und bringen nur ihr Eigenes mit.
- **Wechsel:** `wechsle(ziel)` in `main.ts` blendet weiss, ruft `baueUm` (alte Welt freigeben, neue bauen, Nachbearbeitung und Klang umhängen) und `ankommen` (Figur an `welt.ankunft`, Hinweis `saetze.ankunft`).
- **Abschlüsse:** Im Nebeltal die Überfahrt (`starteFinale`), im Wald der Aufstieg (`starteAufstieg`, Zeitplan in `taktAufstieg` in beiden Dateien). Beide zeigen danach `zeigeAbschluss` mit dem Text aus `inhalt.abschluss`.

### Eine weitere Landschaft bauen

1. Texte und Werte als `StufenInhalt` in `src/stufen/<id>.ts`, in `STUFEN` eintragen.
2. `src/welten/<id>.ts` mit einer Klasse, die von `Grundwelt` erbt: `hoehe`, `begehbar`, `plattform` für alles Begehbare (Stege, Stufen), `begegnung`, `taktFiguren`, `taktEigen`, `setzeGeweckt`. Als Vorlage dient der Flüsterwald.
3. In `main.ts` den Bau in `baueUm` ergänzen und den Abschluss der Stufe anhängen (wie `starteAufstieg`).
4. Klang in `src/audio.ts`: eine Schicht pro weckbarem Ding in `extras`.
5. `werkzeug/pruefen/wald.cjs` und `waldlauf.cjs` als Vorlage für Bilder und einen ganzen Durchgang nehmen.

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
- **Schwaden im erwachten Gebiet:** `schwadenRest` bestimmt, wie viel Nebel bleibt, wenn alles geweckt ist (Nebeltal 0.3, Wald 0).

## Offen

- Paulos Rückmeldung zum Flüsterwald (Fassung 6), danach Stufe 3, der Spiegelsee.
- Belohnung für Regelmässigkeit (wärmerer Himmel an Folgetagen) ist im Konzept zugesagt und nicht gebaut.
- Bildrate des Waldes auf echten Geräten unbekannt (270 Bäume, 26 000 Grasbüschel am Computer, weniger auf dem Handy). Paulo nach seinem Eindruck fragen.
