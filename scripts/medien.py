"""Pflegt die Textvorlage, Webvorschauen und den statischen Katalog für GitHub Pages."""
import configparser
import json
import re
import shutil
import subprocess
from pathlib import Path
from threading import Lock
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "media"
FOTOS = {".avif", ".webp", ".jpeg", ".jpg", ".png"}
FILME = {".mp4", ".webm", ".m4v", ".mov"}
BILDER = FOTOS | {".pdf"}
ORDNER = {
    "videos": FILME,
    "fotos-display": BILDER,
    "fotos-galerie": BILDER,
    "grafik": BILDER | {".svg"},
}
TEXTE = MEDIA / "beschriftungen.txt"
_schreibsperre = Lock()


def sortierschluessel(datei, texte):
    """Kleinere Positionsnummern zuerst, bei Gleichstand nach Dateinamen."""
    schluessel = datei.relative_to(MEDIA).as_posix()
    nummer = texte.get(schluessel, "Reihenfolge", fallback="").strip()
    # Leere oder ungültige Felder kommen hinter alle nummerierten Werke.
    position = int(nummer) if re.fullmatch(r"[0-9]+", nummer) else float("inf")
    name = [int(teil) if teil.isdigit() else teil.casefold()
            for teil in re.split(r"(\d+)", datei.name)]
    return position, name, datei.name


def webpfad(datei):
    return quote(datei.relative_to(ROOT).as_posix())


def lese_beschriftungen():
    texte = configparser.ConfigParser(interpolation=None, delimiters=("=",),
                                      default_section="__standard__")
    try:
        texte.read(TEXTE, encoding="utf-8-sig")
    except (configparser.Error, UnicodeError) as fehler:
        raise ValueError(f"Bitte die Einträge in {TEXTE.name} prüfen. {fehler}") from fehler
    return texte


def vorschau(datei):
    """Verkleinerte Bilder und die erste PDF-Seite; Originaldateien bleiben erhalten."""
    if datei.suffix.lower() == ".svg":
        return datei
    ist_grafik = datei.parent.name == "grafik"
    formatname = "png" if ist_grafik else "jpeg"
    dateiname = datei.name + (".png" if ist_grafik else ".jpg")
    ziel = MEDIA / "vorschauen" / datei.parent.name / dateiname
    if ziel.exists() and ziel.stat().st_mtime_ns >= datei.stat().st_mtime_ns:
        return ziel
    # Bei HDR-JPEGs kann sips eine schwarze Vorschau liefern. ImageMagick
    # liest das normale JPEG-Bild vor der zusätzlichen HDR-Ebene.
    if datei.suffix.lower() in {".jpg", ".jpeg"} and shutil.which("magick"):
        befehl = ["magick", str(datei) + "[0]", "-auto-orient", "-thumbnail",
                  "1600x1600>", "-quality", "85"]
    elif shutil.which("sips"):
        befehl = ["sips", "-Z", "1600", "-s", "format", formatname, str(datei), "--out"]
    else:
        befehl = []
    if befehl:
        ziel.parent.mkdir(parents=True, exist_ok=True)
        temp = ziel.with_name(".neu-" + ziel.name)
        result = subprocess.run([*befehl, str(temp)], capture_output=True)
        if result.returncode == 0 and temp.exists() and temp.stat().st_size:
            temp.replace(ziel)
            return ziel
        temp.unlink(missing_ok=True)
    return None if datei.suffix.lower() == ".pdf" else datei


def medieneintrag(datei, text):
    name = re.sub(r"^\d+[\s_-]+", "", datei.stem)
    titel = name.replace("_", " ").replace("-", " ").strip() or datei.stem
    eintrag = {"src": webpfad(datei), "title": text.get("Titel") or titel}
    for feld, key in (("Unterschrift", "caption"), ("Alternativtext", "alt")):
        if text.get(feld):
            eintrag[key] = text[feld]
    if datei.suffix.lower() in FILME:
        for endung, key in ((".jpg", "poster"), (".vtt", "captions")):
            begleitdatei = datei.with_suffix(endung)
            if begleitdatei.is_file():
                eintrag[key] = webpfad(begleitdatei)
    else:
        bild = vorschau(datei)
        if bild:
            eintrag["preview"] = webpfad(bild)
        if datei.suffix.lower() == ".pdf":
            eintrag["pdf"] = True
    return eintrag


def aktualisieren():
    with _schreibsperre:
        texte = lese_beschriftungen()
        katalog = {}
        neue_abschnitte = []
        for gruppe, endungen in ORDNER.items():
            katalog[gruppe] = []
            ordner = MEDIA / gruppe
            if not ordner.is_dir():
                continue
            dateien = (datei for datei in ordner.iterdir()
                       if datei.is_file() and datei.suffix.lower() in endungen)
            for datei in sorted(dateien, key=lambda datei: sortierschluessel(datei, texte)):
                schluessel = datei.relative_to(MEDIA).as_posix()
                if schluessel in texte:
                    beschriftung = texte[schluessel]
                else:
                    beschriftung = {}
                    block = f"\n[{schluessel}]\nReihenfolge =\nTitel =\nUnterschrift =\n"
                    if gruppe != "videos":
                        block += "Alternativtext =\n"
                    neue_abschnitte.append(block)
                katalog[gruppe].append(medieneintrag(datei, beschriftung))
        if neue_abschnitte:
            with TEXTE.open("a", encoding="utf-8") as vorlage:
                vorlage.writelines(neue_abschnitte)
        ziel = MEDIA / "katalog.js"
        inhalt = ("// Automatisch erstellt. Texte in beschriftungen.txt bearbeiten.\n"
                  + "window.PORTFOLIO_DATEIEN = " + json.dumps(katalog, indent=2, ensure_ascii=False) + ";\n")
        if not ziel.exists() or ziel.read_text(encoding="utf-8") != inhalt:
            temp = ziel.with_suffix(".tmp")
            temp.write_text(inhalt, encoding="utf-8")
            temp.replace(ziel)


if __name__ == "__main__":
    try:
        aktualisieren()
    except ValueError as fehler:
        raise SystemExit(str(fehler))
