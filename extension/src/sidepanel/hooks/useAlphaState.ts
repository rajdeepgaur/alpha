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

export type ViewState = "idle" | "scanning" | "analyzed" | "no-chart" | "error";
export type AuthStatus = "checking" | "authenticated" | "unauthenticated";

export interface ToastItem {
  id: string;
  message: string;
}

// Update alongside manifest.json's externally_connectable entry and
// web/public/js/config.js's API_ORIGIN before shipping.
const ALPHA_WEB_ORIGIN = "http://localhost:5510";

export function useAlphaState() {
  const [viewState, setViewState] = useState<ViewState>("idle");
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [backendUrl, setBackendUrl] = useState("http://localhost:3001");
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

  // Hydrate persisted state on mount
  useEffect(() => {
    async function loadInitialState() {
      try {
        const storage = await getAllStorage();
        if (storage.userProfile) setUser(storage.userProfile);
        if (storage.usageStatus) setUsage(storage.usageStatus);
        if (storage.backendUrl) setBackendUrl(storage.backendUrl);
        if (storage.lastCapturedImage) setCapturedImage(storage.lastCapturedImage);
        if (storage.chatHistory) setChatMessages(storage.chatHistory);

        setAuthStatus(storage.authToken ? "authenticated" : "unauthenticated");

        if (storage.lastAnalysis && storage.lastAnalysis.chartDetected) {
          setAnalysis(storage.lastAnalysis);
          setViewState("analyzed");
        } else {
          setViewState("idle");
        }

        // Refresh usage quota asynchronously
        if (storage.authToken) {
          apiClient
            .fetchUsageStatus()
            .then((freshUsage) => {
              setUsage(freshUsage);
            })
            .catch(console.error);
        }
      } catch (err) {
        console.error("Failed to load initial state from storage:", err);
      }
    }

    loadInitialState();
  }, []);

  // React to the auth handoff arriving asynchronously from the service
  // worker (chrome.runtime.onMessageExternal) while the side panel is open.
  useEffect(() => {
    function handleStorageChange(changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) {
      if (areaName !== "local") return;

      if ("authToken" in changes) {
        setAuthStatus(changes.authToken.newValue ? "authenticated" : "unauthenticated");
      }
      if ("userProfile" in changes) {
        setUser(changes.userProfile.newValue ?? null);
        if (changes.userProfile.newValue) {
          apiClient.fetchUsageStatus().then(setUsage).catch(console.error);
        }
      }
    }

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, []);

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

      // 3. Refresh usage quota
      const updatedUsage = await apiClient.fetchUsageStatus();
      setUsage(updatedUsage);
    } catch (err: any) {
      console.error("Scan error:", err);
      setViewState("error");
      setErrorMessage(err?.message || "An unexpected error occurred during scan.");
    }
  }, [viewState]);

  // Action: Send follow-up chat message
  const sendMessage = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: "msg_" + Date.now(),
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };

      const updatedWithUser = [...chatMessagesRef.current, userMsg];
      setChatMessages(updatedWithUser);
      setIsChatLoading(true);

      try {
        const replyText = await apiClient.sendFollowUpMessage(
          updatedWithUser,
          analysisRef.current || undefined,
          capturedImageRef.current || undefined
        );

        const assistantMsg: ChatMessage = {
          id: "msg_" + (Date.now() + 1),
          role: "assistant",
          content: replyText,
          timestamp: new Date().toISOString(),
        };

        const finalMessages = [...updatedWithUser, assistantMsg];
        setChatMessages(finalMessages);
        await setStorage("chatHistory", finalMessages);
      } catch (err: any) {
        const errMsg: ChatMessage = {
          id: "msg_" + (Date.now() + 1),
          role: "assistant",
          content: "Error: " + (err?.message || "Could not generate reply."),
          timestamp: new Date().toISOString(),
        };
        const withError = [...updatedWithUser, errMsg];
        setChatMessages(withError);
      } finally {
        setIsChatLoading(false);
      }
    },
    []
  );

  const openSettings = useCallback(() => setIsSettingsOpen(true), []);
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);

  const saveSettings = useCallback(
    async (newSettings: { backendUrl: string }) => {
      setBackendUrl(newSettings.backendUrl);
      await setStorage("backendUrl", newSettings.backendUrl);

      setIsSettingsOpen(false);
      showToast("Settings saved.");
    },
    [showToast]
  );

  // Opens the website's login page in a new tab; the website relays the
  // bearer token + profile back via chrome.runtime.onMessageExternal
  // (service-worker.ts), which the chrome.storage.onChanged listener above
  // picks up to flip authStatus without needing the side panel reopened.
  const signInGoogle = useCallback(async () => {
    await chrome.tabs.create({ url: `${ALPHA_WEB_ORIGIN}/login?source=extension` });
  }, []);

  const signOut = useCallback(async () => {
    const token = await getStorage("authToken");

    if (token) {
      const storedUrl = await getStorage("backendUrl");
      const url = (storedUrl || "http://localhost:3001").replace(/\/$/, "");
      fetch(`${url}/api/auth/sign-out`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
      }).catch(() => {});
    }

    setUser(null);
    setAuthStatus("unauthenticated");
    await setStorage("authToken", null);
    await setStorage("userProfile", null);
    showToast("Signed out.");
  }, [showToast]);

  return {
    viewState,
    analysis,
    errorMessage,
    capturedImage,
    chatMessages,
    isChatLoading,
    isSettingsOpen,
    user,
    usage,
    backendUrl,
    authStatus,
    toasts,
    triggerScan,
    sendMessage,
    openSettings,
    closeSettings,
    saveSettings,
    signInGoogle,
    signOut,
    showToast,
  };
}

