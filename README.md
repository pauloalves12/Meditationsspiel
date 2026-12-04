# Der stille Weg

Ein Meditationsspiel im Browser. Man wandert durch ein graues, nebliges Tal, setzt sich an Orte der Stille und meditiert dort wirklich. Jede Minute bringt Licht, und mit dem Licht weckt man das Tal: eine Quelle, einen Bach, Laternen, einen alten Baum.

Dies ist **Stufe 1: Das Nebeltal**, die erste von sieben geplanten Landschaften.

## Was enthalten ist

- Eine Landschaft in 3D mit schlafendem und erwachtem Zustand und stufenlosem Übergang
- Zwei Orte der Stille mit Atemmeditation in 3, 5 oder 10 Minuten, mit offenen oder geschlossenen Augen
- Drei angeleitete Atemübungen, Gong und eine Klangwelt, die mit jedem geweckten Element reicher wird
- Acht Dinge, die man mit Licht wecken kann
- Die Fährfrau mit vier Gesprächen, die sich über die Besuche entwickeln
- Das Wegbuch mit vier Lektionen und je einer Übung für den Alltag
- Der Abschluss: Die Fähre legt ab, der Flüsterwald erscheint am anderen Ufer
- Spielstand im Browser des Geräts, kein Konto, keine Daten auf einem Server

## Steuerung

- **Gehen:** auf den Boden tippen oder klicken, am Computer auch mit den Pfeiltasten oder WASD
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

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/content.ts` | Alle Texte und Spielwerte: Übungen, Lektionen, Gespräche, Kosten |
| `src/world.ts` | Die Landschaft, im Code erzeugt, mit eigener Schattierung für Schlafen und Erwachen |
| `src/main.ts` | Spielablauf: Wandern, Meditation, Wecken, Begegnung, Abschluss |
| `src/audio.ts` | Klangwelt und Gong, im Browser erzeugt |
| `src/save.ts` | Spielstand |

Technik: Three.js auf WebGL 2, TypeScript, Vite. Es werden keine Bild-, Modell- oder Tondateien geladen.
