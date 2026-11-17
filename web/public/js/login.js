import { authClient } from "./auth-client.js";

(async function () {
  const params = new URLSearchParams(location.search);
  const source = params.get("source") === "extension" ? "extension" : undefined;

  // Names the real cause of a long wait (the backend's free-tier instance
  // spinning up from idle) rather than leaving the loader looking stuck.
  const statusEl = document.getElementById("login-status-text");
  const slowLoadTimer = setTimeout(() => {
    if (statusEl) {
      statusEl.textContent = "Still connecting — the server is waking up from idle, this can take up to a minute.";
    }
  }, 5000);

  // Already signed in — no point showing the login form. Route through
  // /auth-complete rather than straight to /profile so an extension-
  // initiated open (?source=extension) still relays the token. A network
  // failure here is ambiguous (signed in or not, we can't tell) — fail
  // open to the sign-in form rather than leaving the loader stuck forever,
  // since this page's whole job is to let the visitor attempt sign-in.
  let existingSession = null;
  try {
    const result = await authClient.getSession();
    existingSession = result.data;
  } catch (err) {
    console.error("Failed to check existing session:", err);
  }
  clearTimeout(slowLoadTimer);

  if (existingSession) {
    location.replace("/auth-complete" + location.search);
    return;
  }

  document.getElementById("login-loading").hidden = true;
  document.getElementById("login-card").hidden = false;

  if (params.get("error")) {
    document.getElementById("login-error").hidden = false;
  }

  const btn = document.getElementById("google-signin-btn");

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      const callbackURL = new URL("/auth-complete", location.origin);
      if (source) callbackURL.searchParams.set("source", source);

      await authClient.signIn.social({ provider: "google", callbackURL: callbackURL.toString() });
    } catch (err) {
      console.error("Google sign-in failed:", err);
      document.getElementById("login-error").hidden = false;
      btn.disabled = false;
    }
  });
})();
