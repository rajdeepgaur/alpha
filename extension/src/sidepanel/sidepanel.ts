/**
 * Alpha Side Panel State Controller & UI Orchestrator
 */
import type { AnalysisResponse, ChatMessage, UserProfile, UsageStatus } from "@alpha/shared";
import { getAllStorage, setStorage } from "../utils/storage";
import { captureActiveTab } from "../utils/capture";
import { apiClient } from "../services/api-client";

import { createHeader } from "./components/Header";
import { createVerdictCard } from "./components/VerdictCard";
import { createTradeMatrix } from "./components/TradeMatrix";
import { createConfluenceList } from "./components/ConfluenceList";
import { createEmptyState } from "./components/EmptyState";
import { createChatBox } from "./components/ChatBox";
import { createSettingsModal } from "./components/SettingsModal";

type ViewState = "idle" | "scanning" | "analyzed" | "no-chart" | "error";

interface AppState {
  viewState: ViewState;
  analysis: AnalysisResponse | null;
  errorMessage: string | null;
  capturedImage: string | null;
  chatMessages: ChatMessage[];
  isChatLoading: boolean;
  isSettingsOpen: boolean;
  user: UserProfile | null;
  usage: UsageStatus | null;
  backendUrl: string;
  byokApiKey: string;
  useByok: boolean;
}

class SidePanelController {
  private state: AppState = {
    viewState: "idle",
    analysis: null,
    errorMessage: null,
    capturedImage: null,
    chatMessages: [],
    isChatLoading: false,
    isSettingsOpen: false,
    user: null,
    usage: null,
    backendUrl: "http://localhost:3001",
    byokApiKey: "",
    useByok: false,
  };

  private headerEl!: HTMLElement;
  private mainContentEl!: HTMLElement;
  private chatContainerEl!: HTMLElement;
  private modalContainerEl!: HTMLElement;
  private toastContainerEl!: HTMLElement;

  public async init(): Promise<void> {
    this.headerEl = document.getElementById("header-container")!;
    this.mainContentEl = document.getElementById("main-content")!;
    this.chatContainerEl = document.getElementById("chat-container")!;
    this.modalContainerEl = document.getElementById("modal-container")!;
    this.toastContainerEl = document.getElementById("toast-container")!;

    // Load persisted state
    const storage = await getAllStorage();
    this.state.user = storage.userProfile || null;
    this.state.usage = storage.usageStatus || null;
    this.state.backendUrl = storage.backendUrl || "http://localhost:3001";
    this.state.byokApiKey = storage.byokApiKey || "";
    this.state.useByok = storage.useByok || false;
    this.state.analysis = storage.lastAnalysis || null;
    this.state.capturedImage = storage.lastCapturedImage || null;
    this.state.chatMessages = storage.chatHistory || [];

    if (this.state.analysis && this.state.analysis.chartDetected) {
      this.state.viewState = "analyzed";
    } else {
      this.state.viewState = "idle";
    }

    // Refresh usage quota asynchronously
    apiClient.fetchUsageStatus().then((usage) => {
      this.state.usage = usage;
      this.renderHeader();
    });

    this.render();
  }

  /**
   * Main render dispatch
   */
  private render(): void {
    this.renderHeader();
    this.renderMainContent();
    this.renderChatArea();
    this.renderModal();
  }

  private renderHeader(): void {
    this.headerEl.innerHTML = "";
    const isScanning = this.state.viewState === "scanning";
    const header = createHeader({
      asset: isScanning ? undefined : this.state.analysis?.asset,
      timeframe: isScanning ? undefined : this.state.analysis?.timeframe,
      isScanning,
      usage: this.state.usage,
      onAnalyze: () => this.handleTriggerScan(),
      onOpenSettings: () => {
        this.state.isSettingsOpen = true;
        this.renderModal();
      },
    });
    this.headerEl.appendChild(header);
  }

