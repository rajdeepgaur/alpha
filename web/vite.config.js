import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { fileURLToPath, URL } from "node:url";

// Source files stay exactly where they already live (public/) — this only
// points Vite's root there; it does not adopt Vite's "public/ = copy as-is"
// convention since there's no nested public/public folder.
const root = fileURLToPath(new URL("./public", import.meta.url));
const entry = (name) => fileURLToPath(new URL(`./public/${name}`, import.meta.url));

export default defineConfig({
  root,
  // Files copied as-is, with no hash in the name. The share image needs a
  // fixed URL because og:image must be absolute.
  publicDir: fileURLToPath(new URL("./static", import.meta.url)),
  plugins: [preact()],
  resolve: {
    // The extension's files must use the same preact as the page: two copies
    // crash it. preact 11 must never be pulled in beside 10.
    dedupe: ["preact", "lucide-preact"]
  },
  // .env files live beside package.json (web/), not under the overridden
  // `root` above — without this, Vite looks for them in public/ instead.
  envDir: fileURLToPath(new URL(".", import.meta.url)),
  server: {
    port: 5510,
    // The demo page imports the extension's result components from
    // ../extension, which is outside `root`; allow the whole repo in dev.
    fs: { allow: [fileURLToPath(new URL("..", import.meta.url))] }
  },
  build: {
    outDir: fileURLToPath(new URL("./dist", import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: entry("index.html"),
        login: entry("login.html"),
        authComplete: entry("auth-complete.html"),
        profile: entry("profile.html"),
        privacy: entry("privacy.html"),
        demo: entry("demo.html")
      }
    }
  }
});
