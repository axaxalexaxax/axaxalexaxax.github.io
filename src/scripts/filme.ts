// HLS-Streams in der Filmübersicht und im großen Player.
import type Hls from "hls.js";
import { pausiereScroll, setzeScrollFort } from "./scroll";

type Verbindung = EventTarget & { saveData?: boolean; effectiveType?: string };
const verbindung = (navigator as Navigator & { connection?: Verbindung }).connection;
const wenigBewegung = matchMedia("(prefers-reduced-motion: reduce)");
const karten = [...document.querySelectorAll<HTMLElement>("[data-film]")];
const kino = document.querySelector<HTMLDialogElement>("#kino")!;

// Bei einem fehlerhaften Vorschaubild die WebP-Fassung des Players verwenden.
for (const karte of karten) {
  const bild = karte.querySelector<HTMLImageElement>("picture:last-of-type img");
  const poster = karte.dataset.poster;
  if (!bild || !poster) continue;
  const ersatz = () => {
    bild.closest("picture")?.querySelectorAll("source").forEach((quelle) => quelle.remove());
    bild.removeAttribute("srcset");
    bild.src = poster;
  };
  if (bild.complete && !bild.naturalWidth) ersatz();
  else bild.addEventListener("error", ersatz, { once: true });
}

function datenSparen() {
  return verbindung?.saveData || ["slow-2g", "2g", "3g"].includes(verbindung?.effectiveType ?? "");
}

interface Wiedergabe {
  signal: AbortSignal;
  vorschau: boolean;
  fehler: () => void;
  bereit?: (hls: Hls) => void;
  stufenwechsel?: () => void;
}

// Ein Abbruch beendet auch laufende Downloads. Nach einem Filmwechsel darf
// ein verspäteter Import keinen Player mehr an dasselbe Video hängen.
async function abspielen(video: HTMLVideoElement, quelle: string, optionen: Wiedergabe) {
  const { signal, vorschau, fehler } = optionen;
  let stream: Hls | undefined;

  signal.addEventListener("abort", () => {
    video.pause();
    stream?.destroy();
    video.removeAttribute("src");
    video.load();
  }, { once: true });
  video.addEventListener("error", fehler, { signal });

  try {
    // Chrome meldet ebenfalls „maybe“. Die HLS-Dokumentation empfiehlt daher
    // den nativen Pfad bei ManagedMediaSource (Safari) oder ohne MediaSource.
    const nativ = video.canPlayType("application/vnd.apple.mpegurl") !== "";
    const direkt = nativ && ("ManagedMediaSource" in window || !("MediaSource" in window));
    const modul = direkt ? null : await import("hls.js").catch(() => null);
    if (signal.aborted) return;

    const Hls = modul?.default;
    if (Hls?.isSupported()) {
      const hls = new Hls({
        capLevelToPlayerSize: !vorschau,
        startLevel: datenSparen() || vorschau ? 0 : -1,
        maxBufferLength: vorschau ? 4 : 15,
        maxMaxBufferLength: vorschau ? 8 : 30,
      });
      stream = hls;
      hls.on(Hls.Events.ERROR, (_, info) => {
        // Vorübergehende Netzwerkfehler behandelt hls.js selbst.
        if (info.fatal && !signal.aborted) fehler();
      });
      hls.on(Hls.Events.MANIFEST_PARSED, () => optionen.bereit?.(hls));
      hls.on(Hls.Events.LEVEL_SWITCHED, () => optionen.stufenwechsel?.());
      hls.loadSource(quelle);
      hls.attachMedia(video);
    } else if (nativ) {
      video.src = quelle;
    } else {
      return fehler();
    }
    await video.play();
  } catch (fehlergrund) {
    if (signal.aborted) return;
    // Ist der automatische Start gesperrt, bleiben die nativen Steuerelemente bedienbar.
    if (!vorschau && fehlergrund instanceof DOMException &&
        ["NotAllowedError", "AbortError"].includes(fehlergrund.name)) return;
    fehler();
  }
}

// ---------- Filmarchiv ----------

