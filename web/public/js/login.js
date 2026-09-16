import { authClient } from "./auth-client.js";

(async function () {
  const params = new URLSearchParams(location.search);
  const source = params.get("source") === "extension" ? "extension" : undefined;

  // Already signed in — no point showing the login form. Route through
  // /auth-complete rather than straight to /profile so an extension-
  // initiated open (?source=extension) still relays the token.
  const { data: existingSession } = await authClient.getSession();
  if (existingSession) {
    location.replace("/auth-complete" + location.search);
    return;
  }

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
