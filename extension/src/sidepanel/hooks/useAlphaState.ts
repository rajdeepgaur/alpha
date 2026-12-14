/**
 * Alpha Side Panel State Hook
 * Centralized, idiomatic Preact hook managing all side panel state and service interactions.
 */
import { useState, useEffect, useCallback, useRef } from "preact/hooks";
import type {
  AnalysisResponse,
  ChatMessage,
  UserProfile,
  UsageStatus,
} from "@alpha/shared";
import { getAllStorage, getStorage, setStorage } from "../../utils/storage";
import { captureActiveTab } from "../../utils/capture";
import { apiClient } from "../../services/api-client";
import { requireEnv, DEV_DEFAULTS } from "../../utils/env";

export type ViewState = "idle" | "scanning" | "analyzed" | "no-chart" | "error" | "returning";
export type AuthStatus = "checking" | "authenticated" | "unauthenticated";

export interface ToastItem {
  id: string;
  message: string;
}

// Matches manifest.config.ts's externally_connectable entry, both driven by
// VITE_WEB_ORIGIN (see extension/.env.example).
const ALPHA_WEB_ORIGIN = requireEnv(import.meta.env.VITE_WEB_ORIGIN, "VITE_WEB_ORIGIN", DEV_DEFAULTS.webOrigin);

