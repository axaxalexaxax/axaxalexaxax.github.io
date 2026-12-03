import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://axolotl.work",
  vite: {
    plugins: [tailwindcss()],
    // Diese Pakete werden erst beim Klick nachgeladen. Damit der Entwicklungsserver
    // sie nicht mitten in der Sitzung neu bündelt (Fehler 504), gleich vorbereiten.
    optimizeDeps: { include: ["hls.js", "photoswipe", "lenis"] },
  },
});
