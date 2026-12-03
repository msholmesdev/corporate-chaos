import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// `base: "./"` makes every address in the built page relative. The same dist/ is served from a folder of the
// games page (/clanker-games/play/corporate-chaos/) and from the desktop shell's own origin, and an absolute
// "/assets/..." would miss in the first. For the same reason nothing in src/ or index.html may start a path
// with "/", and there are no path routes: the games page has no fallback to index.html.
//
// Its own port, so it runs beside other Vite projects, and a strict one, since the desktop shell opens it.
export default defineConfig({
  base: "./",
  plugins: [react(), signInPage()],
  server: { port: 5190, strictPort: true },
  // Tauri prints Rust errors in the same terminal.
  clearScreen: false,
});

/** In dev only, the games page's sign-in at `/signin/`, two folders up from the game as on the page. The file
 * is the Clanker engine's own (`cargo page` writes it), copied into dev/; a build never holds it, since the
 * games page has its own. */
function signInPage(): Plugin {
  return {
    name: "clanker-sign-in",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith("/signin/")) return next();
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(readFileSync(new URL("./dev/signin.html", import.meta.url)));
      });
    },
  };
}
