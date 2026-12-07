import type { ImageMetadata } from "astro";
import katalog from "../data/medien.json";

// Alle aufbereiteten Bilder. Astro erzeugt daraus beim Build AVIF/WebP in mehreren Größen.
const bilder = import.meta.glob<{ default: ImageMetadata }>("../assets/medien/**/*.{jpg,png,webp}", {
  eager: true,
});

export interface Werk {
  id: string;
  datei: string;
  titel: string;
  unterschrift: string;
  alt: string;
  bild: string;
  width: number;
  height: number;
  hls?: string;
  dauer?: number;
}

export interface MitBild extends Werk {
  image: ImageMetadata;
}

function mitBild(liste: Werk[] = []): MitBild[] {
  return liste.map((werk) => {
    const modul = bilder[`../${werk.bild}`];
    if (!modul) throw new Error(`Vorschaubild fehlt für ${werk.datei}: ${werk.bild}`);
    return { ...werk, image: modul.default };
  });
}

export interface Hoerprobe {
  id: string;
  titel: string;
  unterschrift: string;
  audio: { hoch: string; niedrig: string };
  dauer: number;
  wellenform: number[];
}

export const hoerproben: Hoerprobe[] = katalog.audio;
export const filme = mitBild(katalog.videos);
export const fotosAuswahl = mitBild(katalog["fotos-display"]);
export const fotosGalerie = mitBild(katalog["fotos-galerie"]);
export const grafiken = mitBild(katalog.grafik);

// Unterschriften: Links und @Namen (Instagram) werden anklickbar.
export type Teil = { text: string; href?: string };
export function teile(text: string): Teil[] {
  return text
    .split(/(https?:\/\/\S+|@[\w.]+[\w])/g)
    .filter(Boolean)
    .map((stueck) => {
      if (/^https?:\/\//.test(stueck)) {
        const label = stueck.includes("youtube.com") || stueck.includes("youtu.be") ? "Auf YouTube ansehen" : stueck;
        return { text: label, href: stueck };
      }
      if (stueck.startsWith("@")) return { text: stueck, href: `https://instagram.com/${stueck.slice(1)}` };
      return { text: stueck };
    });
}

export function dauer(sekunden = 0) {
  const m = Math.floor(sekunden / 60);
  const s = String(sekunden % 60).padStart(2, "0");
  return `${m}:${s}`;
}
