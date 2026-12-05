# Der stille Weg

Ein Meditationsspiel im Browser. Man wandert durch ein graues, nebliges Tal, setzt sich an Orte der Stille und meditiert dort wirklich. Jede Minute bringt Licht, und mit dem Licht weckt man das Tal: eine Quelle, einen Bach, Laternen, einen alten Baum.

Gebaut sind **Stufe 1: Das Nebeltal** (Atem), **Stufe 2: Der Flüsterwald** (Körper), **Stufe 3: Der Spiegelsee** (Gedanken) und **Stufe 4: Die Windebene** (Unruhe), die ersten vier von sieben geplanten Landschaften.

## Was enthalten ist

- Eine Landschaft in 3D mit schlafendem und erwachtem Zustand und stufenlosem Übergang
- Zwei Orte der Stille mit Atemmeditation in 3, 5 oder 10 Minuten, mit offenen oder geschlossenen Augen
- Drei angeleitete Atemübungen, Gong und eine Klangwelt, die mit jedem geweckten Element reicher wird
- Acht Dinge, die man mit Licht wecken kann
- Die Fährfrau mit vier Gesprächen, die sich über die Besuche entwickeln
- Wanderfigur und Fährfrau mit Gesicht, Armen und Beinen: Sie gehen, sitzen und staken
- Das Wegbuch mit vier Lektionen und je einer Übung für den Alltag
- Der Abschluss: Man steigt zur Fährfrau ins Boot und fährt mit ihr über den See in den Flüsterwald.
- Im Flüsterwald: drei Orte der Stille mit drei Körperübungen (Körperreise von Kopf bis Fuss, Vom Boden getragen, Der leisen Stelle zuhören), zehn Dinge zum Wecken (Blätterdach, Vögel, Moos, Lichtbahnen, Farne, Klanghölzer, Leuchtpilze, Wurzelsteg, Mutterbaum, Weg zum Spiegelsee), ein Lichtband, das während der Körperreise durch den nächsten Baum läuft, und der Holzsammler, der mit jedem Gespräch weniger trägt. Zum Abschluss legt er aus seinem Holz die Stufen den Hang hinauf.
- Die Fährfrau wartet im Wald am Steg und bringt einen zurück ins Nebeltal, die Wegkarte im Wegbuch führt in alle offenen Landschaften.
- Am Spiegelsee: ein runder See in einer Felsmulde, drei Orte der Stille (Uferstein, unter der Weide auf der Insel, Felsbank), drei Übungen zum Umgang mit Gedanken, neun Dinge zum Wecken (Windstille, klares Wasser, Schilf, Seerosen, Libellen, Trittsteine, Inselweide, Spiegel, Felspfad), Wolken, die man beim Meditieren antippen und ziehen lassen kann, und der Wolkenzähler, der mit jedem Gespräch weniger zählt. Der See spiegelt Himmel und Gipfel. Die Fährfrau fährt einen zur Insel, und ab hier trägt die Figur eine Laterne.
- Zwischen Wald und See geht man zu Fuss: die Stufen hinauf, über den Sattel wieder hinunter.
- Auf der Windebene: eine offene Hochebene über einem Wolkenmeer, mit hohem Gras, alten Steinmauern und einer Kante nach Westen, drei Orte der Stille (Im Windschatten, Auf dem Felsbuckel, An der Kante), drei Übungen zum Umgang mit Unruhe (Gefühle benennen, Sitzen wie ein Fels, Die Welle abwarten), neun Dinge zum Wecken (Windschatten, Gräser, Wimpel, Windräder, Schafgarbe, Steinmännchen, Wolkenlücke, Drachen, Pass zum Garten) und das rennende Kind, das mit jedem Gespräch ruhiger wird und am Ende einen Drachen steigen lässt. Böen rollen als Wellen durchs Gras. Wer beim Meditieren gedrückt hält, um den teilt sich der Wind. Schal und Umhang wehen, und nach der Windebene ist der Schal länger.
- Vom See zur Windebene geht man zu Fuss den Felspfad hinauf und wieder hinunter.
- Weiches Licht mit Schatten, Dunst und Sonnenschein, bewegtes Gras, Bach und See mit Spiegelung
- Spielstand im Browser des Geräts, kein Konto, keine Daten auf einem Server

