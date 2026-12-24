import { authClient } from "./auth-client.js";

// Set by the server's sign-up allowlist (server/src/lib/auth.ts) when a
// Google account that isn't invited tries to create an account.
const NOT_INVITED_ERROR = "signup_disabled";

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
  // An `error` in the URL means the last attempt failed: show it instead of
  // forwarding, even if the website itself is signed in.
  let existingSession = null;
  try {
    const result = await authClient.getSession();
    existingSession = result.data;
  } catch (err) {
    console.error("Failed to check existing session:", err);
  }
  clearTimeout(slowLoadTimer);

  if (existingSession && !params.get("error")) {
    location.replace("/auth-complete" + location.search);
    return;
  }

  document.getElementById("login-loading").hidden = true;
  document.getElementById("login-card").hidden = false;

  const errorEl = document.getElementById("login-error");
  const defaultErrorText = errorEl.textContent;

  function showError(code) {
    errorEl.textContent =
      code === NOT_INVITED_ERROR ? "This Google account isn't invited to Alpha." : defaultErrorText;
    errorEl.hidden = false;
  }

  if (params.get("error")) showError(params.get("error"));

  const btn = document.getElementById("google-signin-btn");

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      const callbackURL = new URL("/auth-complete", location.origin);
      if (source) callbackURL.searchParams.set("source", source);

      // A refused sign-in comes back here with the page's query string kept
      // (the extension's `source`). Drop any error from an earlier attempt so
      // the new one isn't hidden behind it.
      const errorCallbackURL = new URL("/login" + location.search, location.origin);
      errorCallbackURL.searchParams.delete("error");
      errorCallbackURL.searchParams.delete("error_description");

      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: callbackURL.toString(),
        errorCallbackURL: errorCallbackURL.toString()
      });
      // An HTTP error (e.g. a 429) is returned, not thrown.
      if (error) throw error;
    } catch (err) {
      console.error("Google sign-in failed:", err);
      showError();
      btn.disabled = false;
    }
  });
})();
