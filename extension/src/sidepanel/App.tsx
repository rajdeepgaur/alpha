/**
 * Main Alpha Side Panel Application Component
 */
import type { FunctionalComponent } from "preact";
import { useRef } from "preact/hooks";
import { useAlphaState } from "./hooks/useAlphaState";
import { Header } from "./components/Header";
import { VerdictCard } from "./components/VerdictCard";
import { TradeMatrix } from "./components/TradeMatrix";
import { ConfluenceList } from "./components/ConfluenceList";
import { EmptyState } from "./components/EmptyState";
import { ChatBox } from "./components/ChatBox";
import { SettingsModal } from "./components/SettingsModal";
import { SignInGate } from "./components/SignInGate";
import { Toast } from "./components/Toast";

export const App: FunctionalComponent = () => {
  const {
    viewState,
    analysis,
    errorMessage,
    capturedImage,
    chatMessages,
    chatStatus,
    isChatRateLimited,
    isChatLoading,
    streamingMessageId,
    isSettingsOpen,
    user,
    usage,
    authStatus,
    toasts,
    triggerScan,
    retryScan,
    sendMessage,
    openSettings,
    closeSettings,
    signIn,
    signOut,
    showToast,
  } = useAlphaState();
  const headerRef = useRef<HTMLDivElement>(null);

  const isScanning = viewState === "scanning";

  if (authStatus === "checking") {
    return (
      <div className="flex flex-col h-screen overflow-hidden bg-ground text-ink items-center justify-center gap-3">
        <svg className="w-6 h-6 text-teal-2 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        <p className="font-sans text-13 text-muted">Checking sign-in status...</p>
      </div>
    );
  }

  if (authStatus !== "authenticated") {
    return (
      <div className="flex flex-col h-screen overflow-hidden bg-ground text-ink">
        <SignInGate onSignIn={signIn} />
        <Toast toasts={toasts} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-ground text-ink">
      {/* Fixed Header. The wrapper gives ChatBox the header's bottom edge, the
          highest the resizable chat may reach. */}
      <div ref={headerRef} className="shrink-0 z-20">
        <Header
          asset={isScanning ? undefined : analysis?.asset}
          price={isScanning ? undefined : analysis?.price}
          timeframe={isScanning ? undefined : analysis?.timeframe}
          isScanning={isScanning}
          usage={usage}
          onAnalyze={triggerScan}
          onOpenSettings={openSettings}
        />
      </div>

      {/* Main Scrollable Content Area. The padding sits on the inner wrapper so
          the area can shrink to nothing when the chat is resized to its maximum. */}
      <main className="flex-1 min-h-0 overflow-y-auto">
        <div className="min-h-full flex flex-col px-4 py-3.5 gap-3.5">
          {viewState === "idle" && (
            <EmptyState mode="idle" onScanClick={triggerScan} />
          )}

          {viewState === "scanning" && (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 px-7 animate-fade-in">
              <div className="relative w-16 h-16 rounded-card bg-raised-2 border border-hairline flex items-center justify-center">
                <div className="absolute inset-0 rounded-card border-2 border-teal/50 animate-ping" />
                <svg className="w-7 h-7 text-teal-2 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="font-display font-semibold text-15 text-ink">Capturing &amp; Analyzing Viewport</h3>
                <p className="font-sans text-13 text-muted">
                  Evaluating price action, candlestick structure &amp; indicators...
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
              errorMessage={errorMessage || "Analysis failed. Try again."}
              onScanClick={triggerScan}
              onRetryClick={capturedImage ? retryScan : undefined}
            />
          )}

          {viewState === "analyzed" && analysis && (
            <>
              {/* 1. Verdict Card */}
              <VerdictCard
                verdict={analysis.verdict}
                summary={analysis.summary || analysis.message}
                timestamp={analysis.timestamp}
                asset={analysis.asset}
                timeframe={analysis.timeframe}
              />

              {/* 2. Trade Matrix (if scenario data provided) */}
              {(analysis.bullishScenario || analysis.bearishScenario) && (
                <TradeMatrix
                  bullishScenario={analysis.bullishScenario}
                  bearishScenario={analysis.bearishScenario}
                  asset={analysis.asset}
                  onShowToast={showToast}
                />
              )}

              {/* 3. Confluences List */}
              {analysis.technicalConfluences && (
                <ConfluenceList confluences={analysis.technicalConfluences} />
              )}
            </>
          )}
        </div>
      </main>

      {/* Follow-up Interactive Chat Area (Docked at bottom). INVALID_TIMEFRAME
          scans are never saved, so they have no chat; VerdictCard says what to do. */}
      {viewState === "analyzed" && analysis && analysis.verdict !== "INVALID_TIMEFRAME" && (
        <ChatBox
          messages={chatMessages}
          isLoading={isChatLoading}
          streamingMessageId={streamingMessageId}
          analysis={analysis}
          status={chatStatus}
          isRateLimited={isChatRateLimited}
          onSendMessage={sendMessage}
          headerRef={headerRef}
        />
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal
          user={user}
          usage={usage}
          onSignOut={signOut}
          onClose={closeSettings}
        />
      )}

      {/* Toast Container */}
      <Toast toasts={toasts} />
    </div>
  );
};

