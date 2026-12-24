import { authClient } from "./auth-client.js";
import { API_ORIGIN } from "./config.js";
import { sendToExtension } from "./extension-bridge.js";

(async function () {
  const statusEl = document.getElementById("status-text");
  const params = new URLSearchParams(location.search);
  const source = params.get("source") === "extension" ? "extension" : undefined;

  // Names the real cause of a long wait (the backend's free-tier instance
  // spinning up from idle) rather than leaving the loader looking stuck.
  const slowLoadTimer = setTimeout(() => {
    if (statusEl) {
      statusEl.textContent = "Still connecting — the server is waking up from idle, this can take up to a minute.";
    }
  }, 5000);

  function fail() {
    clearTimeout(slowLoadTimer);
    if (statusEl) statusEl.textContent = "Sign-in didn't complete. Redirecting...";
    // Keep `source` so a retry from the login page re-runs the extension handoff.
    location.replace("/login?error=auth_failed" + (source ? "&source=" + source : ""));
  }

  try {
    // The OAuth callback already set our session cookie by the time this page
    // loads — no exchange step needed.
    const { data } = await authClient.getSession();
    if (!data) return fail();
    clearTimeout(slowLoadTimer);

    // The server only accepts signed bearer tokens, and `data.session.token` is
    // the raw one. This endpoint returns the signed token for our cookie.
    const tokenRes = await fetch(API_ORIGIN + "/api/v1/auth/extension-token", { credentials: "include" });
    if (!tokenRes.ok) {
      if (source === "extension") return fail();
      // The website itself runs on the cookie, so a direct login still worked.
      location.replace("/profile");
      return;
    }
    const { token } = await tokenRes.json();

    // Better Auth's own `user` object doesn't match the extension's
    // UserProfile shape (image vs. avatarUrl, no plan) — fetch our
    // already-mapped profile instead of hand-mapping fields a second time.
    const profileRes = await fetch(API_ORIGIN + "/api/v1/user/me", {
      headers: { Authorization: "Bearer " + token }
    });

    if (source === "extension") {
      // The extension-initiated flow depends on this succeeding.
      if (!profileRes.ok) return fail();
      const profile = await profileRes.json();

      // Wait for the handoff to land before navigating away, so an in-flight
      // message isn't cut short by this tab's own redirect.
      const delivered = await sendToExtension({ type: "ALPHA_AUTH_SUCCESS", token: token, user: profile });
      if (!delivered) return fail();

      // Land on the profile page like any other sign-in; profile.js shows the
      // "closing this tab" popup when it sees ?source=extension.
      location.replace("/profile?source=extension");
      return;
    }

    // Direct website login: sync the extension's local session too (fire-
    // and-forget — a harmless no-op if the extension isn't installed), so
    // signing in on the website doesn't leave the extension stuck asking to
    // sign in again. Never blocks this page's own redirect.
    if (profileRes.ok) {
      profileRes
        .json()
        .then((profile) => sendToExtension({ type: "ALPHA_AUTH_SUCCESS", token: token, user: profile }))
        .catch(() => {});
    }

    location.replace("/profile");
  } catch (err) {
    console.error("Sign-in completion failed:", err);
    fail();
  }
})();
