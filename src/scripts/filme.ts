// Videos: HLS-Streaming mit automatischer Qualitätsanpassung (hls.js).
// Safari/iOS spielen HLS selbst ab, alle anderen Browser nutzen hls.js.
import type HlsType from "hls.js";
import { pausiereScroll, setzeScrollFort } from "./scroll";

type Verbindung = { saveData?: boolean; effectiveType?: string };
const verbindung = (navigator as Navigator & { connection?: Verbindung }).connection;
// Datensparmodus oder langsames Netz: keine Autoplay-Vorschauen, Start in niedriger Qualität.
const sparModus = Boolean(verbindung?.saveData) || /(^|-)(2g|3g)$|^(2g|3g)$/.test(verbindung?.effectiveType ?? "");
const wenigBewegung = matchMedia("(prefers-reduced-motion: reduce)").matches;
const nativHls = document.createElement("video").canPlayType("application/vnd.apple.mpegurl") !== "";

// hls.js wird erst geladen, wenn ein Video startet. Schlägt das Laden fehl,
// wird es beim nächsten Mal erneut versucht (statt den Fehler zu behalten).
let hlsModul: Promise<typeof HlsType | null> | null = null;
function ladeHls() {
  hlsModul ??= import("hls.js")
    .then((m) => m.default)
    .catch((fehler) => {
      console.warn("hls.js konnte nicht geladen werden", fehler);
      hlsModul = null;
      return null;
    });
  return hlsModul;
}

async function verbinde(video: HTMLVideoElement, quelle: string, optionen: Partial<HlsType["config"]> = {}) {
  const Hls = await ladeHls();
  if (Hls?.isSupported()) {
    const hls = new Hls({ capLevelToPlayerSize: true, ...optionen });
    hls.loadSource(quelle);
    hls.attachMedia(video);
    return hls;
  }
  // Safari/iOS (und Notlösung, falls hls.js fehlt): direkt abspielen.
  video.src = quelle;
  return null;
}

const karten = [...document.querySelectorAll<HTMLElement>("[data-film]")];

// ---------- Stumme Vorschau, sobald ein Film im Bild ist ----------

type Vorschau = { video: HTMLVideoElement; hls: HlsType | null };
const vorschauen = new Map<HTMLElement, Vorschau>();
let kinoOffen = false;

async function vorschauStarten(karte: HTMLElement) {
  if (kinoOffen) return;
  let v = vorschauen.get(karte);
  if (!v) {
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    const passform = "hochkant" in karte.dataset ? "object-contain" : "object-cover";
    video.className = `absolute inset-0 h-full w-full ${passform} opacity-0 transition-opacity duration-700`;
    karte.querySelector("[data-vorschau]")!.append(video);
    v = { video, hls: null };
    vorschauen.set(karte, v);
    video.addEventListener("playing", () => video.classList.remove("opacity-0"));
    // Vorschauen laufen in der kleinsten Stufe, das große Video gibt es im Player.
    v.hls = await verbinde(video, karte.dataset.hls!, { startLevel: 0, autoLevelCapping: 0 });
  }
  v.video.play().catch(() => {});
}

function vorschauPausieren(karte: HTMLElement) {
  vorschauen.get(karte)?.video.pause();
}

function vorschauEntfernen(karte: HTMLElement) {
  const v = vorschauen.get(karte);
  if (!v) return;
  v.hls?.destroy();
  v.video.remove();
  vorschauen.delete(karte);
}

if (!sparModus && !wenigBewegung) {
  const beobachter = new IntersectionObserver(
    (eintraege) => {
      for (const e of eintraege) {
        const karte = e.target.closest<HTMLElement>("[data-film]")!;
        if (e.intersectionRatio >= 0.55) vorschauStarten(karte);
        else if (e.isIntersecting) vorschauPausieren(karte);
        else vorschauEntfernen(karte);
      }
    },
    { threshold: [0, 0.55] },
  );
  // Den Knopf beobachten, nicht den Rahmen: der ist beim Einblenden per clip-path verdeckt.
  karten.forEach((k) => beobachter.observe(k.querySelector("button")!));
}

