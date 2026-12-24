/**
 * Main Alpha Side Panel Application Component
 * Shows the one active scan, or Ready to Scan when there is none. History is a
 * drawer over the whole panel; what is under it stays mounted but inert.
 */
import type { FunctionalComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { useAlphaState } from "./hooks/useAlphaState";
import { Header, type HeaderScan } from "./components/Header";
import { VerdictCard, formatScanDate } from "./components/VerdictCard";
import { TradeMatrix } from "./components/TradeMatrix";
import { ConfluenceList } from "./components/ConfluenceList";
import { EmptyState } from "./components/EmptyState";
import { ChatBox } from "./components/ChatBox";
import { SettingsModal } from "./components/SettingsModal";
import { SignInGate } from "./components/SignInGate";
import { Toast } from "./components/Toast";
import { HistoryDrawer, DRAWER_SLIDE_MS } from "./components/HistoryList";
import { ScanView } from "./components/ScanView";
import { CONTENT_BLOCKED_MESSAGE } from "../services/api-client";

export const App: FunctionalComponent = () => {
  const {
    active,
    activeRowId,
    isScanRunning,
    chatStatus,
    isChatRateLimited,
    isDrawerOpen,
    historyItems,
    historyStatus,
    hasMoreHistory,
    isLoadingMoreHistory,
    loadMoreHistoryFailed,
    isSettingsOpen,
    user,
    usage,
    authStatus,
    toasts,
    triggerScan,
    retryScan,
    newScan,
    sendMessage,
    openDrawer,
    closeDrawer,
    loadHistory,
    loadMoreHistory,
    openScan,
    retryOpenScan,
    scanFromHistory,
    deleteScan,
    openSettings,
    closeSettings,
    signIn,
    signOut,
    showToast,
  } = useAlphaState();
  const headerRef = useRef<HTMLDivElement>(null);
  const historyButtonRef = useRef<HTMLButtonElement>(null);

  // Focus returns to the History button when the drawer closes.
  const wasDrawerOpen = useRef(isDrawerOpen);
  useEffect(() => {
    if (wasDrawerOpen.current && !isDrawerOpen) historyButtonRef.current?.focus();
    wasDrawerOpen.current = isDrawerOpen;
  }, [isDrawerOpen]);

  // The drawer stays mounted while it slides out (none with reduced motion).
  const [isDrawerMounted, setIsDrawerMounted] = useState(isDrawerOpen);
  useEffect(() => {
    if (isDrawerOpen) {
      setIsDrawerMounted(true);
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setIsDrawerMounted(false), reduceMotion ? 0 : DRAWER_SLIDE_MS);
    return () => clearTimeout(timer);
  }, [isDrawerOpen]);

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

  const status = active?.status;
  const analysis = active?.analysis ?? null;

  // The scan row: a scan from History shows its row's values and date; a fresh one its analysis.
  const headerScan: HeaderScan | undefined = !active
    ? undefined
    : active.fromHistory && active.summary
      ? {
          asset: active.summary.asset,
          timeframe: active.summary.timeframe,
          date: formatScanDate(active.summary.createdAt),
        }
      : analysis
        ? { asset: analysis.asset, timeframe: analysis.timeframe, price: analysis.price }
        : undefined;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-ground text-ink">
      {/* The panel under the drawer: mounted, but not focusable or clickable while it's open. */}
      <div className="flex-1 min-h-0 flex flex-col" inert={isDrawerOpen}>
        {/* Fixed Header. The wrapper gives ChatBox the header's bottom edge, the
            highest the resizable chat may reach. */}
        <div ref={headerRef} className="shrink-0 z-20">
          <Header
            scan={headerScan}
            isScanning={status === "scanning"}
            isScanRunning={isScanRunning}
            usage={usage}
            onNewScan={newScan}
            onOpenSettings={openSettings}
            isHistoryOpen={isDrawerOpen}
            onOpenHistory={openDrawer}
            historyButtonRef={historyButtonRef}
          />
        </div>

        {/* Main Scrollable Content Area. The padding sits on the inner wrapper so
            the area can shrink to nothing when the chat is resized to its maximum. */}
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="min-h-full flex flex-col px-4 py-3.5 gap-3.5">
            {!active && <EmptyState mode="idle" onScanClick={triggerScan} scanDisabled={isScanRunning} />}

            {status === "scanning" && (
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

            {status === "no-chart" && <EmptyState mode="no-chart" onScanClick={triggerScan} />}

            {status === "error" && active && (
              <EmptyState
                mode="error"
                errorMessage={active.errorMessage || "Analysis failed. Try again."}
                onScanClick={triggerScan}
                // A blocked screenshot would be blocked again, so it gets no "Try again"
                onRetryClick={
                  active.image && active.errorMessage !== CONTENT_BLOCKED_MESSAGE ? retryScan : undefined
                }
              />
            )}

            {(status === "opening" || status === "open-error" || status === "gone") && (
              <ScanView status={status} onRetry={retryOpenScan} onOpenHistory={openDrawer} />
            )}

            {status === "analyzed" && active && analysis && (
              <>
                {/* 1. Verdict Card. A scan from History has its date in the scan row instead. */}
                <VerdictCard
                  verdict={analysis.verdict}
                  summary={analysis.summary || analysis.message}
                  timestamp={active.fromHistory ? undefined : analysis.timestamp}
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
                {analysis.technicalConfluences && <ConfluenceList confluences={analysis.technicalConfluences} />}
              </>
            )}
          </div>
        </main>

        {/* Follow-up Interactive Chat Area (Docked at bottom). INVALID_TIMEFRAME
            scans are never saved, so they have no chat; VerdictCard says what to do.
            Keyed by the active scan, so switching scans starts a fresh chat box
            (draft, height, collapse state, info message); the drawer doesn't remount it. */}
        {status === "analyzed" && active && analysis && analysis.verdict !== "INVALID_TIMEFRAME" && (
          <ChatBox
            key={active.key}
            messages={active.messages}
            isLoading={active.isChatLoading}
            streamingMessageId={active.streamingMessageId}
            analysis={analysis}
            status={chatStatus}
            isRateLimited={isChatRateLimited}
            onSendMessage={sendMessage}
            headerRef={headerRef}
            isTextOnly={!active.image}
          />
        )}
      </div>

      {(isDrawerOpen || isDrawerMounted) && (
        <HistoryDrawer
          open={isDrawerOpen}
          items={historyItems}
          status={historyStatus}
          hasMore={hasMoreHistory}
          isLoadingMore={isLoadingMoreHistory}
          loadMoreFailed={loadMoreHistoryFailed}
          onRetry={loadHistory}
          onLoadMore={loadMoreHistory}
          onOpen={openScan}
          onDelete={deleteScan}
          onScan={scanFromHistory}
          activeId={activeRowId}
          isScanRunning={isScanRunning}
          onClose={closeDrawer}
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

      {/* Toast Container, above the drawer too */}
      <Toast toasts={toasts} />
    </div>
  );
};
