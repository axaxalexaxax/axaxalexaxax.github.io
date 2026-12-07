// Fotogalerie: PhotoSwipe öffnet Bilder groß, mit Wischen, Pinch-Zoom und Tastatur.
// Das Modul wird erst geladen, wenn jemand ein Bild antippt.
import "photoswipe/style.css";
import { pausiereScroll, setzeScrollFort } from "./scroll";

const galerien = document.querySelectorAll<HTMLElement>("[data-galerie]");
let wirdGeoeffnet = false;

// Fällt eine Bildvariante aus, die direkte WebP-Datei einmal als Ersatz laden.
function ersatzbild(bild: HTMLImageElement) {
  const link = bild.closest<HTMLAnchorElement>("a[data-pswp-width]");
  if (!link || bild.currentSrc === link.href) return;
  bild.closest("picture")?.querySelectorAll("source").forEach((quelle) => quelle.remove());
  bild.removeAttribute("srcset");
  bild.src = link.href;
}

galerien.forEach((galerie) => {
  galerie.querySelectorAll("img").forEach((bild) => {
    if (bild.complete && !bild.naturalWidth) ersatzbild(bild);
    else bild.addEventListener("error", () => ersatzbild(bild), { once: true });
  });

  galerie.addEventListener("click", async (ereignis) => {
    const link = (ereignis.target as HTMLElement).closest<HTMLAnchorElement>("a[data-pswp-width]");
    if (!link || ereignis.metaKey || ereignis.ctrlKey || ereignis.shiftKey || ereignis.altKey) return;
    ereignis.preventDefault();
    if (wirdGeoeffnet || document.querySelector(".pswp")) return;
    wirdGeoeffnet = true;

    const links = [...galerie.querySelectorAll<HTMLAnchorElement>("a[data-pswp-width]")];
    let PhotoSwipe: typeof import("photoswipe").default;
    try {
      PhotoSwipe = (await import("photoswipe")).default;
    } catch (fehler) {
      // Notlösung: Bild direkt in groß öffnen.
      console.warn("PhotoSwipe konnte nicht geladen werden", fehler);
      location.href = link.href;
      return;
    } finally {
      wirdGeoeffnet = false;
    }
    if (document.querySelector("dialog[open]")) return;

    const pswp = new PhotoSwipe({
      dataSource: links.map((a) => ({
        src: a.href,
        srcset: a.dataset.pswpSrcset,
        width: Number(a.dataset.pswpWidth),
        height: Number(a.dataset.pswpHeight),
        alt: a.querySelector("img")?.alt ?? "",
        msrc: a.querySelector("img")?.currentSrc,
        element: a,
        beschriftung: a.dataset.beschriftung ?? "",
      })),
      index: links.indexOf(link),
      bgOpacity: 0.96,
      showHideAnimationType: matchMedia("(prefers-reduced-motion: reduce)").matches ? "none" : "zoom",
      paddingFn: (viewport) => (viewport.x < 640 ? { top: 16, bottom: 56, left: 0, right: 0 } : { top: 40, bottom: 72, left: 64, right: 64 }),
      closeTitle: "Schließen",
      zoomTitle: "Zoomen",
      arrowPrevTitle: "Vorheriges Bild",
      arrowNextTitle: "Nächstes Bild",
      errorMsg: "Das Bild konnte nicht geladen werden.",
      indexIndicatorSep: " / ",
    });

    pswp.on("uiRegister", () => {
      pswp.ui!.registerElement({
        name: "custom-caption",
        order: 9,
        isButton: false,
        appendTo: "root",
        onInit: (el) => {
          el.setAttribute("aria-live", "polite");
          const aktualisieren = () => {
            el.textContent = String(pswp.currSlide?.data.beschriftung ?? "");
          };
          pswp.on("change", aktualisieren);
          aktualisieren();
        },
      });
    });

    // Für den Zoom-Effekt die Miniatur als Ausgangspunkt verwenden.
    pswp.addFilter("thumbEl", (thumb, data) => (data.element?.querySelector("img") as HTMLElement) ?? thumb);
    pswp.on("openingAnimationStart", pausiereScroll);
    pswp.on("destroy", setzeScrollFort);
    pswp.init();
  });
});
