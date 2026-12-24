import { ALPHA_EXTENSION_ID } from "./config.js";

/**
 * Fire-and-forget message to the Alpha extension. Resolves `false` (never
 * rejects) if the extension isn't installed or unreachable — that's an
 * expected, common case for any visitor without the extension, not an error.
 */
export function sendToExtension(message) {
  return new Promise(function (resolve) {
    if (!(window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage)) {
      resolve(false);
      return;
    }
    window.chrome.runtime.sendMessage(ALPHA_EXTENSION_ID, message, function (response) {
      if (window.chrome.runtime.lastError) {
        resolve(false);
        return;
      }
      // The service worker answers { ok: false } when it couldn't store the
      // handoff; that is a failure too, not a delivery.
      resolve(Boolean(response && response.ok));
    });
  });
}