const umschalter = document.querySelector<HTMLButtonElement>("[data-film-toggle]");
const archiv = document.getElementById("film-archiv");
if (umschalter && archiv) {
  const vorschauStreifen = document.querySelector<HTMLElement>("[data-film-teaser]");
  const text = umschalter.querySelector("[data-film-toggle-text]")!;
  const mehr = text.textContent;

  umschalter.addEventListener("click", () => {
    archiv.hidden = !archiv.hidden;
    umschalter.setAttribute("aria-expanded", String(!archiv.hidden));
    text.textContent = archiv.hidden ? mehr : "Weniger Filme anzeigen";
    if (vorschauStreifen) vorschauStreifen.hidden = !archiv.hidden;
    umschalter.scrollIntoView({ block: "start", behavior: wenigBewegung.matches ? "instant" : "smooth" });
    vorschauPlanen();
  });
}

// ---------- Nur eine stumme Vorschau, nach einer Sekunde im Bild ----------

const imBlick = new Set<HTMLElement>();
let vorschauKarte: HTMLElement | null = null;
let vorschau: AbortController | null = null;
let wartezeit: number | undefined;
let bildwechsel = 0;

function vorschauStoppen() {
  clearTimeout(wartezeit);
  vorschau?.abort();
  vorschau = null;
  vorschauKarte = null;
}

function vorschauStarten(karte: HTMLElement) {
  if (karte !== zentralerFilm()) return vorschauAktualisieren();
  const rahmen = karte.querySelector<HTMLElement>("[data-vorschau]")!;
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  const passform = "hochkant" in karte.dataset ? "object-contain" : "object-cover";
  video.className = "pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-300 " + passform;
  // Der Play-Knopf und die Laufzeit liegen über Standbild und Vorschau.
  rahmen.querySelector("picture:last-of-type")!.after(video);

  const steuerung = new AbortController();
  vorschau = steuerung;
  const { signal } = steuerung;
  signal.addEventListener("abort", () => video.remove(), { once: true });
  video.addEventListener("playing", () => video.classList.remove("opacity-0"), { signal });

  // Das Medienskript legt auch für kleinere Originale immer die erste Stufe hier ab.
  // Diese einzelne Playlist verhindert automatisches Hochstufen der Vorschau.
  const quelle = new URL("360p/index.m3u8", new URL(karte.dataset.hls!, document.baseURI));
  void abspielen(video, quelle.href, { signal, vorschau: true, fehler: () => steuerung.abort() });
}

function zentralerFilm() {
  if (document.hidden || kino.open || wenigBewegung.matches || datenSparen()) return null;
  let beste: HTMLElement | null = null;
  let abstand = Infinity;
  for (const karte of imBlick) {
    const r = karte.querySelector("button")!.getBoundingClientRect();
    const sichtbar = Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
    if (!r.height || sichtbar < Math.min(innerHeight, r.height) * 0.65) continue;
    const distanz = Math.abs(r.top + r.height / 2 - innerHeight / 2);
    if (distanz < abstand) {
      beste = karte;
      abstand = distanz;
    }
  }
  return beste;
}

function vorschauAktualisieren() {
  const film = zentralerFilm();
  if (film === vorschauKarte) return;
  vorschauStoppen();
  vorschauKarte = film;
  if (film) wartezeit = window.setTimeout(() => vorschauStarten(film), 1000);
}

function vorschauPlanen() {
  if (bildwechsel || (!imBlick.size && !vorschauKarte)) return;
  bildwechsel = requestAnimationFrame(() => {
    bildwechsel = 0;
    vorschauAktualisieren();
  });
}

// Außerhalb des Filmabschnitts sind keine laufenden Positionsmessungen nötig.
const beobachter = new IntersectionObserver((eintraege) => {
  for (const eintrag of eintraege) {
    const karte = eintrag.target as HTMLElement;
    if (eintrag.isIntersecting) imBlick.add(karte);
    else imBlick.delete(karte);
  }
  vorschauPlanen();
});
karten.forEach((karte) => beobachter.observe(karte));
addEventListener("scroll", vorschauPlanen, { passive: true });
addEventListener("resize", vorschauPlanen);
document.addEventListener("visibilitychange", vorschauAktualisieren);
wenigBewegung.addEventListener("change", vorschauAktualisieren);
verbindung?.addEventListener("change", vorschauAktualisieren);
vorschauPlanen();

// ---------- Großer Player mit Ton und optionaler Qualitätsauswahl ----------

