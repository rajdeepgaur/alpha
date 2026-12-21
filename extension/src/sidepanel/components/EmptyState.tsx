/**
 * EmptyState Component
 * Idle/scan-ready state follows the Idle board exactly (icon, "Ready to Scan", a compact
 * one-line tip that expands into the full scan guidelines on click, platform footnote, and
 * the primary Scan button). Error mode follows the Scan failed board: the server's message,
 * and a "Try again" button beside Scan when a captured image is saved. No-chart mode has no
 * dedicated board; it reuses the same token system and a simpler variant of the same layout.
 */
import { useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { AlertCircle, ChevronRight, CircleAlert, Clock, RotateCw } from "lucide-preact";
import { ScanGuidelines } from "./ScanGuidelines";

export interface EmptyStateProps {
  mode: "idle" | "no-chart" | "error";
  errorMessage?: string;
  onScanClick: () => void;
  /** Error mode only: re-sends the saved image. Omitted when no image is saved. */
  onRetryClick?: () => void;
  /** A scan is running in the background: the Scan button shows disabled, in the scan-limit style. */
  scanDisabled?: boolean;
}

const MINI_BARS = [
  { h: 12, color: "bg-red" },
  { h: 22, color: "bg-teal-2" },
  { h: 16, color: "bg-teal-2" },
  { h: 26, color: "bg-teal-2" },
];

export const EmptyState: FunctionalComponent<EmptyStateProps> = ({
  mode,
  errorMessage,
  onScanClick,
  onRetryClick,
  scanDisabled = false,
}) => {
  const [tipOpen, setTipOpen] = useState(false);

  let title = "Ready to Scan";
  let description = "Open a 1-hour chart or higher on TradingView, your broker, or any exchange — then scan the tab.";
  let Icon: typeof AlertCircle | null = null;

  if (mode === "no-chart") {
    title = "I need a chart to assist you with entry position.";
    description = "Please navigate to a tab displaying a financial price chart (candlesticks, line, or OHLC bars) and trigger the scan again.";
    Icon = AlertCircle;
  } else if (mode === "error") {
    title = "Scan failed";
    description = errorMessage || "Analysis failed. Try again.";
  }

  const canRetry = mode === "error" && !!onRetryClick;

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-7 py-8 gap-[22px] animate-fade-in">
      {mode === "error" ? (
        <div className="w-16 h-16 rounded-card bg-red/[0.12] border border-red/[0.35] flex items-center justify-center">
          <CircleAlert className="w-[26px] h-[26px] text-red" aria-hidden="true" />
        </div>
      ) : Icon ? (
        <div className="w-16 h-16 rounded-card bg-raised-2 border border-hairline flex items-center justify-center">
          <Icon className="w-7 h-7 text-muted" />
        </div>
      ) : (
        <div className="w-16 h-16 rounded-card bg-raised-2 border border-hairline flex items-center justify-center">
          <div className="flex items-end gap-[3px] h-[26px]">
            {MINI_BARS.map((bar, idx) => (
              <div key={idx} className={`w-1 rounded-[1px] ${bar.color}`} style={{ height: `${bar.h}px` }} />
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h1 className="font-display font-semibold text-19 text-ink">{title}</h1>
        <p
          role={mode === "error" ? "alert" : undefined}
          className="font-sans text-13 leading-[1.6] text-muted max-w-[260px] mx-auto"
        >
          {description}
        </p>
        {canRetry && (
          <p className="font-mono text-11 leading-[1.6] text-muted max-w-[270px] mx-auto mt-2.5">
            Try again re-sends the chart you just captured. A failed scan isn't counted.
          </p>
        )}
      </div>

      {mode === "idle" && (
        <div className="w-full max-w-[280px] text-left">
          <button
            type="button"
            onClick={() => setTipOpen((open) => !open)}
            aria-expanded={tipOpen}
            className="w-full flex items-center gap-1.5 font-mono text-11 text-muted bg-raised-2 border border-hairline px-3 py-2 rounded-row focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <span className="text-teal-2 shrink-0">Tip</span>
            <span className="flex-1 truncate text-left">Zoom to ~120 candles · 2–4 indicators max</span>
            <ChevronRight className={`w-[11px] h-[11px] shrink-0 transition-transform ${tipOpen ? "rotate-90" : ""}`} />
          </button>
          {tipOpen && (
            <div className="mt-2 bg-raised-2 border border-hairline rounded-row px-3 py-2.5">
              <ScanGuidelines />
            </div>
          )}
        </div>
      )}

      {mode === "idle" && (
        <div className="font-mono text-10 tracking-wide text-muted">
          Works with TradingView, your broker, or any exchange
        </div>
      )}

      {canRetry ? (
        // Try again leads; Scan becomes the secondary button beside it.
        <div className="w-full max-w-[280px] flex gap-2">
          <button
            type="button"
            onClick={onRetryClick}
            className="shrink-0 flex items-center justify-center gap-[7px] px-4 py-3 rounded-[9px] bg-teal font-sans font-semibold text-13 text-ground transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            <RotateCw className="w-3.5 h-3.5 text-ground" aria-hidden="true" />
            <span>Try again</span>
          </button>
          <button
            type="button"
            onClick={onScanClick}
            className="flex-1 min-w-0 flex items-center justify-center gap-[7px] p-3 rounded-[9px] bg-raised-2 border border-hairline font-sans font-semibold text-13 text-ink whitespace-nowrap transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            <Clock className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" />
            <span className="truncate">Scan Current Chart Tab</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onScanClick}
          disabled={scanDisabled}
          className={`w-full max-w-[280px] flex items-center justify-center gap-2 py-[13px] rounded-[9px] font-sans font-semibold text-14 transition-opacity ${
            scanDisabled
              ? "bg-raised-2 border border-hairline text-muted cursor-not-allowed"
              : "bg-teal text-ground hover:opacity-90 active:scale-[0.98]"
          }`}
        >
          <Clock className={`w-[15px] h-[15px] ${scanDisabled ? "text-muted" : "text-ground"}`} />
          <span>{mode === "no-chart" ? "Scan Again" : "Scan Current Chart Tab"}</span>
        </button>
      )}
    </div>
  );
};
