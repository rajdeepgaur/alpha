/**
 * Alpha Service Worker (Manifest V3)
 * Handles side panel opening behavior and high-res tab viewport capture.
 */

// Enable side panel to open on extension action click
chrome.runtime.onInstalled.addListener(() => {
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
