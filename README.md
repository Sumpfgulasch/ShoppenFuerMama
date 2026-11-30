# Shoppen für Mama

5-Minuten-Lernspiel zur Finanzbildung (12–17 Jahre). Timmy managt das Geld seiner impulsiven Mama – an einem Schreibtisch mit Smartphone, Computer und Papierstapel. Design: `Lernspiel Finanzbildung – Game Design.md`.

## Starten

```
npm install
npm run dev      # http://localhost:5173
npm run build    # statische Seite in dist/
```

## Veröffentlichen (GitHub Pages)

1. Repository auf GitHub anlegen und den Code auf `main` pushen.
2. In GitHub: **Settings → Pages → Source: GitHub Actions**.
3. Der Workflow `.github/workflows/deploy.yml` baut und veröffentlicht bei jedem Push auf `main`.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/game.ts` | Spielkern: Uhr (5 s = 1 Tag, nur im Leerlauf; nach dem letzten Ereignis schnell bis Monatsende), Geld, Herzen, Verträge, immer nur eine Aufgabe mit 60-s-Balken ab Öffnen des Links |
| `src/sound.ts` | Alle Sounds, live erzeugt mit Web Audio |
| `src/events.ts` | Ereignisse, Folgeereignisse und ihre Webseiten, Monatsplan |
| `src/ui.ts` | Schreibtisch, Smartphone (WhatsApp, Banking, Kalender), Computer (Browser, Mail), Papierstapel, Overlays |
| `src/art.ts` | Flache SVG-Figuren |
| `src/style.css` | Gesamte Grafik |

Ereignisse sind datengetrieben (`ABOS`, `RATEN`, `SHOPS`, `FOOD`). Ab Monat 2 kommen Varianten der bekannten Ereignisse (Meditations-App, Klangschalen, Glitzerhülle …).

Debug in der Browser-Konsole: `game.S` ist der Spielzustand, `game.tick(0.1)` rückt die Spielzeit um 0,1 s vor.
