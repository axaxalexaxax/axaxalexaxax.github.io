// Hörproben: eigener Player mit Wellenform. Es läuft immer nur ein Stück.
// Die Audiodatei wird erst beim ersten Abspielen geladen.

type Verbindung = { saveData?: boolean; effectiveType?: string };
const verbindung = (navigator as Navigator & { connection?: Verbindung }).connection;
const sparModus = Boolean(verbindung?.saveData) || /(^|-)(2g|3g)$|^(2g|3g)$/.test(verbindung?.effectiveType ?? "");

const zeit = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

type Spieler = {
  zeile: HTMLElement;
  audio: HTMLAudioElement | null;
  dauer: number;
};
const alle: Spieler[] = [];

function anzeigen(s: Spieler) {
  const t = s.audio?.currentTime ?? 0;
  const anteil = Math.min(1, t / s.dauer);
  const welle = s.zeile.querySelector<HTMLElement>("[data-welle]")!;
  s.zeile.querySelector<SVGElement>("[data-fortschritt]")!.style.clipPath = `inset(0 ${(1 - anteil) * 100}% 0 0)`;
  s.zeile.querySelector("[data-zeit]")!.textContent = zeit(t);
  welle.setAttribute("aria-valuenow", String(Math.round(t)));
  welle.setAttribute("aria-valuetext", `${zeit(t)} von ${zeit(s.dauer)}`);
}

function knopf(s: Spieler, spielt: boolean) {
  const titel = s.zeile.querySelector("h3")!.textContent;
  const b = s.zeile.querySelector("[data-abspielen]")!;
  b.querySelector('[data-symbol="play"]')!.classList.toggle("hidden", spielt);
  b.querySelector('[data-symbol="pause"]')!.classList.toggle("hidden", !spielt);
  b.setAttribute("aria-label", `${titel} ${spielt ? "pausieren" : "abspielen"}`);
}

function audioFuer(s: Spieler) {
  if (s.audio) return s.audio;
  const a = new Audio();
  a.preload = "metadata";
  a.src = sparModus ? s.zeile.dataset.niedrig! : s.zeile.dataset.hoch!;
  a.addEventListener("timeupdate", () => anzeigen(s));
  a.addEventListener("error", () => {
    s.zeile.querySelector("[data-audio-status]")!.textContent = "Hörprobe nicht verfügbar. Bitte erneut versuchen.";
    knopf(s, false);
    musikFortsetzen();
  });
  a.addEventListener("play", () => {
    alle.forEach((andere) => andere !== s && andere.audio?.pause());
    knopf(s, true);
    musik?.pause();
  });
  a.addEventListener("pause", () => {
    knopf(s, false);
    musikFortsetzen();
    anzeigen(s);
  });
  a.addEventListener("ended", () => {
    a.currentTime = 0;
    anzeigen(s);
  });
  s.audio = a;
  return a;
}

async function starten(s: Spieler) {
  const a = audioFuer(s);
  const status = s.zeile.querySelector("[data-audio-status]")!;
  status.textContent = "";
  if (a.error) a.load();
  try {
    await a.play();
  } catch (fehler) {
    if (fehler instanceof DOMException && fehler.name === "AbortError") return;
    status.textContent = "Hörprobe konnte nicht starten. Bitte erneut versuchen.";
    musikFortsetzen();
  }
}

function springe(s: Spieler, sekunden: number) {
  const a = audioFuer(s);
  a.currentTime = Math.max(0, Math.min(s.dauer, sekunden));
  anzeigen(s);
}

document.querySelectorAll<HTMLElement>("[data-hoerprobe]").forEach((zeile) => {
  const s: Spieler = { zeile, audio: null, dauer: Number(zeile.dataset.dauer) || 1 };
  alle.push(s);

  zeile.querySelector("[data-abspielen]")!.addEventListener("click", () => {
    const a = audioFuer(s);
    if (a.paused) starten(s);
    else a.pause();
  });

  // Wellenform: klicken oder ziehen zum Spulen, Pfeiltasten springen 5 Sekunden.
  const welle = zeile.querySelector<HTMLElement>("[data-welle]")!;
  const zeiger = zeile.querySelector<HTMLElement>("[data-zeiger]")!;
  const anteil = (e: PointerEvent) => {
    const r = welle.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  let ziehen = false;
  welle.addEventListener("pointerdown", (e) => {
    ziehen = true;
    welle.setPointerCapture(e.pointerId);
    springe(s, anteil(e) * s.dauer);
  });
  welle.addEventListener("pointermove", (e) => {
    zeiger.style.transform = `translateX(${anteil(e) * welle.offsetWidth}px)`;
    if (ziehen) springe(s, anteil(e) * s.dauer);
  });
  welle.addEventListener("pointercancel", () => { ziehen = false; });
  welle.addEventListener("pointerup", () => {
    if (!ziehen) return;
    ziehen = false;
    const a = audioFuer(s);
    if (a.paused) starten(s);
  });
  welle.addEventListener("keydown", (e) => {
    const t = s.audio?.currentTime ?? 0;
    const schritte: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 };
    if (e.key in schritte) springe(s, t + schritte[e.key]);
    else if (e.key === "Home") springe(s, 0);
    else if (e.key === "End") springe(s, s.dauer);
    else if (e.key === " " || e.key === "Enter") {
      const a = audioFuer(s);
      if (a.paused) starten(s);
      else a.pause();
    } else return;
    e.preventDefault();
  });
});

// Musik ist eine bewusste Wahl. Während Film oder Hörprobe hat deren Ton Vorrang.
const schalter = document.querySelector<HTMLButtonElement>("[data-musik]");
const musik = schalter ? new Audio() : null;
let musikAktiv = false;
let filmOffen = false;

function musikAnzeigen() {
  if (!schalter) return;
  schalter.setAttribute("aria-pressed", String(musikAktiv));
  schalter.querySelector("[data-musik-zustand]")!.textContent = musikAktiv ? "an" : "aus";
}

async function musikFortsetzen() {
  if (!musik || !musikAktiv || filmOffen || document.hidden) return;
  if (alle.some(({ audio }) => audio && !audio.paused && !audio.error)) return;
  try {
    await musik.play();
  } catch (fehler) {
    if (fehler instanceof DOMException && fehler.name === "AbortError") return;
    musikAktiv = false;
    musikAnzeigen();
    document.querySelector("[data-musik-status]")!.textContent = "Musik konnte nicht starten. Bitte erneut versuchen.";
  }
}

if (schalter && musik) {
  musik.loop = true;
  musik.preload = "none";
  musik.volume = 0.25;
  schalter.addEventListener("click", () => {
    document.querySelector("[data-musik-status]")!.textContent = "";
    musikAktiv = !musikAktiv;
    musikAnzeigen();
    if (!musikAktiv) {
      musik.pause();
      return;
    }
    if (!musik.hasAttribute("src") || musik.error) musik.src = schalter.dataset.musik!;
    musikFortsetzen();
  });
}

window.addEventListener("portfolio:film-open", () => {
  filmOffen = true;
  musik?.pause();
  alle.forEach(({ audio }) => audio?.pause());
});
window.addEventListener("portfolio:film-close", () => {
  filmOffen = false;
  musikFortsetzen();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    musik?.pause();
    alle.forEach(({ audio }) => audio?.pause());
  } else {
    musikFortsetzen();
  }
});
