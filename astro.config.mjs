import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://axolotl.work",
  vite: {
    plugins: [tailwindcss()],
    // Die lokalen Streams verwenden weder DRM noch alternative Tonspuren.
    resolve: { alias: [{ find: /^hls\.js$/, replacement: "hls.js/light" }] },
    // Diese Pakete werden bei Bedarf nachgeladen. Damit der Entwicklungsserver
    // sie nicht mitten in der Sitzung neu bündelt (Fehler 504), gleich vorbereiten.
    optimizeDeps: { include: ["hls.js", "photoswipe"] },
  },
});
