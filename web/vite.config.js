import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

// Source files stay exactly where they already live (public/) — this only
// points Vite's root there; it does not adopt Vite's "public/ = copy as-is"
// convention since there's no nested public/public folder.
const root = fileURLToPath(new URL("./public", import.meta.url));
const entry = (name) => fileURLToPath(new URL(`./public/${name}`, import.meta.url));

export default defineConfig({
  root,
  // .env files live beside package.json (web/), not under the overridden
  // `root` above — without this, Vite looks for them in public/ instead.
  envDir: fileURLToPath(new URL(".", import.meta.url)),
  server: { port: 5510 },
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
        terms: entry("terms.html")
      }
    }
  }
});