export function useAlphaState() {
  const [viewState, setViewState] = useState<ViewState>("idle");
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Ref to always access current chat messages in async callbacks
  const chatMessagesRef = useRef<ChatMessage[]>(chatMessages);
  chatMessagesRef.current = chatMessages;

  const analysisRef = useRef<AnalysisResponse | null>(analysis);
  analysisRef.current = analysis;

  const capturedImageRef = useRef<string | null>(capturedImage);
  capturedImageRef.current = capturedImage;

  // Toast notification helper
  const showToast = useCallback((message: string) => {
    const id = "toast_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    setToasts((prev) => [...prev, { id, message }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2500);
  }, []);

  // Decides the post-auth view: offer a choice instead of silently
  // restoring a previous analysis (which may not even belong to whoever is
  // signed in now — see the sign-out cleanup below).
  const applyAuthenticatedView = useCallback((storedAnalysis: AnalysisResponse | null | undefined) => {
    if (storedAnalysis && storedAnalysis.chartDetected) {
      setAnalysis(storedAnalysis);
      setViewState("returning");
    } else {
      setViewState("idle");
    }
  }, []);

  // Resets in-memory state only — used when storage has already been
  // cleared by something else (the sign-out sync handler in
  // service-worker.ts, or clearAuthedState below), so this never re-writes
  // storage and can't re-trigger the onChanged listener that called it.
  const resetAuthedState = useCallback(() => {
    setUser(null);
    setAnalysis(null);
    setCapturedImage(null);
    setChatMessages([]);
    setAuthStatus("unauthenticated");
    setViewState("idle");
  }, []);

  // Clears everything tied to a specific signed-in identity — used both on
  // an explicit sign-out and when the cached token turns out to be invalid.
  // Also drops the cached analysis: it belongs to whichever account was
  // signed in when it was captured, and showing it to a different account
  // signing in later on the same browser would leak that scan's content.
  const clearAuthedState = useCallback(async () => {
    resetAuthedState();
    await Promise.all([
      setStorage("authToken", null),
      setStorage("userProfile", null),
      setStorage("lastAnalysis", null),
      setStorage("lastCapturedImage", null),
      setStorage("chatHistory", [])
    ]);
  }, [resetAuthedState]);

  // Hydrate persisted state on mount
  useEffect(() => {
    async function loadInitialState() {
      try {
        const storage = await getAllStorage();
        if (storage.usageStatus) setUsage(storage.usageStatus);

        if (!storage.authToken) {
          setAuthStatus("unauthenticated");
          setViewState("idle");
          return;
        }

        // Validate the cached token against the server rather than trusting
        // its mere presence — it may have been revoked elsewhere (website
        // sign-out, natural expiry) without this extension ever finding out.
        setAuthStatus("checking");

        let profile: UserProfile | null;
        try {
          profile = await apiClient.validateSession();
        } catch (err) {
          // Couldn't confirm either way (network/server error, not a 401) —
          // fall back to the cached profile rather than bouncing a possibly
          // still-valid user to the sign-in screen.
          console.error("Session validation failed (treating as offline):", err);
          profile = storage.userProfile ?? null;
        }

        if (!profile) {
          await clearAuthedState();
          return;
        }

        setUser(profile);
        await setStorage("userProfile", profile);
        setAuthStatus("authenticated");

        if (storage.lastCapturedImage) setCapturedImage(storage.lastCapturedImage);
        if (storage.chatHistory) setChatMessages(storage.chatHistory);
        applyAuthenticatedView(storage.lastAnalysis);

        apiClient.fetchUsageStatus().then(setUsage).catch(console.error);
      } catch (err) {
        console.error("Failed to load initial state from storage:", err);
      }
    }

    loadInitialState();
  }, [applyAuthenticatedView, clearAuthedState]);

  // React to auth events arriving asynchronously from the service worker
  // (chrome.runtime.onMessageExternal) while the side panel is open — a
  // fresh sign-in or sign-out relayed from the website.
  useEffect(() => {
    function handleStorageChange(changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) {
      if (areaName !== "local") return;
      if (!("authToken" in changes)) return;

      if (changes.authToken.newValue) {
        // Signed in (fresh handoff) — the accompanying userProfile change
        // fires alongside this in the same batch.
        const profile = changes.userProfile?.newValue as UserProfile | undefined;
        setUser(profile ?? null);
        setAuthStatus("authenticated");
        getStorage("lastAnalysis").then(applyAuthenticatedView);
        apiClient.fetchUsageStatus().then(setUsage).catch(console.error);
      } else {
        // Storage is already cleared by whatever caused this — the website's
        // sign-out sync push, or this extension's own signOut() below — so
        // only the in-memory state needs resetting here.
        resetAuthedState();
      }
    }

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, [applyAuthenticatedView, resetAuthedState]);

  // Action: Trigger full high-DPI chart scan
  const triggerScan = useCallback(async () => {
    if (viewState === "scanning") return;

    // Immediately clear previous analysis and chat
    setViewState("scanning");
    setErrorMessage(null);
    setAnalysis(null);
    setChatMessages([]);
    await setStorage("chatHistory", []);

    try {
      // 1. Capture viewport
      const captureResult = await captureActiveTab();
      if (!captureResult.ok || !captureResult.dataUrl) {
        throw new Error(captureResult.error || "Failed to capture active tab.");
      }

      setCapturedImage(captureResult.dataUrl);
      await setStorage("lastCapturedImage", captureResult.dataUrl);

      // 2. Request AI technical analysis
      const result = await apiClient.analyzeChart(captureResult.dataUrl);

      if (!result.chartDetected || result.verdict === "NO_CHART") {
        setViewState("no-chart");
        setAnalysis(result);
        await setStorage("lastAnalysis", result);
      } else {
        const finalizedAnalysis: AnalysisResponse = {
          ...result,
          timestamp: new Date().toISOString(),
        };
        setViewState("analyzed");
        setAnalysis(finalizedAnalysis);
        await setStorage("lastAnalysis", finalizedAnalysis);
      }

      // 3. Refresh usage quota (a failure here must not replace the scan result)
      apiClient.fetchUsageStatus().then(setUsage).catch(console.error);
    } catch (err: any) {
      console.error("Scan error:", err);
      setViewState("error");
      setErrorMessage(err?.message || "An unexpected error occurred during scan.");
    }
  }, [viewState]);

  // Action: Send follow-up chat message. The assistant's reply streams in
  // token-by-token — a placeholder message is pushed immediately and its
  // content is grown in place as chunks arrive from the backend.
  const sendMessage = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: "msg_" + Date.now(),
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };

      const assistantId = "msg_" + (Date.now() + 1);
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
      };

      const updatedWithUser = [...chatMessagesRef.current, userMsg];
      setChatMessages([...updatedWithUser, assistantMsg]);
      setIsChatLoading(true);
      setStreamingMessageId(assistantId);

      try {
        await apiClient.sendFollowUpMessageStream(
          updatedWithUser,
          analysisRef.current || undefined,
          capturedImageRef.current || undefined,
          (chunk) => {
            setChatMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m))
            );
          }
        );

        await setStorage("chatHistory", chatMessagesRef.current);
      } catch (err: any) {
        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: "Error: " + (err?.message || "Could not generate reply.") }
              : m
          )
        );
      } finally {
        setIsChatLoading(false);
        setStreamingMessageId(null);
      }
    },
    []
  );

  const openSettings = useCallback(() => setIsSettingsOpen(true), []);
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);

  // Opens the website's login page in a new tab — the website owns the actual
  // sign-in/sign-up method selection (Google today, more later); it relays the
  // bearer token + profile back via chrome.runtime.onMessageExternal
  // (service-worker.ts), which the chrome.storage.onChanged listener above
  // picks up to flip authStatus without needing the side panel reopened.
  const signIn = useCallback(async () => {
    await chrome.tabs.create({ url: `${ALPHA_WEB_ORIGIN}/login?source=extension` });
  }, []);

  // Action: user picked "View Previous Analysis" from the returning chooser.
  const viewPreviousAnalysis = useCallback(() => {
    setViewState("analyzed");
  }, []);

  const signOut = useCallback(async () => {
    const token = await getStorage("authToken");
    let revoked = true;

    if (token) {
      try {
        const url = requireEnv(
          import.meta.env.VITE_API_ORIGIN,
          "VITE_API_ORIGIN",
          DEV_DEFAULTS.apiOrigin
        ).replace(/\/$/, "");
        const response = await fetch(`${url}/api/auth/sign-out`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          // Keep the website's session cookie out of this: even with a dead
          // token, the response would delete it and sign the website out.
          credentials: "omit"
        });
        revoked = response.ok;
      } catch (err) {
        // Network/server failure — the server-side session may still be
        // live, so local state clears below but the toast must say so
        // rather than falsely claiming the credential is dead.
        console.error("Sign-out request failed:", err);
        revoked = false;
      }
    }

    await clearAuthedState();
    showToast(
      revoked
        ? "Signed out."
        : "Signed out on this device, but couldn't confirm the server session was revoked — sign out again once you're back online."
    );
  }, [clearAuthedState, showToast]);

  return {
    viewState,
    analysis,
    errorMessage,
    capturedImage,
    chatMessages,
    isChatLoading,
    streamingMessageId,
    isSettingsOpen,
    user,
    usage,
    authStatus,
    toasts,
    triggerScan,
    viewPreviousAnalysis,
    sendMessage,
    openSettings,
    closeSettings,
    signIn,
    signOut,
    showToast,
  };
}