  private renderMainContent(): void {
    this.mainContentEl.innerHTML = "";

    if (this.state.viewState === "idle") {
      const empty = createEmptyState({
        mode: "idle",
        onScanClick: () => this.handleTriggerScan(),
      });
      this.mainContentEl.appendChild(empty);
    } else if (this.state.viewState === "scanning") {
      const scanningEl = document.createElement("div");
      scanningEl.className =
        "glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col items-center justify-center text-center gap-4 my-auto relative overflow-hidden animate-fade-in";
      scanningEl.innerHTML = `
        <div class="relative w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg">
          <div class="absolute inset-0 rounded-2xl border-2 border-cyan-500/50 animate-ping"></div>
          <svg class="w-8 h-8 text-cyan-400 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
        <div class="space-y-1">
          <h3 class="text-sm font-bold text-slate-100">Capturing & Analyzing Viewport</h3>
          <p class="text-xs text-slate-400">Evaluating price action, candlestick structure & indicators...</p>
        </div>
      `;
      this.mainContentEl.appendChild(scanningEl);
    } else if (this.state.viewState === "no-chart") {
      const noChart = createEmptyState({
        mode: "no-chart",
        onScanClick: () => this.handleTriggerScan(),
      });
      this.mainContentEl.appendChild(noChart);
    } else if (this.state.viewState === "error") {
      const errorState = createEmptyState({
        mode: "error",
        errorMessage: this.state.errorMessage || "Analysis failed.",
        onScanClick: () => this.handleTriggerScan(),
      });
      this.mainContentEl.appendChild(errorState);
    } else if (this.state.viewState === "analyzed" && this.state.analysis) {
      const analysis = this.state.analysis;

      // 1. Verdict Card
      const verdictCard = createVerdictCard({
        verdict: analysis.verdict,
        confidenceScore: analysis.confidenceScore,
        summary: analysis.summary || analysis.message,
        timestamp: analysis.timestamp,
        asset: analysis.asset,
        timeframe: analysis.timeframe,
      });
      this.mainContentEl.appendChild(verdictCard);

      // 2. Trade Matrix (if trade setup provided)
      if (analysis.tradeSetup) {
        const matrix = createTradeMatrix({
          tradeSetup: analysis.tradeSetup,
          asset: analysis.asset,
          onShowToast: (msg) => this.showToast(msg),
        });
        this.mainContentEl.appendChild(matrix);
      }

      // 3. Confluences List
      if (analysis.technicalConfluences || analysis.invalidationCriteria) {
        const confluences = createConfluenceList({
          confluences: analysis.technicalConfluences,
          invalidationCriteria: analysis.invalidationCriteria,
        });
        this.mainContentEl.appendChild(confluences);
      }
    }
  }

  private renderChatArea(): void {
    this.chatContainerEl.innerHTML = "";
    // Only mount chat when analysis has arrived and viewState is analyzed
    if (this.state.viewState === "analyzed" && this.state.analysis) {
      const chat = createChatBox({
        messages: this.state.chatMessages,
        isLoading: this.state.isChatLoading,
        analysis: this.state.analysis,
        onSendMessage: (text) => this.handleSendMessage(text),
      });
      this.chatContainerEl.appendChild(chat);
    }
  }

  private renderModal(): void {
    this.modalContainerEl.innerHTML = "";
    if (this.state.isSettingsOpen) {
      const modal = createSettingsModal({
        user: this.state.user,
        usage: this.state.usage,
        backendUrl: this.state.backendUrl,
        byokApiKey: this.state.byokApiKey,
        useByok: this.state.useByok,
        onSignInGoogle: async () => {
          this.showToast("Google OAuth is being configured for development.");
        },
        onSignInGuest: async () => {
          const guestUser: UserProfile = {
            id: "trader_dev",
            email: "trader@alpha.trade",
            name: "Alpha Trader",
            avatarUrl: null,
            plan: "FREE",
            createdAt: new Date().toISOString(),
          };
          this.state.user = guestUser;
          await setStorage("userProfile", guestUser);
          this.showToast("Active as Alpha Trader");
          this.render();
        },
        onSignOut: async () => {
          this.state.user = null;
          await setStorage("userProfile", null);
          this.showToast("Signed out.");
          this.render();
        },
        onSaveSettings: async (newSettings) => {
          this.state.backendUrl = newSettings.backendUrl;
          this.state.byokApiKey = newSettings.byokApiKey;
          this.state.useByok = newSettings.useByok;

          await setStorage("backendUrl", newSettings.backendUrl);
          await setStorage("byokApiKey", newSettings.byokApiKey);
          await setStorage("useByok", newSettings.useByok);

          this.state.isSettingsOpen = false;
          this.showToast("Settings saved.");
          this.render();
        },
        onClose: () => {
          this.state.isSettingsOpen = false;
          this.renderModal();
        },
      });
      this.modalContainerEl.appendChild(modal);
    }
  }

