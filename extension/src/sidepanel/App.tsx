/**
 * Main Alpha Side Panel Application Component
 */
import type { FunctionalComponent } from "preact";
import { useAlphaState } from "./hooks/useAlphaState";
import { Header } from "./components/Header";
import { VerdictCard } from "./components/VerdictCard";
import { TradeMatrix } from "./components/TradeMatrix";
import { ConfluenceList } from "./components/ConfluenceList";
import { EmptyState } from "./components/EmptyState";
import { ChatBox } from "./components/ChatBox";
import { SettingsModal } from "./components/SettingsModal";
import { SignInGate } from "./components/SignInGate";
import { ReturningChooser } from "./components/ReturningChooser";
import { Toast } from "./components/Toast";

export const App: FunctionalComponent = () => {
  const {
    viewState,
    analysis,
    errorMessage,
    chatMessages,
    isChatLoading,
    isSettingsOpen,
    user,
    usage,
    backendUrl,
    authStatus,
    toasts,
    triggerScan,
    viewPreviousAnalysis,
    sendMessage,
    openSettings,
    closeSettings,
    saveSettings,
    signInGoogle,
    signOut,
    showToast,
  } = useAlphaState();

  const isScanning = viewState === "scanning";

  if (authStatus === "checking") {
    return (
      <div className="flex flex-col h-screen overflow-hidden bg-[#080c14] text-slate-100 items-center justify-center gap-3">
        <svg className="w-6 h-6 text-cyan-400 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        <p className="text-xs text-slate-400">Checking sign-in status...</p>
      </div>
    );
  }

  if (authStatus !== "authenticated") {
    return (
      <div className="flex flex-col h-screen overflow-hidden bg-[#080c14] text-slate-100">
        <SignInGate onSignInGoogle={signInGoogle} />
        <Toast toasts={toasts} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#080c14] text-slate-100">
      {/* Fixed Header */}
      <Header
        asset={isScanning ? undefined : analysis?.asset}
        timeframe={isScanning ? undefined : analysis?.timeframe}
        isScanning={isScanning}
        usage={usage}
        onAnalyze={triggerScan}
        onOpenSettings={openSettings}
      />

      {/* Main Scrollable Content Area */}
      <main className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3.5">
        {viewState === "returning" && (
          <ReturningChooser
            asset={analysis?.asset}
            timeframe={analysis?.timeframe}
            onViewPrevious={viewPreviousAnalysis}
            onScanNew={triggerScan}
          />
        )}

        {viewState === "idle" && (
          <EmptyState mode="idle" onScanClick={triggerScan} />
        )}

        {viewState === "scanning" && (
          <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col items-center justify-center text-center gap-4 my-auto relative overflow-hidden animate-fade-in">
            <div className="relative w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg">
              <div className="absolute inset-0 rounded-2xl border-2 border-cyan-500/50 animate-ping" />
              <svg
                className="w-8 h-8 text-cyan-400 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-100">
                Capturing & Analyzing Viewport
              </h3>
              <p className="text-xs text-slate-400">
                Evaluating price action, candlestick structure & indicators...
              </p>
            </div>
          </div>
        )}

        {viewState === "no-chart" && (
          <EmptyState mode="no-chart" onScanClick={triggerScan} />
        )}

        {viewState === "error" && (
          <EmptyState
            mode="error"
            errorMessage={errorMessage || "Analysis failed."}
            onScanClick={triggerScan}
          />
        )}

        {viewState === "analyzed" && analysis && (
          <>
            {/* 1. Verdict Card */}
            <VerdictCard
              verdict={analysis.verdict}
              confidenceScore={analysis.confidenceScore}
              summary={analysis.summary || analysis.message}
              timestamp={analysis.timestamp}
              asset={analysis.asset}
              timeframe={analysis.timeframe}
            />

            {/* 2. Trade Matrix (if trade setup provided) */}
            {analysis.tradeSetup && (
              <TradeMatrix
                tradeSetup={analysis.tradeSetup}
                asset={analysis.asset}
                onShowToast={showToast}
              />
            )}

            {/* 3. Confluences List */}
            {(analysis.technicalConfluences ||
              analysis.invalidationCriteria) && (
              <ConfluenceList
                confluences={analysis.technicalConfluences}
                invalidationCriteria={analysis.invalidationCriteria}
              />
            )}
          </>
        )}
      </main>

      {/* Follow-up Interactive Chat Area (Docked at bottom) */}
      {viewState === "analyzed" && analysis && (
        <ChatBox
          messages={chatMessages}
          isLoading={isChatLoading}
          analysis={analysis}
          onSendMessage={sendMessage}
        />
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal
          user={user}
          usage={usage}
          backendUrl={backendUrl}
          onSignOut={signOut}
          onSaveSettings={saveSettings}
          onClose={closeSettings}
        />
      )}

      {/* Toast Container */}
      <Toast toasts={toasts} />
    </div>
  );
};

