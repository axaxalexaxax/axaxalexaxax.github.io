# 🦎 So pflegst du deine Webseite

Diese Anleitung erklärt Schritt für Schritt, wie du **neue Bilder, Videos und Musik**
auf deine Seite bringst und wie du **die Texte änderst**.
Du musst nichts programmieren. Du legst nur Dateien in Ordner und schreibst Texte.

---

## 🗺️ Teil 1: Wo liegt was?

Stell dir dein Projekt wie einen Schrank mit Schubladen vor.
Die wichtigste Schublade heißt **`media`**. Darin gibt es mehrere Fächer:

| Fach (Ordner) | Was kommt hinein? | Wo erscheint es auf der Seite? |
|---|---|---|
| `media/videos/` | Filme (`.mp4`, `.mov`) | Bereich **Film** |
| `media/audio/` | Musik und Töne (`.wav`, `.mp3`, `.aiff`, `.flac`) | Bereich **Audio** |
| `media/fotos-display/` | Deine **besten** Fotos, ganz groß | Bereich **Fotografie**, oben |
| `media/fotos-galerie/` | **Alle anderen** Fotos | Bereich **Fotografie**, unter „Galerie“ |
| `media/grafik/` | Logos, Plakate, Grafiken (`.png`, `.jpg`, `.pdf`) | Bereich **Grafik** |

Und dann gibt es noch **eine ganz wichtige Datei**:

> 📝 **`media/beschriftungen.txt`**: Hier stehen alle Texte zu deinen Werken.
> Also der Titel, der Text darunter und die Reihenfolge.

---

## 🖼️ Teil 2: Etwas Neues hinzufügen

Wir machen ein Beispiel: Du willst ein neues Foto `Sonnenuntergang.jpg` in die Galerie bringen.

### Schritt 1: Datei in das richtige Fach legen

Kopiere `Sonnenuntergang.jpg` in den Ordner **`media/fotos-galerie/`**.

> 💡 Die Datei darf riesig sein. Die Seite macht sie später selbst klein und schnell.
> Dein Original wird **nicht** verändert.

### Schritt 2: Den Zauberbefehl ausführen

Öffne das Terminal im Projektordner und tippe:

```powershell
npm run medien
```

Dann **Enter** drücken und warten, bis **„Fertig.“** erscheint.

Was der Befehl macht:
- 📸 Er macht deine Fotos klein und schnell fürs Internet.
- 🎬 Er wandelt Videos in 3 Qualitäten um (für schnelles und langsames Internet).
- 🎵 Er macht aus Musik kleine Dateien und malt die Wellenform.
- 📝 Er schreibt für jede **neue** Datei einen leeren Text-Zettel in `media/beschriftungen.txt`.

> ⏳ Bei Videos kann das ein paar Minuten dauern. Das ist normal.

### Schritt 3: Den Text schreiben

Öffne **`media/beschriftungen.txt`**. Ganz unten findest du jetzt einen neuen, leeren Zettel:

```
[fotos-galerie/Sonnenuntergang.jpg]
Reihenfolge =
Titel =
Unterschrift =
Alternativtext =
```

Fülle ihn aus, zum Beispiel so:

```
[fotos-galerie/Sonnenuntergang.jpg]
Reihenfolge = 140
Titel = Sonnenuntergang am Deich
Unterschrift = Aufgenommen in Emden, Sommer 2026
Alternativtext = Die Sonne geht orange hinter einem grünen Deich unter.
```

Speichern nicht vergessen! (**Strg + S**)

### Schritt 4: Den Zauberbefehl nochmal ausführen

```powershell
npm run medien
```

Jetzt kommt dein Text auf die Seite. Das geht diesmal ganz schnell,
weil die Bilder schon fertig sind.

### Schritt 5: Anschauen

```powershell
npm run dev
```

Dann im Browser **http://localhost:4321** öffnen. 🎉
Zum Beenden im Terminal **Strg + C** drücken.

### Schritt 6: Ins Internet hochladen

Auf dem Branch `astro-entwicklung` überträgst du deine Änderungen mit den Befehlen unten. Öffne danach auf GitHub einen Pull Request nach `main`. Nach dem Zusammenführen veröffentlicht GitHub Pages die Seite.

Drei Befehle, einer nach dem anderen:

```powershell
git add -A
```

```powershell
git commit -m "Neues Foto Sonnenuntergang"
```

