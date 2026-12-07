// Bereitet die Originale aus media/ für die Webseite auf.
//
//   npm run medien            nur neue oder geänderte Dateien verarbeiten
//   npm run medien -- --alle  alles neu erzeugen
//   npm run medien -- --aufraeumen  Werke ohne Original auch aus dem Katalog entfernen
//   npm run medien -- --poster film.mp4  nur das Standbild eines Films erneuern
//
// Fotos, Grafiken, PDFs -> src/assets/medien/<ordner>/<name>.jpg|webp (max. 2560 px)
//                          Astro macht daraus beim Build AVIF/WebP in mehreren Größen.
// Videos                -> public/videos/<name>/ als HLS (360p, 720p, 1080p) + Standbild.
// Texte                 -> media/beschriftungen.txt (neue Dateien bekommen leere Abschnitte)
// Katalog               -> src/data/medien.json (wird von der Seite gelesen)
//
// Die Originale in media/ werden nicht verändert und nicht zu GitHub hochgeladen.

import { execFile } from "node:child_process";
import { createReadStream, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import ffprobe from "ffprobe-static";
import sharp from "sharp";

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MEDIA = path.join(ROOT, "media");
const TEXTE = path.join(MEDIA, "beschriftungen.txt");
const BILD_ZIEL = path.join(ROOT, "src", "assets", "medien");
const VIDEO_ZIEL = path.join(ROOT, "public", "videos");
const AUDIO_ZIEL = path.join(ROOT, "public", "audio");
const KATALOG = path.join(ROOT, "src", "data", "medien.json");
const { values: optionen } = parseArgs({
  options: {
    alle: { type: "boolean" },
    aufraeumen: { type: "boolean" },
    poster: { type: "string" },
  },
});

const FOTOS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".tif", ".tiff"]);
const FILME = new Set([".mp4", ".mov", ".m4v", ".webm", ".mkv"]);
const TOENE = new Set([".wav", ".aif", ".aiff", ".flac", ".mp3", ".m4a", ".ogg", ".opus"]);
const ORDNER = {
  audio: TOENE,
  videos: FILME,
  "fotos-display": new Set([...FOTOS, ".pdf"]),
  "fotos-galerie": new Set([...FOTOS, ".pdf"]),
  grafik: new Set([...FOTOS, ".pdf", ".svg"]),
};

const MAX_KANTE = 2560;
// Qualitätsstufen: kürzere Bildkante, Videobitrate (Obergrenze), Audiobitrate.
const STUFEN = [
  { name: "360p", kante: 360, rate: 900, audio: 96 },
  { name: "720p", kante: 720, rate: 2800, audio: 128 },
  { name: "1080p", kante: 1080, rate: 5500, audio: 160 },
];

// ---------- Beschriftungen (INI-Format wie bisher) ----------

