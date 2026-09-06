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
import { getAllStorage, setStorage } from "../../utils/storage";
import { captureActiveTab } from "../../utils/capture";
import { apiClient } from "../../services/api-client";

export type ViewState = "idle" | "scanning" | "analyzed" | "no-chart" | "error";

export interface ToastItem {
  id: string;
  message: string;
}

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
  const [byokApiKey, setByokApiKey] = useState("");
  const [useByok, setUseByok] = useState(false);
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
        if (storage.byokApiKey) setByokApiKey(storage.byokApiKey);
        if (typeof storage.useByok === "boolean") setUseByok(storage.useByok);
        if (storage.lastCapturedImage) setCapturedImage(storage.lastCapturedImage);
        if (storage.chatHistory) setChatMessages(storage.chatHistory);

        if (storage.lastAnalysis && storage.lastAnalysis.chartDetected) {
          setAnalysis(storage.lastAnalysis);
          setViewState("analyzed");
        } else {
          setViewState("idle");
        }

        // Refresh usage quota asynchronously
        apiClient
          .fetchUsageStatus()
          .then((freshUsage) => {
            setUsage(freshUsage);
          })
          .catch(console.error);
      } catch (err) {
        console.error("Failed to load initial state from storage:", err);
      }
    }

    loadInitialState();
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
    async (newSettings: {
      backendUrl: string;
      byokApiKey: string;
      useByok: boolean;
    }) => {
      setBackendUrl(newSettings.backendUrl);
      setByokApiKey(newSettings.byokApiKey);
      setUseByok(newSettings.useByok);

      await setStorage("backendUrl", newSettings.backendUrl);
      await setStorage("byokApiKey", newSettings.byokApiKey);
      await setStorage("useByok", newSettings.useByok);

      setIsSettingsOpen(false);
      showToast("Settings saved.");
    },
    [showToast]
  );

  const signInGoogle = useCallback(async () => {
    showToast("Google OAuth is being configured for development.");
  }, [showToast]);

  const signInGuest = useCallback(async () => {
    const guestUser: UserProfile = {
      id: "trader_dev",
      email: "trader@alpha.trade",
      name: "Alpha Trader",
      avatarUrl: null,
      plan: "FREE",
      createdAt: new Date().toISOString(),
    };
    setUser(guestUser);
    await setStorage("userProfile", guestUser);
    showToast("Active as Alpha Trader");
  }, [showToast]);

  const signOut = useCallback(async () => {
    setUser(null);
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
    byokApiKey,
    useByok,
    toasts,
    triggerScan,
    sendMessage,
    openSettings,
    closeSettings,
    saveSettings,
    signInGoogle,
    signInGuest,
    signOut,
    showToast,
  };
}