  /**
   * Action: Trigger full high-DPI chart scan
   */
  private async handleTriggerScan(): Promise<void> {
    if (this.state.viewState === "scanning") return;

    // 1. Immediately clear and unmount the chat UI, previous stock title & analysis from screen
    this.state.viewState = "scanning";
    this.state.errorMessage = null;
    this.state.analysis = null;
    this.state.chatMessages = [];
    await setStorage("chatHistory", []);
    this.render();

    try {
      // 1. Capture high-definition visible tab
      const captureResult = await captureActiveTab();

      if (!captureResult.ok || !captureResult.dataUrl) {
        throw new Error(captureResult.error || "Failed to capture active tab.");
      }

      this.state.capturedImage = captureResult.dataUrl;
      await setStorage("lastCapturedImage", captureResult.dataUrl);

      // 2. Request AI technical analysis
      const analysis = await apiClient.analyzeChart(captureResult.dataUrl);

      // Check if chart was detected
      if (!analysis.chartDetected || analysis.verdict === "NO_CHART") {
        this.state.viewState = "no-chart";
        this.state.analysis = analysis;
      } else {
        this.state.viewState = "analyzed";
        this.state.analysis = {
          ...analysis,
          timestamp: new Date().toISOString(),
        };
      }

      // Persist analysis and refresh usage
      await setStorage("lastAnalysis", this.state.analysis);
      const usage = await apiClient.fetchUsageStatus();
      this.state.usage = usage;
    } catch (err: any) {
      console.error("Scan error:", err);
      this.state.viewState = "error";
      this.state.errorMessage = err?.message || "An unexpected error occurred during scan.";
    } finally {
      this.render();
    }
  }

  /**
   * Action: Send follow-up chat message
   */
  private async handleSendMessage(text: string): Promise<void> {
    const userMsg: ChatMessage = {
      id: "msg_" + Date.now(),
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };

    this.state.chatMessages.push(userMsg);
    this.state.isChatLoading = true;
    this.renderChatArea();

    try {
      const replyText = await apiClient.sendFollowUpMessage(
        this.state.chatMessages,
        this.state.analysis || undefined,
        this.state.capturedImage || undefined
      );

      const assistantMsg: ChatMessage = {
        id: "msg_" + (Date.now() + 1),
        role: "assistant",
        content: replyText,
        timestamp: new Date().toISOString(),
      };

      this.state.chatMessages.push(assistantMsg);
      await setStorage("chatHistory", this.state.chatMessages);
    } catch (err: any) {
      const errMsg: ChatMessage = {
        id: "msg_" + (Date.now() + 1),
        role: "assistant",
        content: "Error: " + (err?.message || "Could not generate reply."),
        timestamp: new Date().toISOString(),
      };
      this.state.chatMessages.push(errMsg);
    } finally {
      this.state.isChatLoading = false;
      this.renderChatArea();
    }
  }

  /**
   * Toast notification helper
   */
  public showToast(message: string): void {
    const toast = document.createElement("div");
    toast.className =
      "bg-slate-900/95 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg shadow-xl text-xs font-medium animate-fade-in pointer-events-auto flex items-center gap-1.5";
    toast.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span><span>${message}</span>`;

    this.toastContainerEl.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }
}

// Initialize on DOMContentLoaded
document.addEventListener("DOMContentLoaded", () => {
  const app = new SidePanelController();
  app.init().catch(console.error);
});
