// Scroll-Erlebnis: weiches Scrollen (Lenis), Einblend-Animationen, Parallax,
// Laufband und das Logo, das beim Scrollen in den Kopf der Seite wandert.
import Lenis from "lenis";

const wenigBewegung = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Weiches Scrollen ----------

let lenis: Lenis | null = null;
if (!wenigBewegung) {
  lenis = new Lenis({
    lerp: 0.1,
    anchors: { offset: -72 },
    // Lightbox und Player scrollen selbst.
    prevent: (el) => el.closest?.(".pswp, dialog") != null,
  });
  const schleife = (zeit: number) => {
    lenis!.raf(zeit);
    requestAnimationFrame(schleife);
  };
  requestAnimationFrame(schleife);
}

export const pausiereScroll = () => lenis?.stop();
export const setzeScrollFort = () => lenis?.start();

// ---------- Überschriften Wort für Wort ----------

document.querySelectorAll<HTMLElement>("[data-woerter]").forEach((el) => {
  const woerter = el.textContent!.trim().split(/\s+/);
  el.setAttribute("aria-label", woerter.join(" "));
  el.replaceChildren(
    ...woerter.flatMap((wort, i) => {
      const huelle = document.createElement("span");
      huelle.className = "wort";
      huelle.setAttribute("aria-hidden", "true");
      const innen = document.createElement("span");
      innen.textContent = wort;
      innen.style.transitionDelay = `${i * 70}ms`;
      huelle.append(innen);
      return i < woerter.length - 1 ? [huelle, document.createTextNode(" ")] : [huelle];
    }),
  );
});

// ---------- Einblenden beim Hineinscrollen ----------
// Was gleichzeitig ins Bild kommt, erscheint leicht versetzt nacheinander.

// Komplett weggeschnittene Elemente (.reveal-bild mit clip-path) meldet der Browser
// nie als sichtbar. Darum wird bei ihnen das umgebende Element beobachtet.
const ziele = new Map<Element, HTMLElement>();
const einblenden = new IntersectionObserver(
  (eintraege) => {
    let n = 0;
    for (const e of eintraege) {
      if (!e.isIntersecting) continue;
      const el = ziele.get(e.target)!;
      el.style.setProperty("--verzoegerung", `${Math.min(n++, 5) * 110}ms`);
      el.classList.add("sichtbar");
      einblenden.unobserve(e.target);
    }
  },
  { rootMargin: "0px 0px -10% 0px", threshold: 0 },
);
document.querySelectorAll<HTMLElement>(".reveal, .reveal-bild, [data-woerter]").forEach((el) => {
  const beobachtet = el.classList.contains("reveal-bild") ? el.parentElement! : el;
  ziele.set(beobachtet, el);
  einblenden.observe(beobachtet);
});

// ---------- Werte, die direkt vom Scrollen abhängen ----------

const kopf = document.getElementById("kopf");
const hero = document.querySelector<HTMLElement>("[data-hero]");
const parallax = [...document.querySelectorAll<HTMLElement>("[data-parallax]")];
const laufbaender = [...document.querySelectorAll<HTMLElement>("[data-laufband]")];
let geplant = false;

function aktualisieren() {
  geplant = false;
  const y = scrollY;
  const hoehe = innerHeight;
  kopf?.toggleAttribute("data-gescrollt", y > 8);

  // Start: Logo schrumpft, steigt auf und blendet aus, der Kopf übernimmt das Logo.
  if (hero) {
    const p = Math.min(1, Math.max(0, y / (hero.offsetHeight * 0.7)));
    hero.style.setProperty("--p", p.toFixed(4));
    kopf?.toggleAttribute("data-logo", p > 0.55);
  }
  if (wenigBewegung) return;

  for (const el of parallax) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > hoehe + 200) continue;
    const mitte = r.top + r.height / 2 - hoehe / 2;
    el.style.setProperty("--parallax", `${(-mitte * Number(el.dataset.parallax)).toFixed(1)}px`);
  }

  for (const band of laufbaender) {
    const r = band.getBoundingClientRect();
    if (r.bottom < 0 || r.top > hoehe) continue;
    // Inhalt steht zweimal hintereinander, daher nahtlos über die halbe Breite wiederholen.
    const halb = band.scrollWidth / 2;
    const weg = (y * 0.35) % halb;
    const x = band.dataset.laufband === "rechts" ? weg - halb : -weg;
    band.style.setProperty("--x", `${x.toFixed(1)}px`);
  }
}

const planen = () => {
  if (!geplant) {
    geplant = true;
    requestAnimationFrame(aktualisieren);
  }
};
addEventListener("scroll", planen, { passive: true });
addEventListener("resize", planen);
aktualisieren();

// Start-Animation nach dem Laden
requestAnimationFrame(() => document.documentElement.classList.add("geladen"));
