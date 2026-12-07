# axolotl.work – Portfolio

Astro + Tailwind CSS, Videos als HLS (ffmpeg + hls.js), Fotogalerie mit PhotoSwipe.
Gehostet auf GitHub Pages, ohne eigenen Server.

> 🦎 **Neue Bilder, Videos, Musik oder Texte einfügen?**
> Die Schritt-für-Schritt-Anleitung steht in **[ANLEITUNG.md](ANLEITUNG.md)**.

## Einmalig einrichten

```powershell
npm install
```

## Neue Medien hinzufügen

1. Originale in den passenden Ordner legen:
   - `media/videos/` – Filme (mp4, mov, …)
   - `media/fotos-display/` – die großen ausgewählten Fotos
   - `media/fotos-galerie/` – Fotos für die Galerie
   - `media/grafik/` – Grafiken (png, jpg, pdf)
   - `media/audio/` – Hörproben (wav, aiff, flac, mp3, …)
2. Aufbereiten:
   ```powershell
   npm run medien
   ```
   Fotos werden auf max. 2560 px verkleinert. Videos werden in 360p/720p/1080p
   als HLS umgewandelt. Neue Dateien bekommen leere Abschnitte in
   `media/beschriftungen.txt`.
3. In `media/beschriftungen.txt` Titel, Unterschrift, Alternativtext und
   Reihenfolge eintragen und `npm run medien` noch einmal ausführen.
4. Ansehen: `npm run dev` → http://localhost:4321
5. Hochladen: committen und pushen. GitHub veröffentlicht die Seite nach dem Zusammenführen in `main`.

Die **Originale bleiben nur auf deinem Rechner** (`media/*/` steht in `.gitignore`).
Ins Repo kommen nur die optimierten Versionen in `src/assets/medien/` und
`public/videos/` und `public/audio/`. Bewahre die Originale also zusätzlich gut auf (Festplatte, Cloud).

Der normale Import behält aufbereitete Werke bei fehlenden Originalen. Erst `npm run medien -- --aufraeumen` entfernt die Einträge und Ausgaben aller fehlenden Originale.
Ein optionaler Soundtrack in `src/assets/hintergrund.mp3` oder `src/assets/hintergrund.m4a` aktiviert den Musikschalter. Diese Datei wird direkt veröffentlicht.
`npm run medien -- --alle` erzeugt alles neu.

## Logo

Eine Datei für alles: `src/assets/logo.svg` (Startseite, Kopfzeile, Laufband,
Kontakt). Das Favicon ist `public/favicon.svg` – beim Tausch beide ersetzen.

## Persönliche Texte

`src/data/profil.ts` (Über mich, E-Mail), `src/pages/impressum.astro`.

## Wie die Qualitätsanpassung funktioniert

- **Fotos:** Astro erzeugt jede Datei als AVIF/WebP in mehreren Breiten. Der Browser
  lädt nur die Größe, die zum Bildschirm passt. In der Lightbox kommt die große Version
  erst beim Öffnen.
- **Videos:** Die Übersicht spielt nach einer Sekunde höchstens eine stumme Vorschau in 360p. Bei Datensparmodus, langsamer Verbindung oder reduzierter Bewegung bleibt das Standbild. Der große Player verwendet adaptives HLS. Bei nativer Wiedergabe verwaltet der Browser die Qualität, mit hls.js lässt sie sich auch manuell wählen.

## Vor dem Veröffentlichen

`npm run check` prüft die TypeScript-Dateien. `npm run build` erzeugt die statische Seite, `npm run preview` zeigt den fertigen Build lokal an.

## Speicher-Grenzen von GitHub Pages

Seite max. ca. 1 GB, ca. 100 GB Traffic pro Monat. Eine Minute Video braucht
etwa 60 MB in allen drei Stufen. Wird es eng, kann derselbe `dist/`-Ordner
kostenlos auf Cloudflare Pages laufen, ohne Traffic-Grenze.