```powershell
git push -u origin astro-entwicklung
```

> 💡 Zwischen die Anführungszeichen schreibst du kurz, was du gemacht hast.
> Das ist wie eine Notiz für dich selbst.

---

## 📝 Teil 3: Die Text-Zettel verstehen

Jeder Zettel in `media/beschriftungen.txt` sieht so aus:

```
[ordner/dateiname]
Reihenfolge = ...
Titel = ...
Unterschrift = ...
Alternativtext = ...
```

### `[ordner/dateiname]`: Der Name auf dem Zettel
Das sagt, zu welcher Datei der Zettel gehört.
⚠️ **Nicht ändern!** Sonst findet die Seite den Text nicht mehr.

### `Reihenfolge`: Wer kommt zuerst?
Eine Zahl. **Kleine Zahlen kommen zuerst.**

```
Reihenfolge = 10   → kommt als Erstes
Reihenfolge = 20   → kommt danach
Reihenfolge = 15   → kommt zwischen 10 und 20 🙂
```

> 💡 Tipp: Zähle in **Zehnerschritten** (10, 20, 30 …).
> Dann kannst du später etwas dazwischenschieben, z. B. die 15.
>
> Ist das Feld leer, kommt das Werk **ganz ans Ende**.

Die Reihenfolge gilt nur **innerhalb eines Fachs**. Videos werden also nur mit Videos sortiert.

### `Titel`: Die Überschrift
Der Name des Werks, groß und fett.
Ist das Feld leer, nimmt die Seite einfach den Dateinamen.

> Bei Fotos: Steht dort nur `Bild`, wird **kein** Titel angezeigt.
> So bleiben die Fotos schön ruhig.

📍 **Wo erscheinen Titel und Unterschrift?**
- **Film, Audio, Grafik, große Fotos (`fotos-display`):** direkt unter dem Werk.
- **Galerie (`fotos-galerie`):** erst, wenn jemand das Foto antippt und es groß aufgeht.
  In der Galerie-Übersicht sieht man nur die Bilder.

### `Unterschrift`: Der kleine Text darunter
Hier kannst du erzählen, wer mitgemacht hat, wo es war und so weiter.

✨ **Kleine Zaubertricks:**
- Schreibst du **`@name`**, wird daraus ein Link zu Instagram.
  `@prophecy_playground` → führt zu instagram.com/prophecy_playground
- Schreibst du einen **Link** (`https://…`), kann man ihn anklicken.
  YouTube-Links heißen dann automatisch „Auf YouTube ansehen“.
- **Mehr als eine Zeile?** Fang die nächste Zeile mit **einem Leerzeichen** an:

```
Unterschrift = Das ist die erste Zeile.
 Das ist die zweite Zeile.
 Und das die dritte.
```

### `Alternativtext`: Für Menschen, die nicht sehen können
Beschreibe in einem Satz, **was auf dem Bild zu sehen ist**.
Blinde Menschen lassen sich die Seite vorlesen. Dann hören sie diesen Satz.
Google versteht deine Bilder dadurch auch besser.

> Bei Videos und Musik gibt es dieses Feld nicht.

### Zeilen mit `#` am Anfang
Das sind Notizen. Die Seite ignoriert sie.

---

## 🔁 Teil 4: Ändern, tauschen, löschen

### ✏️ Einen Text ändern
1. Text in `media/beschriftungen.txt` ändern und speichern.
2. `npm run medien`
3. Hochladen (Teil 2, Schritt 6).

### 🔄 Ein Bild durch eine bessere Version ersetzen
1. Neue Datei **mit genau demselben Namen** in denselben Ordner legen (die alte überschreiben).
2. `npm run medien`. Die Seite merkt, dass sich die Datei geändert hat. Dein Text bleibt erhalten.
3. Hochladen.

### 🗑️ Etwas von der Seite entfernen
1. Die Datei aus dem `media`-Ordner löschen.
2. Führe `npm run medien` aus und prüfe die Hinweise zu fehlenden Originalen. Der normale Import behält vorhandene Werke bei.
3. Wenn alle übrigen Originale vorhanden sind, führe `npm run medien -- --aufraeumen` aus. Dieser Befehl entfernt die aufbereiteten Werke **aller** fehlenden Originale.
4. Hochladen.

Den Zettel in `beschriftungen.txt` darfst du danach auch löschen. Er stört aber nicht.

### Beats und Hintergrundmusik