function leseTexte(inhalt) {
  const abschnitte = new Map();
  let aktuell = null;
  let letzterSchluessel = null;
  for (const zeile of inhalt.split(/\r?\n/)) {
    if (/^\s*[#;]/.test(zeile) || zeile.trim() === "") {
      if (zeile.trim() === "") letzterSchluessel = null;
      continue;
    }
    const kopf = zeile.match(/^\[(.+)\]\s*$/);
    if (kopf) {
      aktuell = {};
      abschnitte.set(kopf[1].trim(), aktuell);
      letzterSchluessel = null;
      continue;
    }
    if (!aktuell) continue;
    if (/^\s/.test(zeile) && letzterSchluessel) {
      aktuell[letzterSchluessel] += "\n" + zeile.trim();
      continue;
    }
    const paar = zeile.match(/^([^=]+)=(.*)$/);
    if (paar) {
      letzterSchluessel = paar[1].trim().toLowerCase();
      aktuell[letzterSchluessel] = paar[2].trim();
    }
  }
  return abschnitte;
}

function slug(text) {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "datei";
}

function titelAusDatei(datei) {
  return path.parse(datei).name.replace(/[_-]+/g, " ").trim();
}

// ---------- Hilfen ----------

const CACHE = path.join(MEDIA, ".cache");
const MERKZETTEL = path.join(CACHE, "verarbeitet.json");
const IMPORT = path.join(CACHE, "import");
const ausgaben = new Map();

// Ein Inhaltsvergleich erkennt auch Dateien mit identischer Größe und altem Datum.
async function pruefsumme(datei) {
  const hash = createHash("sha256");
  for await (const block of createReadStream(datei)) hash.update(block);
  return hash.digest("hex");
}

// Alle Ausgaben erst vorbereiten. Kein fehlgeschlagener Encoder löscht das letzte Ergebnis.
async function vorbereiten(ziel) {
  const temp = path.join(IMPORT, "neu", path.relative(ROOT, ziel));
  await fs.mkdir(path.dirname(temp), { recursive: true });
  ausgaben.set(ziel, temp);
  return temp;
}

async function textVorbereiten(ziel, inhalt) {
  if (existsSync(ziel) && (await fs.readFile(ziel, "utf8")) === inhalt) return;
  await fs.writeFile(await vorbereiten(ziel), inhalt, "utf8");
}

async function uebernehmen() {
  const erledigt = [];
  try {
    for (const [ziel, temp] of ausgaben) {
      await fs.mkdir(path.dirname(ziel), { recursive: true });
      const sicherung = path.join(IMPORT, "alt", path.relative(ROOT, ziel));
      if (existsSync(ziel)) {
        await fs.mkdir(path.dirname(sicherung), { recursive: true });
        await fs.rename(ziel, sicherung);
      }
      erledigt.push({ ziel, sicherung });
      if (temp) await fs.rename(temp, ziel);
    }
  } catch (fehler) {
    for (const { ziel, sicherung } of erledigt.reverse()) {
      await fs.rm(ziel, { recursive: true, force: true });
      if (existsSync(sicherung)) await fs.rename(sicherung, ziel);
    }
    await fs.rm(path.join(IMPORT, "alt"), { recursive: true, force: true });
    throw fehler;
  }
}

async function probe(datei) {
  const { stdout } = await run(ffprobe.path, [
    "-v", "error", "-print_format", "json",
    "-show_streams", "-show_format",
    datei,
  ]);
  const daten = JSON.parse(stdout);
  const video = daten.streams.find((s) => s.codec_type === "video");
  const audio = daten.streams.some((s) => s.codec_type === "audio");
  if (!video || !(Number(daten.format.duration) > 0)) throw new Error("Keine gültige Videospur.");
  let { width, height } = video;
  const drehung = Math.abs(Number(video.side_data_list?.find((d) => d.rotation != null)?.rotation ?? video.tags?.rotate ?? 0));
  if (drehung === 90 || drehung === 270) [width, height] = [height, width];
  return { width, height, audio, dauer: Number(daten.format.duration) };
}

const gerade = (n) => Math.max(2, Math.round(n / 2) * 2);

// ---------- Bilder ----------

async function pdfZuBild(datei) {
  const mupdf = await import("mupdf");
  const doc = mupdf.Document.openDocument(await fs.readFile(datei), "application/pdf");
  const seite = doc.loadPage(0);
  const [x0, y0, x1, y1] = seite.getBounds();
  const faktor = MAX_KANTE / Math.max(x1 - x0, y1 - y0);
  const pixmap = seite.toPixmap(mupdf.Matrix.scale(faktor, faktor), mupdf.ColorSpace.DeviceRGB, true);
  return Buffer.from(pixmap.asPNG());
}

async function bildVerarbeiten(ordner, datei, slugName) {
  const quelle = path.join(MEDIA, ordner, datei);
  const endung = path.extname(datei).toLowerCase();
  const eingabe = endung === ".pdf" ? await pdfZuBild(quelle) : quelle;

  const meta = await sharp(eingabe, { density: 300 }).metadata();
  // Grafiken mit echter Transparenz werden WebP (behält Transparenz, viel kleiner als PNG),
  // alles andere wird JPEG.
  let transparent = false;
  if (meta.hasAlpha) {
    const { isOpaque } = await sharp(eingabe, { density: 300 }).stats();
    transparent = !isOpaque;
  }
  const format = transparent ? "webp" : "jpg";
  const ziel = path.join(BILD_ZIEL, ordner, `${slugName}.${format}`);

  const bild = sharp(eingabe, { density: 300 })
    .rotate()
    .resize(MAX_KANTE, MAX_KANTE, { fit: "inside", withoutEnlargement: true });
  if (transparent) bild.webp({ quality: 92, alphaQuality: 100, effort: 6 });
  else bild.flatten({ background: "#ffffff" }).jpeg({ quality: 86, mozjpeg: true });
  const { width, height } = await bild.toFile(await vorbereiten(ziel));
  console.log(`  Bild   ${ordner}/${datei}`);
  return { bild: path.relative(path.join(ROOT, "src"), ziel).split(path.sep).join("/"), width, height };
}

// ---------- Videos ----------

// Bei einem schwarzen Vorspann später im Film nach einem brauchbaren Motiv suchen.
async function standbild(quelle, ziel, dauer) {
  let auswahl;
  for (const zeit of [Math.min(1, dauer / 2), dauer / 3, dauer * 0.65]) {
    const { stdout } = await run(
      ffmpegPath,
      ["-v", "error", "-ss", zeit.toFixed(3), "-i", quelle, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"],
      { encoding: "buffer", maxBuffer: 256 * 1024 * 1024 },
    );
    if (!stdout.length) continue;
    const grau = await sharp(stdout).resize(64, 64).greyscale().raw().toBuffer();
    const helligkeit = grau.reduce((summe, wert) => summe + wert, 0) / grau.length;
    if (!auswahl || helligkeit > auswahl.helligkeit) auswahl = { stdout, helligkeit };
    if (helligkeit >= 16) break;
  }
  if (!auswahl) throw new Error("Kein Standbild lesbar.");
  await sharp(auswahl.stdout).resize(1920, 1920, { fit: "inside" })
    .jpeg({ quality: 82, mozjpeg: true }).toFile(await vorbereiten(ziel));
}

async function videoVerarbeiten(datei, slugName) {
  const quelle = path.join(MEDIA, "videos", datei);
  const ordner = await vorbereiten(path.join(VIDEO_ZIEL, slugName));
  const master = path.join(ordner, "master.m3u8");
  const poster = path.join(BILD_ZIEL, "videos", `${slugName}.jpg`);
  const info = await probe(quelle);
  const kurz = Math.min(info.width, info.height);
  const hochkant = info.height > info.width;

  // Nie hochskalieren: Stufen über der Originalgröße fallen weg.
  const stufen = STUFEN.filter((s, i) => s.kante <= kurz || i === 0).map((s) => {
    const k = Math.min(s.kante, kurz);
    const lang = gerade((k * Math.max(info.width, info.height)) / kurz);
    return { ...s, w: hochkant ? gerade(k) : lang, h: hochkant ? lang : gerade(k) };
  });

  await fs.mkdir(ordner, { recursive: true });
  const n = stufen.length;
  const filter =
    `[0:v]split=${n}${stufen.map((_, i) => `[v${i}]`).join("")};` +
    stufen.map((s, i) => `[v${i}]scale=${s.w}:${s.h}:flags=lanczos,setsar=1[o${i}]`).join(";");
  const args = ["-y", "-v", "error", "-stats", "-i", quelle, "-filter_complex", filter];
  stufen.forEach((s, i) => {
    args.push("-map", `[o${i}]`);
    args.push(
      `-c:v:${i}`, "libx264", `-profile:v:${i}`, "high", `-crf:v:${i}`, "21",
      `-maxrate:v:${i}`, `${s.rate}k`, `-bufsize:v:${i}`, `${s.rate * 2}k`,
    );
  });
  if (info.audio) {
    stufen.forEach((s, i) => {
      args.push("-map", "0:a:0", `-c:a:${i}`, "aac", `-b:a:${i}`, `${s.audio}k`);
    });
    args.push("-ac", "2");
  }
  args.push(
    "-preset", "medium", "-pix_fmt", "yuv420p",
    // Alle 2 Sekunden ein Keyframe, damit der Player sauber zwischen Stufen wechseln kann.
    "-force_key_frames", "expr:gte(t,n_forced*2)", "-sc_threshold", "0",
    "-f", "hls", "-hls_time", "4", "-hls_playlist_type", "vod",
    "-hls_flags", "independent_segments",
    "-hls_segment_filename", path.join(ordner, "%v", "teil_%03d.ts"),
    "-master_pl_name", "master.m3u8",
    "-var_stream_map", stufen.map((s, i) => (info.audio ? `v:${i},a:${i},name:${s.name}` : `v:${i},name:${s.name}`)).join(" "),
    path.join(ordner, "%v", "index.m3u8"),
  );
  console.log(`  Video  ${datei}  (${stufen.map((s) => s.name).join(", ")}) …`);
  await run(ffmpegPath, args, { maxBuffer: 64 * 1024 * 1024 });
  // Unter Windows schreibt ffmpeg Backslashes in die Playlist – Browser brauchen "/".
  const playlist = await fs.readFile(master, "utf8");
  if (playlist.includes("\\")) await fs.writeFile(master, playlist.replaceAll("\\", "/"), "utf8");

  await standbild(quelle, poster, info.dauer);

  return {
    hls: `videos/${slugName}/master.m3u8`,
    bild: path.relative(path.join(ROOT, "src"), poster).split(path.sep).join("/"),
    width: info.width,
    height: info.height,
    dauer: Math.round(info.dauer),
  };
}

// ---------- Audio ----------
// Zwei Versionen: "hoch" (AAC 192 kbit/s) für gute Verbindungen, "niedrig"
// (AAC 96 kbit/s) für Datensparmodus/langsames Netz. Dazu eine Wellenform.

const BALKEN = 160;

async function audioVerarbeiten(datei, slugName) {
  const quelle = path.join(MEDIA, "audio", datei);
  const ordner = await vorbereiten(path.join(AUDIO_ZIEL, slugName));
  const wellenDatei = path.join(ordner, "wellenform.json");

  await fs.mkdir(ordner, { recursive: true });
  console.log(`  Audio  ${datei} …`);
  for (const [name, rate] of [["hoch", "192k"], ["niedrig", "96k"]]) {
    await run(ffmpegPath, [
      "-y", "-v", "error", "-i", quelle, "-vn", "-map_metadata", "-1",
      "-c:a", "aac", "-b:a", rate, "-ac", "2", "-ar", "44100",
      "-movflags", "+faststart", path.join(ordner, `${name}.m4a`),
    ]);
  }
  // Wellenform: Ton als Mono-Rohdaten lesen und pro Balken den Spitzenwert nehmen.
  const { stdout } = await run(
    ffmpegPath,
    ["-v", "error", "-i", quelle, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
    { encoding: "buffer", maxBuffer: 512 * 1024 * 1024 },
  );
  const proben = new Int16Array(stdout.buffer, stdout.byteOffset, Math.floor(stdout.length / 2));
  const proBalken = Math.max(1, Math.floor(proben.length / BALKEN));
  const werte = Array.from({ length: BALKEN }, (_, i) => {
    let spitze = 0;
    for (let j = i * proBalken; j < Math.min((i + 1) * proBalken, proben.length); j++) {
      spitze = Math.max(spitze, Math.abs(proben[j]));
    }
    return spitze;
  });
  const max = Math.max(...werte, 1);
  const wellenform = werte.map((w) => Math.round((w / max) * 1000) / 1000);
  const dauer = Math.round(proben.length / 8000);
  await fs.writeFile(wellenDatei, JSON.stringify({ dauer, wellenform }), "utf8");
  return {
    audio: { hoch: `audio/${slugName}/hoch.m4a`, niedrig: `audio/${slugName}/niedrig.m4a` },
    dauer,
    wellenform,
  };
}

// ---------- Ablauf ----------

function bildpfad(ordner, werk) {
  const endung = path.extname(werk.bild);
  if (![".jpg", ".webp", ".png"].includes(endung)) throw new Error("Ungültiges Bildformat im Katalog.");
  return path.join(BILD_ZIEL, ordner, werk.id + endung);
}

// Nur vom Skript erzeugte Dateien eines bekannten Werks zum Entfernen vormerken.
function entfernen(ordner, werk) {
  if (werk.bild) ausgaben.set(bildpfad(ordner, werk), null);
  if (werk.hls) ausgaben.set(path.join(VIDEO_ZIEL, werk.id), null);
  if (werk.audio) ausgaben.set(path.join(AUDIO_ZIEL, werk.id), null);
}

async function playlistVollstaendig(datei) {
  if (!existsSync(datei)) return false;
  const zeilen = (await fs.readFile(datei, "utf8")).split(/\r?\n/);
  const verweise = zeilen.filter((zeile) => zeile && !zeile.startsWith("#"));
  if (!verweise.length) return false;
  for (const verweis of verweise) {
    const pfad = path.join(path.dirname(datei), verweis);
    if (!existsSync(pfad)) return false;
    if (verweis.endsWith(".m3u8") && path.basename(datei) === "master.m3u8") {
      if (path.basename(pfad) !== "index.m3u8") return false;
      if (!(await playlistVollstaendig(pfad))) return false;
    }
  }
  return true;
}

async function vollstaendig(ordner, werk) {
  if (werk.bild && !existsSync(bildpfad(ordner, werk))) return false;
  if (werk.hls) return playlistVollstaendig(path.join(VIDEO_ZIEL, werk.id, "master.m3u8"));
  if (werk.audio) return ["hoch.m4a", "niedrig.m4a", "wellenform.json"]
    .every((name) => existsSync(path.join(AUDIO_ZIEL, werk.id, name)));
  return true;
}

async function importieren() {
  const bisher = existsSync(KATALOG) ? JSON.parse(await fs.readFile(KATALOG, "utf8")) : {};
  for (const werk of Object.values(bisher).flat()) {
    if (!/^[a-z0-9-]+$/.test(werk.id)) throw new Error("Ungültige Medien-ID im Katalog.");
  }
  if (optionen.poster !== undefined) {
    const film = bisher.videos?.find((v) => v.datei === "videos/" + optionen.poster);
    if (!film || path.basename(optionen.poster) !== optionen.poster) throw new Error("Film im Katalog nicht gefunden.");
    const quelle = path.join(MEDIA, film.datei);
    await standbild(quelle, bildpfad("videos", film), (await probe(quelle)).dauer);
    return;
  }

  const texteRoh = existsSync(TEXTE) ? await fs.readFile(TEXTE, "utf8") : "";
  if (!texteRoh.trim() && Object.values(bisher).some((liste) => liste.length)) {
    throw new Error("media/beschriftungen.txt fehlt oder ist leer. Bitte die Datei wiederherstellen.");
  }
  const texte = leseTexte(texteRoh);
  const neueAbschnitte = [];
  const katalog = {};
  const cache = existsSync(MERKZETTEL) ? JSON.parse(await fs.readFile(MERKZETTEL, "utf8")) : {};
  const summen = {};
  let anzahl = 0;

  for (const [ordner, endungen] of Object.entries(ORDNER)) {
    const verzeichnis = path.join(MEDIA, ordner);
    const alt = new Map((bisher[ordner] ?? []).map((werk) => [werk.datei, werk]));
    if (optionen.aufraeumen && alt.size && !existsSync(verzeichnis)) {
      throw new Error(`Der Originalordner media/${ordner} fehlt. Aufräumen abgebrochen.`);
    }
    await fs.mkdir(verzeichnis, { recursive: true });
    const dateien = (await fs.readdir(verzeichnis, { withFileTypes: true }))
      .filter((d) => d.isFile() && endungen.has(path.extname(d.name).toLowerCase()) && !d.name.startsWith("."))
      .map((d) => d.name).sort();
    anzahl += dateien.length;
    console.log(`${ordner}: ${dateien.length} Dateien`);

    const eintraege = [];
    const slugs = new Set([...alt.values()].map((werk) => werk.id));
    for (const datei of dateien) {
      const schluessel = `${ordner}/${datei}`;
      const quelle = path.join(verzeichnis, datei);
      const vorher = alt.get(schluessel);
      alt.delete(schluessel);
      if (!texte.has(schluessel)) {
        neueAbschnitte.push(
          `\n[${schluessel}]\nReihenfolge =\nTitel =\nUnterschrift =` +
            (ordner === "videos" || ordner === "audio" ? "" : "\nAlternativtext =") + "\n",
        );
        texte.set(schluessel, {});
      }
      const t = texte.get(schluessel);
      let id = vorher?.id ?? slug(path.parse(datei).name);
      while (!vorher && slugs.has(id)) id += "-2";
      slugs.add(id);

      const hash = await pruefsumme(quelle);
      summen[schluessel] = hash;
      let medien = vorher;
      if (optionen.alle || !vorher || cache[schluessel] !== hash || !(await vollstaendig(ordner, vorher))) {
        console.log(`Verarbeite ${schluessel}`);
        if (ordner === "videos") medien = await videoVerarbeiten(datei, id);
        else if (ordner === "audio") medien = await audioVerarbeiten(datei, id);
        else medien = await bildVerarbeiten(ordner, datei, id);
        if (vorher?.bild && vorher.bild !== medien.bild) ausgaben.set(bildpfad(ordner, vorher), null);
        if (await pruefsumme(quelle) !== hash) throw new Error(`${schluessel} wurde während des Imports geändert.`);
      }
      const reihenfolge = Number.parseFloat(t.reihenfolge);
      eintraege.push({
        id,
        datei: schluessel,
        ...medien,
        titel: t.titel || titelAusDatei(datei),
        unterschrift: t.unterschrift || "",
        alt: t.alternativtext || t.titel || "",
        reihenfolge: Number.isFinite(reihenfolge) ? reihenfolge : null,
      });
    }

    // Ein frischer Git-Klon enthält nur fertige Ausgaben. Fehlende Quellen sind kein Löschauftrag.
    for (const werk of alt.values()) {
      if (optionen.aufraeumen) {
        entfernen(ordner, werk);
        console.log(`Entfernen vorgemerkt: ${werk.datei}`);
      } else {
        console.warn(`Original fehlt, Werk bleibt erhalten: ${werk.datei}`);
        eintraege.push(werk);
        if (cache[werk.datei]) summen[werk.datei] = cache[werk.datei];
      }
    }
    eintraege.sort((a, b) =>
      (a.reihenfolge ?? Infinity) - (b.reihenfolge ?? Infinity) || a.datei.localeCompare(b.datei));
    katalog[ordner] = eintraege;
  }
  if (!anzahl && optionen.aufraeumen) throw new Error("Keine Originale gefunden. Aufräumen abgebrochen.");
  const aktuell = existsSync(TEXTE) ? await fs.readFile(TEXTE, "utf8") : "";
  if (aktuell !== texteRoh) throw new Error("Beschriftungen wurden während des Imports geändert. Bitte erneut starten.");
  if (neueAbschnitte.length) {
    await textVorbereiten(TEXTE, texteRoh + neueAbschnitte.join(""));
    console.log(`${neueAbschnitte.length} neue Abschnitte in media/beschriftungen.txt – bitte Texte ergänzen.`);
  }
  await textVorbereiten(KATALOG, JSON.stringify(katalog, null, 2) + "\n");
  await textVorbereiten(MERKZETTEL, JSON.stringify(summen, null, 2) + "\n");
}

async function main() {
  await fs.mkdir(CACHE, { recursive: true });
  // Das exklusive Arbeitsverzeichnis verhindert zwei gleichzeitige Importe.
  try {
    await fs.mkdir(IMPORT);
  } catch (fehler) {
    if (fehler.code !== "EEXIST") throw fehler;
    throw new Error("Ein Import läuft oder wurde unterbrochen. Bitte media/.cache/import prüfen.");
  }
  try {
    await importieren();
    await uebernehmen();
  } catch (fehler) {
    // Bei einer fehlgeschlagenen Wiederherstellung die Sicherung zur Rettung behalten.
    if (existsSync(path.join(IMPORT, "alt"))) {
      console.error("Sicherung prüfen:", IMPORT);
      throw fehler;
    }
    await fs.rm(IMPORT, { recursive: true, force: true });
    throw fehler;
  }
  await fs.rm(IMPORT, { recursive: true, force: true });
  console.log("Fertig.");
}

main().catch((fehler) => {
  console.error(fehler.message);
  process.exitCode = 1;
});
