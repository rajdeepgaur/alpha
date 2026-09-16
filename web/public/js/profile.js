import { authClient } from "./auth-client.js";
import { authedFetch } from "./api.js";
import { sendToExtension } from "./extension-bridge.js";

(function () {
  var avatarEl = document.getElementById("profile-avatar");
  var nameEl = document.getElementById("profile-name");
  var emailEl = document.getElementById("profile-email");
  var planBadgeEl = document.getElementById("profile-plan-badge");
  var scanCountEl = document.getElementById("profile-scan-count");
  var usageBarEl = document.getElementById("profile-usage-bar");
  var errorEl = document.getElementById("profile-error");
  var signOutBtn = document.getElementById("sign-out-btn");

  function clearSkeleton(el) {
    el.classList.remove("animate-pulse", "bg-slate-800", "bg-slate-800/70", "bg-slate-700", "w-32", "w-44", "w-14", "w-16", "w-1/3", "h-3.5", "h-3", "h-4", "rounded");
  }

  function showError() {
    if (errorEl) errorEl.hidden = false;
  }

  async function loadProfile() {
    var [meRes, usageRes] = await Promise.all([
      authedFetch("/api/v1/user/me"),
      authedFetch("/api/v1/user/usage")
    ]);

    if (!meRes.ok || !usageRes.ok) {
      showError();
      return;
    }

    var user = await meRes.json();
    var usage = await usageRes.json();

    clearSkeleton(avatarEl);
    if (user.avatarUrl) {
      var img = document.createElement("img");
      img.src = user.avatarUrl;
      img.alt = user.name || user.email;
      img.className = "w-full h-full object-cover";
      avatarEl.appendChild(img);
    } else {
      avatarEl.textContent = (user.name || user.email || "?").charAt(0).toUpperCase();
    }

    clearSkeleton(nameEl);
    nameEl.textContent = user.name || "Alpha Trader";

    clearSkeleton(emailEl);
    emailEl.textContent = user.email;

    clearSkeleton(planBadgeEl);
    planBadgeEl.textContent = user.plan + " PLAN";
    planBadgeEl.className =
      "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold " +
      (user.plan === "PRO"
        ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
        : "bg-slate-800 text-slate-300");

    clearSkeleton(scanCountEl);
    scanCountEl.textContent = usage.isPro
      ? usage.scanCount + " (unlimited)"
      : usage.scanCount + " of " + usage.maxDailyScans;

    clearSkeleton(usageBarEl);
    var pct = usage.isPro ? 100 : Math.min(100, (usage.scanCount / usage.maxDailyScans) * 100);
    usageBarEl.style.width = pct + "%";
    usageBarEl.className = "h-full rounded-full " + (usage.scansRemaining > 0 || usage.isPro ? "bg-cyan-500" : "bg-rose-500");
  }

  loadProfile().catch(function (err) {
    console.error("Failed to load profile:", err);
    showError();
  });

  if (signOutBtn) {
    signOutBtn.addEventListener("click", async function () {
      // One auth system now — one call ends the session server-side. Also
      // push a sign-out sync to the extension (fire-and-forget — harmless
      // no-op if it isn't installed) so it doesn't keep showing a signed-in
      // state after the underlying session is gone.
      await Promise.all([
        authClient.signOut().catch(function () {}),
        sendToExtension({ type: "ALPHA_SIGN_OUT" })
      ]);
      location.href = "/";
    });
  }

  // Landed here from the extension's sign-in flow (auth-complete.js) — this
  // tab's only job was to authenticate, so offer to close it automatically.
  (function setupExtensionClosePopup() {
    var params = new URLSearchParams(location.search);
    if (params.get("source") !== "extension") return;

    // Clean the query param so a reload doesn't re-trigger this.
    history.replaceState(null, "", location.pathname);

    var popup = document.getElementById("extension-close-notice");
    var countdownEl = document.getElementById("close-countdown");
    var stayBtn = document.getElementById("stay-here-btn");
    if (!popup || !countdownEl || !stayBtn) return;

    var CLOSE_AFTER_SECONDS = 4;
    var remaining = CLOSE_AFTER_SECONDS;

    popup.hidden = false;
    countdownEl.textContent = String(remaining);

    var intervalId = setInterval(function () {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(intervalId);
        // window.close() is blocked by Chrome for tabs a page didn't open
        // itself — chrome.tabs.remove() via the extension is the reliable path.
        sendToExtension({ type: "ALPHA_CLOSE_TAB" });
        return;
      }
      countdownEl.textContent = String(remaining);
    }, 1000);

    stayBtn.addEventListener("click", function () {
      clearInterval(intervalId);
      popup.hidden = true;
    });
  })();
})();
