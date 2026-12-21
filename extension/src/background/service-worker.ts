/**
 * Alpha Service Worker (Manifest V3)
 * Handles side panel opening behavior and high-res tab viewport capture.
 */
import type { UserProfile } from "@alpha/shared";
import { requireEnv, DEV_DEFAULTS } from "../utils/env";

// Exact origin only — matches manifest.config.ts's externally_connectable
// entry, both driven by VITE_WEB_ORIGIN (see extension/.env.example).
const ALPHA_WEB_ORIGIN = requireEnv(import.meta.env.VITE_WEB_ORIGIN, "VITE_WEB_ORIGIN", DEV_DEFAULTS.webOrigin);

// Keys earlier versions used to keep the last scan, its chat and its
// screenshot in the browser. The scan now lives only in the side panel's
// memory, so an install or update removes them.
const RETIRED_STORAGE_KEYS = ["lastAnalysis", "lastScanId", "lastCapturedImage", "chatHistory"];

// Enable side panel to open on extension action click
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.remove(RETIRED_STORAGE_KEYS).catch((err) => {
    console.warn("Failed to remove old scan data:", err);
  });

  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
      console.warn("Failed to set side panel behavior:", err);
    });
  }
});

// Also initialize on startup
chrome.runtime.onStartup?.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
      console.warn("Failed to set side panel behavior:", err);
    });
  }
});

/**
 * Message handling with state locking to prevent rapid duplicate captures
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== "object") return;

  if (message.type === "CAPTURE_VISIBLE_TAB") {
    (async () => {
      try {
        // Concurrency lock using chrome.storage.session to prevent double capture errors
        const session = await chrome.storage.session.get("captureLock");
        if (session.captureLock) {
          sendResponse({
            ok: false,
            error: "A capture is already in progress. Please wait a moment.",
          });
          return;
        }

        await chrome.storage.session.set({ captureLock: true });

        // Query the active tab in current window
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!activeTab || !activeTab.id) {
          await chrome.storage.session.set({ captureLock: false });
          sendResponse({
            ok: false,
            error: "No active tab detected. Please navigate to a chart tab.",
          });
          return;
        }

        // Capture high-definition visible tab viewport
        const dataUrl = await chrome.tabs.captureVisibleTab(activeTab.windowId, {
          format: "png",
        });

        if (!dataUrl) {
          await chrome.storage.session.set({ captureLock: false });
          sendResponse({
            ok: false,
            error: "Failed to capture tab viewport. The page might be restricted.",
          });
          return;
        }

        // Release lock
        await chrome.storage.session.set({ captureLock: false });

        sendResponse({
          ok: true,
          dataUrl,
          tabTitle: activeTab.title || "",
          tabUrl: activeTab.url || "",
        });
      } catch (err: any) {
        await chrome.storage.session.set({ captureLock: false }).catch(() => {});
        console.error("Capture visible tab error:", err);
        sendResponse({
          ok: false,
          error: err?.message || "Failed to capture chart viewport.",
        });
      }
    })();

    return true; // Keep message channel open for async sendResponse
  }
});

/**
 * Messages from the Alpha website (web/public/js/*.js), scoped to the auth
 * handoff and the tab-closing request that follows a fresh sign-in.
 */
chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== "object") return;

  if (sender.origin !== ALPHA_WEB_ORIGIN) {
    console.warn("Rejected message from untrusted origin:", sender.origin);
    sendResponse({ ok: false });
    return;
  }

  if (message.type === "ALPHA_AUTH_SUCCESS") {
    // This is the extension's only credential — it has no cookie jar, so it
    // must survive a browser restart, unlike a short-lived token that could
    // be re-derived from something else (see AGENTS.md §2a).
    const token = message.token as string | undefined;
    const user = message.user as UserProfile | undefined;

    if (!token || !user) {
      sendResponse({ ok: false });
      return;
    }

    chrome.storage.local.set({ authToken: token, userProfile: user }).then(
      () => sendResponse({ ok: true }),
      (err) => {
        console.error("Failed to store auth handoff:", err);
        sendResponse({ ok: false });
      }
    );

    return true; // Keep message channel open for async sendResponse
  }

  if (message.type === "ALPHA_SIGN_OUT") {
    // Pushed the instant someone signs out on the website, so the extension
    // doesn't keep showing a signed-in state until it next happens to
    // validate the (now-revoked) token on its own.
    chrome.storage.local.set({ authToken: null, userProfile: null }).then(
      () => sendResponse({ ok: true }),
      (err) => {
        console.error("Failed to clear auth on sign-out sync:", err);
        sendResponse({ ok: false });
      }
    );
    return true; // Keep message channel open for async sendResponse
  }

  if (message.type === "ALPHA_CLOSE_TAB") {
    // window.close() is blocked by Chrome for tabs a page didn't open
    // itself, so the page asks the extension to close it instead.
    const tabId = sender.tab?.id;
    if (tabId !== undefined) {
      chrome.tabs.remove(tabId).catch((err) => console.warn("Failed to close tab:", err));
    }
    sendResponse({ ok: true });
    return;
  }
});
