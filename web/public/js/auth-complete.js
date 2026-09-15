import { createAuthClient } from "https://esm.sh/@neondatabase/auth@0.5.0-beta";

// Fixed extension ID derived from extension/.secrets/extension-key.pem (see AGENTS.md).
const ALPHA_EXTENSION_ID = "akbfcmllndjdgjddphoemchomhpjmflh";

(async function () {
  const statusEl = document.getElementById("status-text");
  const params = new URLSearchParams(location.search);
  const source = params.get("source") === "extension" ? "extension" : undefined;

  function fail() {
    if (statusEl) statusEl.textContent = "Sign-in didn't complete. Redirecting...";
    location.replace("/login?error=auth_failed");
  }

  try {
    const authClient = createAuthClient(NEON_AUTH_URL);
    const { data } = await authClient.getSession();
    const neonToken = data && data.session && data.session.token;
    if (!neonToken) return fail();

    const res = await fetch(API_ORIGIN + "/api/v1/auth/exchange", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ neonToken: neonToken, source: source })
    });

    if (!res.ok) return fail();

    const result = await res.json();

    // Safe to scrub Neon's redirect params now that the exchange has already
    // succeeded — getSession() above evidently does depend on the full URL
    // being intact at call time, so this must run after, not before.
    if (location.search) history.replaceState(null, "", location.pathname);

    if (source === "extension") {
      if (window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
        window.chrome.runtime.sendMessage(
          ALPHA_EXTENSION_ID,
          {
            type: "ALPHA_AUTH_SUCCESS",
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            user: result.user
          },
          function () {
            if (window.chrome.runtime.lastError) {
              console.warn("Extension handoff failed:", window.chrome.runtime.lastError.message);
            }
            if (statusEl) statusEl.textContent = "Signed in. You can return to the extension.";
          }
        );
      } else {
        if (statusEl) statusEl.textContent = "Signed in. You can return to the extension.";
      }
      return;
    }

    location.replace("/profile");
  } catch (err) {
    console.error("Sign-in exchange failed:", err);
    fail();
  }
})();
