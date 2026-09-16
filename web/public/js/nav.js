import { authClient } from "./auth-client.js";

// Swap the header's Sign In CTA for a Profile link when already signed in.
// Guarded on the button's presence so this only runs (and only makes the
// session check) on pages that actually have it.
(async function () {
  var authBtn = document.getElementById("header-auth-btn");
  if (!authBtn) return;

  var { data } = await authClient.getSession().catch(function () {
    return { data: null };
  });

  if (data) {
    authBtn.textContent = "Profile";
    authBtn.href = "/profile";
  }
})();
