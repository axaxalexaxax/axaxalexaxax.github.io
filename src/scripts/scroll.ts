// Anker, Tastatur und Touch-Scrollen übernimmt der Browser.
// Während der Großansicht bleibt die darunterliegende Seite an ihrer Position.
export function pausiereScroll() {
  document.documentElement.classList.add("scroll-gesperrt");
}

export function setzeScrollFort() {
  document.documentElement.classList.remove("scroll-gesperrt");
}

const wenigBewegung = matchMedia("(prefers-reduced-motion: reduce)");
const kopf = document.getElementById("kopf");
const hero = document.querySelector<HTMLElement>("[data-hero]");
const laufband = document.querySelector<HTMLElement>("[data-laufband]");
const parallax = [...document.querySelectorAll<HTMLElement>("[data-parallax]")];

// Erst beim Annähern animieren. Ohne JavaScript sind alle Inhalte sofort lesbar.
if (!wenigBewegung.matches && "IntersectionObserver" in window) {
  const einblenden = new IntersectionObserver((eintraege, beobachter) => {
    for (const eintrag of eintraege) {
      if (!eintrag.isIntersecting) continue;
      eintrag.target.classList.add("sichtbar");
      beobachter.unobserve(eintrag.target);
    }
  }, { rootMargin: "0px 0px 80px" });

  document.querySelectorAll(".reveal, .reveal-bild, [data-woerter]").forEach((el) => einblenden.observe(el));
}

let geplant = false;

function aktualisieren() {
  geplant = false;
  kopf?.toggleAttribute("data-gescrollt", scrollY > 8);
  if (!hero || wenigBewegung.matches) return;

  const fortschritt = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * 0.7)));
  hero.style.setProperty("--p", fortschritt.toFixed(4));
  kopf?.toggleAttribute("data-logo", fortschritt > 0.55);

  // Nur innerhalb des freien Seitenrands verschieben. Alle Rubriken bleiben sichtbar.
  if (laufband) {
    const r = laufband.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) {
      const position = (innerHeight - r.top) / (innerHeight + r.height);
      laufband.style.setProperty("--x", `${(0.5 - position) * 4}vw`);
    }
  }

  for (const el of parallax) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) continue;
    const mitte = r.top + r.height / 2 - innerHeight / 2;
    const versatz = Math.max(-42, Math.min(42, -mitte * Number(el.dataset.parallax)));
    el.style.setProperty("--parallax", `${versatz.toFixed(1)}px`);
  }
}

function planen() {
  if (geplant) return;
  geplant = true;
  requestAnimationFrame(aktualisieren);
}

window.addEventListener("scroll", planen, { passive: true });
window.addEventListener("resize", planen);
wenigBewegung.addEventListener("change", planen);
aktualisieren();
