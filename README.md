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
5. Hochladen: committen und pushen. GitHub baut und veröffentlicht die Seite automatisch.

Die **Originale bleiben nur auf deinem Rechner** (`media/*/` steht in `.gitignore`).
Ins Repo kommen nur die optimierten Versionen in `src/assets/medien/` und
`public/videos/`. Bewahre die Originale also zusätzlich gut auf (Festplatte, Cloud).

Gelöschte Originale werden beim nächsten `npm run medien` auch von der Seite entfernt.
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
- **Videos:** HLS mit drei Stufen. hls.js misst die Verbindung laufend und wechselt
  automatisch. Auf dem Handy wird nie mehr geladen, als der Player groß ist. Im
  Datensparmodus oder bei 2G/3G startet das Video in 360p, und die Vorschau beim
  Überfahren ist aus. Im Player kann man die Qualität auch selbst wählen.

## Speicher-Grenzen von GitHub Pages

Seite max. ca. 1 GB, ca. 100 GB Traffic pro Monat. Eine Minute Video braucht
etwa 60 MB in allen drei Stufen. Wird es eng, kann derselbe `dist/`-Ordner
kostenlos auf Cloudflare Pages laufen, ohne Traffic-Grenze.
