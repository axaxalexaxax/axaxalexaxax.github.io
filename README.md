# Alexander Ismailov · Film, Fotografie & Grafik

Die Startseite liegt in `index.html`. HTML, CSS, JavaScript und Medien lassen sich direkt als statische Website über GitHub Pages veröffentlichen (Branch main, Ordner / (root), also das oberste Verzeichnis).

## Eigene Medien einsetzen

1. Lege Filmdateien in `media/videos/`, die ausgewählten Fotos in `media/fotos-display/`, weitere Bilder in `media/fotos-galerie/` und Grafikarbeiten in `media/grafik/`.
2. Führe im Hauptordner `python3 scripts/medien.py` aus, wenn du Medien oder Texte geändert hast. Bei laufender lokaler Vorschau genügt ein Neuladen im Browser.
3. Prüfe die Vorschau. Für GitHub Pages überträgst du die Medien **und** die aktualisierte `media/katalog.js` mit deinem nächsten Commit.

Der Katalog erkennt MP4, WebM, M4V und MOV. Die Wiedergabe hängt vom Videocodec des Browsers ab. Für ein Vorschaubild zu `01-Nordsee.mp4` lege `01-Nordsee.jpg` daneben, für zeitgesteuerte deutsche Untertitel `01-Nordsee.vtt`. Die ersten drei Filme stehen direkt auf der Seite. Ab dem vierten erscheint „Weitere Filme zeigen“.

Fotos und Grafik können JPG, PNG, WebP, AVIF oder PDF sein. Im Grafikordner geht auch SVG. Auf dem Mac erzeugt das Skript mit `sips` verkleinerte Ansichten in `media/vorschauen/`. Bei PDFs siehst du die erste Seite und kannst das Original öffnen. Übertrage beim Veröffentlichen auch die Vorschauen und die referenzierten Originale.

## Reihenfolge ändern

Ändere in `media/beschriftungen.txt` die Zahl bei `Reihenfolge` und lade die lokale Vorschau neu. Jeder Ordner hat seine eigene Reihenfolge. Die vorhandenen Werke sind in Zehnerschritten nummeriert. Mit `Reihenfolge = 5` stellst du ein Werk vor die 10, mit `15` zwischen die 10 und die 20. Bei den Videos wird der erste Film zum Startfilm. Die ersten drei sind direkt sichtbar.

Verwende ganze Zahlen ab 0. Neue Werke haben zunächst ein leeres Feld und erscheinen am Ende. Bei gleicher Nummer oder unter den Werken ohne Nummer entscheidet der Dateiname (z. B. Bild2 vor Bild10).

## Unterschriften schreiben

Öffne `media/beschriftungen.txt` in einem Texteditor. Jede Datei hat einen eigenen Abschnitt, zum Beispiel:

```ini
[grafik/Plakat.png]
Reihenfolge = 15
Titel = Plakat
Unterschrift = Hier kannst du Anlass, Jahr und deinen Beitrag beschreiben.
Alternativtext = Hier beschreibst du kurz das sichtbare Motiv.
```

Die erste Zeile ordnet den Text dem Ordner und der Datei zu. Nach dem Umbenennen ändere auch diese Zeile. Die Unterschrift steht direkt unter dem Werk. Bleibt der Titel leer, erscheint der Dateiname als Titel. Neue Dateien erhalten beim nächsten Aufruf der lokalen Vorschau automatisch leere Felder. Speichere als UTF-8 und lade die Vorschau neu. Für die Veröffentlichung muss auch der aktualisierte Katalog mit ins Repository.

## Profil und Kontakt

Das aufklappbare Profil verwendet `assets/ueber_mich.JPG`. Studium, Interessen, Hobbys und die öffentliche E-Mail-Adresse stehen in `media/details.js`. Die beiden Links „E-Mail senden“ öffnen mit `mailto:` einen Entwurf im eingerichteten Mailprogramm. Die Schriftfamilie der Seite steht am Anfang von `styles.css`.

## Für GitHub Pages vorbereiten

- Behalte deine großen Filmoriginale außerhalb der veröffentlichten Ordner. Lege kleinere Webexporte in `media/videos/` und aktualisiere den Katalog. Die veröffentlichte Seite darf insgesamt höchstens 1 GB groß sein. [GitHub Pages-Limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- Die lokale Vorschau verwendet Forma DJR aus `assets/font_family/`. Git überspringt die mit `Testing` markierten Dateien. Die öffentliche Seite nutzt auf dem Gerät verfügbare Schriften (Helvetica oder Arial als Ersatz). Eine lizenzierte Webfont lässt sich später mit `@font-face` in `styles.css` einbinden. [DJR-Testlizenz](https://djr.com/license/testing)

## Lokal ansehen

Aus dem Projektordner:

```sh
python3 scripts/vorschau.py
```

Öffne http://127.0.0.1:8317/ in Safari. Die Vorschau aktualisiert den Katalog beim Neuladen automatisch und unterstützt Teilabrufe für Videos in Safari. Zum Beenden drücke im Terminal Control+C.

## Verhalten anpassen

- Bei mindestens 65 % Sichtbarkeit startet ein Film nach einer Sekunde stumm. Beim schnellen Vorbeiscrollen wird der Timer verworfen. Mit „Abspielen“ oder „Ton“ startet der Film sofort. Bei aktivierter Bewegungsreduktion oder einem vom Browser gemeldeten Datensparmodus startet er nur auf Wunsch. Wartezeit und Sichtbarkeit stehen in `app.js` bei `dwellTime` und `autoplayVisibility`.
- Das Impressum ist im Footer verlinkt. Anschrift, Kontakt und Wirtschafts-Identifikationsnummer stehen in `impressum.html`. Bei einer Änderung der E-Mail-Adresse auch `media/details.js` anpassen.
- `app.js`: In `measureCrop` legt der Faktor 1.12 den zusätzlichen Anfangszoom fest. `changeFrame` steuert Ausschnitt, Originalformat und Vollbild. Escape oder „Verkleinern“ führt zum Ausschnitt zurück.
- `styles.css`: Die Abschnitte zum Videorahmen, zum versetzten Foto-Raster und zur Wischgalerie bestimmen Größen und Übergänge. Die Einstellung für reduzierte Bewegung wird berücksichtigt.
- `app.js`: `photoFigure` erzeugt die Bildunterschriften. Die Galerie verwendet natives horizontales Scrollen mit Einrastpunkten sowie Pfeilbuttons und Pfeiltasten.