Für Hörproben legst du eigene Beats in `media/audio/` und importierst sie wie Fotos. Der erste Beat ersetzt automatisch den Platzhalter. Bei der Wiedergabe pausiert die Hintergrundmusik.

Für die Hintergrundmusik legst du **eine** webfertige Datei als `src/assets/hintergrund.mp3` oder `src/assets/hintergrund.m4a` ab. Bei zwei Dateien wird die MP3 verwendet. Diese Datei wird direkt veröffentlicht. Starte die Vorschau bei Bedarf neu. Der Schalter unten rechts erscheint automatisch. Die Musik beginnt erst nach einem Klick, läuft in Schleife und pausiert während eines Films. Entferne die Datei, um den Schalter auszublenden.

### Filmübersicht

Die ersten drei Filme nach Reihenfolge sind sofort sichtbar. Die übrigen stehen im aufklappbaren Archiv. Mit `npm run medien -- --poster grocery_store_3.mp4` kannst du gezielt das Standbild für diesen Film neu erzeugen. Ersetze den Dateinamen durch den deines Films.

### ⭐ Ein Foto groß zeigen statt nur in der Galerie
Lege eine **Kopie** des Fotos zusätzlich in `media/fotos-display/`.
Es darf in beiden Ordnern sein.

### 🧹 Alles komplett neu machen lassen
Falls mal etwas komisch aussieht:

```powershell
npm run medien -- --alle
```

Das dauert länger, weil alle Videos neu umgewandelt werden.

---

## 👤 Teil 5: Texte über dich ändern

| Was willst du ändern? | Welche Datei? |
|---|---|
| „Über mich“-Text, Studium, Interessen, Freizeit, E-Mail | `src/data/profil.ts` |
| Impressum (Adresse, Telefon) | `src/pages/impressum.astro` |
| Foto bei „Über mich“ | Datei `src/assets/ueber-mich.jpg` ersetzen (gleicher Name!) |
| Logo | `src/assets/logo.svg` **und** `public/favicon.svg` ersetzen |

In `src/data/profil.ts` sieht es so aus:

```ts
email: "i.alexander.i@icloud.com",
einleitung: "Ich mache Filme, fotografiere und gestalte Grafiken. …",
```

⚠️ **Nur den Text zwischen den Anführungszeichen `"…"` ändern.**
Die Anführungszeichen, Kommas und Klammern drumherum müssen bleiben, sonst geht die Seite kaputt.

Bei diesen Dateien brauchst du **kein** `npm run medien`. Einfach speichern, anschauen, hochladen.

---

## 🆘 Teil 6: Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Mein neues Bild ist nicht auf der Seite | Liegt es im richtigen Ordner? Hast du `npm run medien` ausgeführt? |
| Mein Text erscheint nicht | Gespeichert? Danach `npm run medien`? Stimmt der Name in `[...]` genau? |
| Die Reihenfolge stimmt nicht | Hast du überall eine Zahl eingetragen? Leere Felder kommen ans Ende. |
| `npm` wird nicht gefunden | Das Terminal muss im Projektordner geöffnet sein. |
| Beim ersten Mal auf einem neuen Computer | Einmal `npm install` ausführen. |
| Die Seite im Browser zeigt alte Sachen | **Strg + F5** drücken (neu laden ohne Zwischenspeicher). |
| Videos laufen in der Vorschau nicht | Im Terminal **Strg + C**, dann nochmal `npm run dev` und die Seite neu laden. |

---

## ⚠️ Ganz wichtig: Deine Originale!

Deine **Original-Dateien** in `media/` (die großen Fotos, Videos und WAVs)
werden **nicht** ins Internet hochgeladen. Sie bleiben **nur auf deinem Computer**.

👉 **Mach immer eine Sicherungskopie** von deinem `media`-Ordner,
zum Beispiel auf einer externen Festplatte oder in einer Cloud.
Wenn dein Computer kaputtgeht, sind sie sonst weg.

Nur `media/beschriftungen.txt` wird mit hochgeladen.

---

## 📋 Spickzettel

```
1. Datei in den richtigen media-Ordner legen
2. npm run medien
3. Text in media/beschriftungen.txt schreiben und speichern
4. npm run medien
5. npm run dev  → anschauen auf http://localhost:4321
6. git add -A
   git commit -m "Was ich gemacht habe"
   git push -u origin astro-entwicklung
```

Fertig! 🦎✨