// ---------- Kino: Video groß mit Ton und Qualitätsauswahl ----------

const kino = document.querySelector<HTMLDialogElement>("#kino");
if (kino) {
  const video = kino.querySelector("video")!;
  const titel = kino.querySelector("[data-titel]")!;
  const unterschrift = kino.querySelector("[data-unterschrift]")!;
  const qualitaet = kino.querySelector<HTMLSelectElement>("[data-qualitaet]")!;
  const qualitaetsFeld = qualitaet.closest("label")!;
  let hls: HlsType | null = null;
  let aktuell = 0;

  const stufe = (l: { width: number; height: number }) => `${Math.min(l.width, l.height)}p`;

  function qualitaetsAuswahl() {
    qualitaet.replaceChildren(new Option("Auto", "-1"));
    if (!hls) {
      // Safari/iOS wählt die Qualität selbst – dort gibt es keine Auswahl.
      qualitaetsFeld.hidden = true;
      return;
    }
    qualitaetsFeld.hidden = false;
    hls.levels.forEach((level, i) => qualitaet.append(new Option(stufe(level), String(i))));
    qualitaet.value = "-1";
  }

  function autoAnzeige() {
    if (!hls || qualitaet.value !== "-1") return;
    const level = hls.levels[hls.currentLevel];
    qualitaet.options[0].text = level ? `Auto (${stufe(level)})` : "Auto";
  }

  async function oeffnen(index: number) {
    aktuell = (index + karten.length) % karten.length;
    const karte = karten[aktuell];
    kinoOffen = true;
    vorschauen.forEach((v) => v.video.pause());
    hls?.destroy();
    hls = null;
    video.removeAttribute("src");
    video.poster = karte.dataset.poster ?? "";
    titel.textContent = karte.dataset.titel ?? "";
    unterschrift.innerHTML = karte.querySelector("[data-unterschrift-html]")?.innerHTML ?? "";
    qualitaet.replaceChildren(new Option("Lädt …", "-1"));
    qualitaetsFeld.hidden = false;
    if (!kino!.open) {
      kino!.showModal();
      pausiereScroll();
    }

    hls = await verbinde(video, karte.dataset.hls!, {
      startLevel: sparModus ? 0 : -1,
      ...(sparModus ? { autoLevelCapping: 1 } : {}),
    });
    if (hls) {
      const Hls = (await ladeHls())!;
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        qualitaetsAuswahl();
        autoAnzeige();
      });
      hls.on(Hls.Events.LEVEL_SWITCHED, autoAnzeige);
    } else {
      qualitaetsAuswahl();
    }
    video.play().catch(() => {});
  }

  function schliessen() {
    video.pause();
    hls?.destroy();
    hls = null;
    video.removeAttribute("src");
    video.load();
    if (kino!.open) kino!.close();
    kinoOffen = false;
    setzeScrollFort();
    karten[aktuell]?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }

  qualitaet.addEventListener("change", () => {
    if (!hls) return;
    const wert = Number(qualitaet.value);
    hls.autoLevelCapping = -1;
    hls.currentLevel = wert; // -1 = automatisch
    if (wert === -1) autoAnzeige();
    else qualitaet.options[0].text = "Auto";
  });

  karten.forEach((karte, i) => karte.querySelector("button")!.addEventListener("click", () => oeffnen(i)));
  kino.querySelector("[data-schliessen]")!.addEventListener("click", schliessen);
  kino.querySelector("[data-zurueck]")!.addEventListener("click", () => oeffnen(aktuell - 1));
  kino.querySelector("[data-weiter]")!.addEventListener("click", () => oeffnen(aktuell + 1));
  kino.addEventListener("cancel", (e) => {
    e.preventDefault();
    schliessen();
  });
  kino.addEventListener("click", (e) => {
    if (e.target === kino) schliessen();
  });
  kino.addEventListener("keydown", (e) => {
    // Im Video selbst spulen die Pfeiltasten, dort nicht wechseln.
    if ((e.target as HTMLElement).closest("select, video")) return;
    if (e.key === "ArrowRight") oeffnen(aktuell + 1);
    if (e.key === "ArrowLeft") oeffnen(aktuell - 1);
  });
}
