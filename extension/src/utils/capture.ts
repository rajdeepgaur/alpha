/**
 * Viewport capture utility
 * Communicates with background service worker to capture the active tab
 */

export interface CaptureResult {
  ok: boolean;
  dataUrl?: string;
  tabTitle?: string;
  tabUrl?: string;
  error?: string;
}

export async function captureActiveTab(): Promise<CaptureResult> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "CAPTURE_VISIBLE_TAB" }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({
          ok: false,
          error: chrome.runtime.lastError.message || "Failed to communicate with service worker.",
        });
        return;
      }

      if (!response) {
        resolve({
          ok: false,
          error: "No response received from background service worker.",
        });
        return;
      }

      resolve(response);
    });
  });
}
