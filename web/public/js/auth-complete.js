import { authClient } from "./auth-client.js";
import { API_ORIGIN, ALPHA_EXTENSION_ID } from "./config.js";

function sendToExtension(message) {
  return new Promise(function (resolve) {
    if (!(window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage)) {
      resolve(false);
      return;
    }
    window.chrome.runtime.sendMessage(ALPHA_EXTENSION_ID, message, function () {
      if (window.chrome.runtime.lastError) {
        console.warn("Extension message failed:", window.chrome.runtime.lastError.message);
        resolve(false);
        return;
      }
      resolve(true);
    });
  });
}

(async function () {
  const statusEl = document.getElementById("status-text");
  const params = new URLSearchParams(location.search);
  const source = params.get("source") === "extension" ? "extension" : undefined;

  function fail() {
    if (statusEl) statusEl.textContent = "Sign-in didn't complete. Redirecting...";
    location.replace("/login?error=auth_failed");
  }

  try {
    // The OAuth callback already set our session cookie by the time this page
    // loads — no exchange step needed. NOTE: the `session.token` field in this
    // response BODY (not the `set-auth-token` response header) is what
    // reliably carries the bearer credential here — verified empirically: the
    // bearer plugin only emits that header on responses that themselves also
    // set a fresh session cookie, which a plain getSession() read does not do.
    // The bare body token is independently valid as a Bearer credential (the
    // plugin re-signs unsigned tokens server-side before verifying).
    const { data } = await authClient.getSession();
    if (!data) return fail();

    if (source === "extension") {
      const token = data.session.token;

      // Better Auth's own `user` object doesn't match the extension's
      // UserProfile shape (image vs. avatarUrl, no plan) — fetch our
      // already-mapped profile instead of hand-mapping fields a second time.
      const profileRes = await fetch(API_ORIGIN + "/api/v1/user/me", {
        headers: { Authorization: "Bearer " + token }
      });
      if (!profileRes.ok) return fail();
      const profile = await profileRes.json();

      // Wait for the handoff to land before navigating away, so an in-flight
      // message isn't cut short by this tab's own redirect.
      await sendToExtension({ type: "ALPHA_AUTH_SUCCESS", token: token, user: profile });

      // Land on the profile page like any other sign-in; profile.js shows the
      // "closing this tab" popup when it sees ?source=extension.
      location.replace("/profile?source=extension");
      return;
    }

    location.replace("/profile");
  } catch (err) {
    console.error("Sign-in completion failed:", err);
    fail();
  }
})();
