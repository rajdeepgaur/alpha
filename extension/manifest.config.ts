import { defineManifest } from "@crxjs/vite-plugin";
import { loadEnv } from "vite";
import { DEV_DEFAULTS } from "./src/utils/env";

export default defineManifest(({ mode }) => {
  const env = loadEnv(mode, process.cwd());

  let webOrigin = env.VITE_WEB_ORIGIN;
  if (!webOrigin) {
    if (mode === "production") {
      throw new Error("VITE_WEB_ORIGIN is required in production builds — set it in .env.production");
    }
    webOrigin = DEV_DEFAULTS.webOrigin;
  }

  return {
    manifest_version: 3,
    name: "Alpha - AI Technical Stock Market Analyst",
    version: "1.0.0",
    description:
      "Vision-first AI technical market analyst companion in Google Chrome side panel.",
    // Public key that fixes the extension ID, so the website and server can trust it.
    // The matching private key is kept outside the repo.
    key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAupKdlm3f6VoVWSofDT9PPtVP+hkteKl+da3jEvwKkq0UzhHB3sagwBGnQn2EoSODqQ37xzGBKDIsdvsZn3MK1Q1D5mP0j/K9DfG+kplQy2aiPnX8EJDzY0L983grol99LHNyhwbJ0IxZ1c4RKI+hemX4+tD09CAopQLX5XhL8fYYcIw00yp1mOg0nDw5yi0s0q8WqIgCn5D1ZI78vs283NN6MxYEKTIHLbv+pt8nPp++hMFQN0P8KrLIxtcPt29PuWo1aOs9WlZUcAO6RH7pP3Hnwtdk39quQL/ML3XTl68f4N1q1PjVhtHNAvJ9NhPfgcbiF8PfrO0YFhz90Pn8OwIDAQAB",
    permissions: ["sidePanel", "storage", "tabs", "activeTab"],
    host_permissions: ["<all_urls>"],
    // Driven by VITE_WEB_ORIGIN so this always matches the ALPHA_WEB_ORIGIN
    // constants in service-worker.ts / useAlphaState.ts (see extension/.env.example).
    externally_connectable: {
      matches: [`${webOrigin}/*`],
    },
    action: {
      default_title: "Alpha Analyst",
      default_icon: {
        16: "icons/icon-16.png",
        32: "icons/icon-32.png",
        48: "icons/icon-48.png",
        128: "icons/icon-128.png",
      },
    },
    side_panel: {
      default_path: "src/sidepanel/index.html",
    },
    background: {
      service_worker: "src/background/service-worker.ts",
      type: "module",
    },
    icons: {
      16: "icons/icon-16.png",
      32: "icons/icon-32.png",
      48: "icons/icon-48.png",
      128: "icons/icon-128.png",
    },
  };
});