const video = kino.querySelector("video")!;
const titel = kino.querySelector("[data-titel]")!;
const unterschrift = kino.querySelector("[data-unterschrift]")!;
const qualitaet = kino.querySelector<HTMLSelectElement>("[data-qualitaet]")!;
const qualitaetsFeld = qualitaet.closest("label")!;
const schliessen = kino.querySelector<HTMLButtonElement>("[data-schliessen]")!;
const meldung = kino.querySelector("[data-film-status]")!;
const erneut = kino.querySelector<HTMLButtonElement>("[data-film-retry]")!;
let wiedergabe: AbortController | null = null;
let stream: Hls | null = null;
let aktuell: HTMLElement;
let ausloeser: HTMLButtonElement;

const stufe = (level: { width: number; height: number }) => Math.min(level.width, level.height) + "p";

function autoAnzeige() {
  if (!stream || qualitaet.value !== "-1") return;
  const level = stream.levels[stream.currentLevel];
  qualitaet.options[0].text = level ? "Auto (" + stufe(level) + ")" : "Auto";
}

function stufenAnzeigen(hls: Hls) {
  stream = hls;
  qualitaet.replaceChildren(new Option("Auto", "-1"));
  hls.levels.forEach((level, i) => qualitaet.add(new Option(stufe(level), String(i))));
  qualitaetsFeld.hidden = hls.levels.length < 2;
  autoAnzeige();
}

function oeffnen(karte: HTMLElement) {
  aktuell = karte;
  vorschauStoppen();
  wiedergabe?.abort();
  stream = null;
  qualitaetsFeld.hidden = true;
  erneut.hidden = true;
  meldung.textContent = "";
  video.poster = karte.dataset.poster ?? "";
  titel.textContent = karte.dataset.titel ?? "";
  video.setAttribute("aria-label", titel.textContent);
  const text = karte.querySelector("[data-unterschrift-html]")!;
  unterschrift.replaceChildren(...Array.from(text.childNodes, (node) => node.cloneNode(true)));

  if (!kino.open) {
    ausloeser = karte.querySelector("button")!;
    kino.showModal();
    pausiereScroll();
    window.dispatchEvent(new Event("portfolio:film-open"));
  }
  schliessen.focus({ preventScroll: true });

  const steuerung = new AbortController();
  wiedergabe = steuerung;
  void abspielen(video, karte.dataset.hls!, {
    signal: steuerung.signal,
    vorschau: false,
    bereit: stufenAnzeigen,
    stufenwechsel: autoAnzeige,
    fehler() {
      steuerung.abort();
      stream = null;
      qualitaetsFeld.hidden = true;
      meldung.textContent = "Der Film konnte nicht geladen werden.";
      erneut.hidden = false;
    },
  });
}

function wechseln(schritt: number) {
  const sichtbar = karten.filter((karte) => !karte.closest("[hidden]"));
  const index = sichtbar.indexOf(aktuell);
  oeffnen(sichtbar[(index + schritt + sichtbar.length) % sichtbar.length]);
}

qualitaet.addEventListener("change", () => {
  if (!stream) return;
  stream.currentLevel = Number(qualitaet.value);
  qualitaet.options[0].text = "Auto";
  autoAnzeige();
});

karten.forEach((karte) => karte.querySelector("button")!.addEventListener("click", () => oeffnen(karte)));
erneut.addEventListener("click", () => oeffnen(aktuell));
schliessen.addEventListener("click", () => kino.close());
kino.querySelector("[data-zurueck]")!.addEventListener("click", () => wechseln(-1));
kino.querySelector("[data-weiter]")!.addEventListener("click", () => wechseln(1));
kino.addEventListener("keydown", (event) => {
  if ((event.target as HTMLElement).closest("select, video")) return;
  if (event.key === "ArrowRight") wechseln(1);
  if (event.key === "ArrowLeft") wechseln(-1);
});
kino.addEventListener("click", (event) => {
  if (event.target === kino) kino.close();
});
// Auch Escape und die systemeigene Zurück-Taste lösen das close-Ereignis aus.
kino.addEventListener("close", () => {
  if (kino.open) return;
  wiedergabe?.abort();
  wiedergabe = null;
  stream = null;
  setzeScrollFort();
  window.dispatchEvent(new Event("portfolio:film-close"));
  ausloeser.focus({ preventScroll: true });
  vorschauPlanen();
});