## Steuerung

- **Gehen:** auf den Boden tippen oder klicken, am Computer auch mit den Pfeiltasten oder WASD (immer in Blickrichtung)
- **Umsehen:** mit der Maus oder einem Finger über das Bild ziehen, dann dreht und neigt sich die Sicht
- **Näher und weiter:** Mausrad oder zwei Finger auseinander- und zusammenziehen
- **Handeln:** den Knopf am unteren Rand antippen, am Computer auch mit der Eingabetaste
- **Atmen (mit offenen Augen):** beim Einatmen gedrückt halten, beim Ausatmen loslassen (Finger, Maus oder Leertaste). Oder einfach zuschauen, dann atmet die Welt in einem ruhigen Takt.

## Entwickeln

```bash
npm install
npm run dev          # Entwicklungsserver
npm run build        # Auslieferung nach dist/
npm run build:single # alles in einer einzigen HTML-Datei nach dist-single/
```

Zum Ausprobieren ohne Wartezeit: `?schnell` an die Adresse hängen, dann dauert eine Minute zwei Sekunden. Derselbe Testmodus lässt sich auch auf dem Startbildschirm einschalten.

## Grafik

Das Spiel kennt drei Stufen: Einfach, Mittel und Hoch. In der Einstellung «Automatisch» beginnt es je nach Gerät und schaltet von selbst eine Stufe zurück, wenn das Bild ruckelt. Im Wegbuch lässt sich die Stufe fest wählen. Zum Testen erzwingt `?q=0`, `?q=1` oder `?q=2` eine Stufe.

| Stufe | Was sie zeigt |
| --- | --- |
| Einfach | Ohne Nachbearbeitung und ohne Schatten, weniger Gras, geringere Auflösung |
| Mittel | Schatten, weicher Schein um helle Stellen, Randabdunklung, feines Korn |
| Hoch | Wie Mittel, dazu volles Gras, volle Auflösung und am Computer stärkere Kantenglättung |

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/stufen/` | Texte und Spielwerte jeder Landschaft: Übungen, Lektionen, Gespräche, Kosten (`typen.ts` die Form, `index.ts` die Reihenfolge) |
| `src/content.ts` | Gemeinsame Formen und Texte |
| `src/grundwelt.ts` | Was jede Landschaft hat: Licht, Schatten, Himmel, Nebel, Wecken, Orte der Stille, Schwaden |
| `src/bausteine.ts` | Gemeinsame Bausteine: See, Bach, Boden mit Wegen, Gras, Felsen, Nadelbäume |
| `src/welten/` | Die Landschaften selbst, im Code erzeugt: `nebeltal.ts`, `fluesterwald.ts`, `spiegelsee.ts`, `windebene.ts` |
| `src/material.ts` | Gemeinsame Schattierung: Schlafen und Erwachen, Nebel, Himmel, kleine Lichter, Windfeld mit Böen |
| `src/figuren.ts` | Wanderfigur (mit Laterne und wehendem Schal), Fährfrau, Holzsammler, Wolkenzähler, das rennende Kind und Boot |
| `src/geo.ts` | Werkzeuge zum Formen, Färben und Zusammenfügen von Körpern |
| `src/nachbild.ts` | Nachbearbeitung des Bildes |
| `src/main.ts` | Spielablauf: Wandern, Kamera, Meditation, Wecken, Begegnung, Abschluss |
| `src/audio.ts` | Klangwelt und Gong, im Browser erzeugt |
| `src/save.ts` | Spielstand |
| `docs/stufen.md` | Bauplan für die Stufen 2 bis 7 |
| `docs/uebergabe.md` | Stand, Aufbau, nächste Schritte, Stolpersteine |
| `werkzeug/` | Prüfskripte für den Browser und Erzeugung der veröffentlichten Einzeldatei |

Technik: Three.js auf WebGL 2, TypeScript, Vite. Es werden keine Bild-, Modell- oder Tondateien geladen.
