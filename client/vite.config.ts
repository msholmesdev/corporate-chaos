import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `base: "./"` makes every address in the built page relative. The same dist/ is served from a folder of the
// games page (/clanker-games/play/corporate-chaos/) and from the desktop shell's own origin, and an absolute
// "/assets/..." would miss in the first. For the same reason nothing in src/ or index.html may start a path
// with "/", and there are no path routes: the games page has no fallback to index.html.
//
// Its own port, so it runs beside other Vite projects, and a strict one, since the desktop shell opens it.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { port: 5190, strictPort: true },
  // Tauri prints Rust errors in the same terminal.
  clearScreen: false,
});
