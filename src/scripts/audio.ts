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
  let frame = 0;
  const schleife = () => {
    anzeigen(s);
    frame = requestAnimationFrame(schleife);
  };
  a.addEventListener("play", () => {
    alle.forEach((andere) => andere !== s && andere.audio?.pause());
    knopf(s, true);
    frame = requestAnimationFrame(schleife);
  });
  a.addEventListener("pause", () => {
    knopf(s, false);
    cancelAnimationFrame(frame);
    anzeigen(s);
  });
  a.addEventListener("ended", () => {
    a.currentTime = 0;
    anzeigen(s);
  });
  s.audio = a;
  return a;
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
    if (a.paused) a.play().catch(() => {});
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
  welle.addEventListener("pointerup", () => {
    ziehen = false;
    const a = audioFuer(s);
    if (a.paused) a.play().catch(() => {});
  });
  welle.addEventListener("keydown", (e) => {
    const t = s.audio?.currentTime ?? 0;
    const schritte: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 };
    if (e.key in schritte) springe(s, t + schritte[e.key]);
    else if (e.key === "Home") springe(s, 0);
    else if (e.key === "End") springe(s, s.dauer);
    else if (e.key === " " || e.key === "Enter") {
      const a = audioFuer(s);
      if (a.paused) a.play().catch(() => {});
      else a.pause();
    } else return;
    e.preventDefault();
  });
});
