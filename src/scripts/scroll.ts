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
const rubriken = document.querySelector<HTMLElement>(".rubriken");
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

  // Erst bewegen, wenn die ganze Zeile sichtbar ist. Vor der Kopfzeile
  // anhalten, damit „Film“ und „Grafik“ an den Enden Zeit zum Lesen haben.
  if (rubriken && !rubriken.querySelector(":focus-visible")) {
    const r = rubriken.getBoundingClientRect();
    const oben = kopf?.offsetHeight ?? 0;
    const strecke = Math.max(1, innerHeight - oben - r.height);
    const sichtbar = (innerHeight - r.bottom) / strecke;
    const anteil = Math.min(1, Math.max(0, (sichtbar - 0.1) / 0.8));
    rubriken.scrollLeft = anteil * (rubriken.scrollWidth - rubriken.clientWidth);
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
if (rubriken) {
  document.fonts.ready.then(planen);
  // Der Browser scrollt teilweise sichtbare Links beim Tabben nicht immer ganz ins Bild.
  rubriken.addEventListener("focusin", ({ target }) => {
    if (target instanceof HTMLAnchorElement && target.matches(":focus-visible")) {
      target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
  });
}
aktualisieren();
