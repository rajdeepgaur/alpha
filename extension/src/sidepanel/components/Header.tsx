/**
 * Header Component
 * Top brand row (wordmark, quota, settings) + scan row (ticker/timeframe chips, Scan button).
 * The scan row collapses to a plain "Observing active tab" indicator whenever there's no
 * asset/timeframe to show yet (idle, no-chart, error) — the primary Scan CTA in that case
 * lives in EmptyState's own footer button instead, per the Idle board.
 */
import type { FunctionalComponent } from "preact";
import { Settings, Eye, Clock } from "lucide-preact";
import type { UsageStatus } from "@alpha/shared";

export interface HeaderProps {
  asset?: string;
  price?: string;
  timeframe?: string;
  isScanning: boolean;
  usage: UsageStatus | null;
  onAnalyze: () => void;
  onOpenSettings: () => void;
}

export const Header: FunctionalComponent<HeaderProps> = ({
  asset,
  price,
  timeframe,
  isScanning,
  usage,
  onAnalyze,
  onOpenSettings,
}) => {
  const remaining = usage?.scansRemaining ?? 2;
  const max = usage?.maxDailyScans ?? 2;
  const isLow = remaining <= 0;
  const hasResult = Boolean(asset || timeframe);

  return (
    <header className="flex flex-col shrink-0 z-20">
      {/* Brand row */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-hairline">
        <span className="font-display font-semibold text-15 text-ink">Alpha</span>

        <div className="flex items-center gap-2.5">
          {usage?.isPro ? (
            <div className="flex items-center gap-1.5 font-mono text-11 text-amber">
              <span className="w-[5px] h-[5px] rounded-full bg-amber inline-block" />
              PRO
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 font-mono text-11 ${isLow ? "text-red" : "text-muted"}`}
            >
              <span
                className={`w-[5px] h-[5px] rounded-full inline-block ${isLow ? "bg-red" : "bg-teal-2"}`}
              />
              {remaining}/{max} Free
            </div>
          )}

          <button
            type="button"
            aria-label="Settings"
            onClick={onOpenSettings}
            className="w-[26px] h-[26px] rounded-chip bg-raised-2 border border-hairline flex items-center justify-center p-0"
          >
            <Settings className="w-3.5 h-3.5 text-muted" />
          </button>
        </div>
      </div>

      {/* Scan row */}
      <div className="flex items-center justify-between gap-2.5 px-4 py-3 border-b border-hairline">
        {isScanning ? (
          <div className="flex items-center gap-2 text-11 min-w-0">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-2 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-2" />
            </span>
            <span className="font-mono text-teal-2 animate-pulse truncate">Scanning chart...</span>
          </div>
        ) : hasResult ? (
          <div className="flex gap-1.5 min-w-0">
            <span className="inline-flex items-baseline gap-1.5 font-mono font-semibold text-12 text-ink bg-raised-2 px-[9px] py-[5px] rounded-chip whitespace-nowrap overflow-hidden text-ellipsis min-w-0">
              <span className="truncate">{asset}</span>
              {price && <span className="font-medium text-muted text-11 shrink-0">{price}</span>}
            </span>
            {timeframe && (
              <span className="font-mono text-12 text-muted bg-raised-2 px-[9px] py-[5px] rounded-chip shrink-0">
                {timeframe}
              </span>
            )}
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 font-mono text-11 text-muted bg-raised-2 border border-hairline px-2.5 py-[5px] rounded-chip">
            <Eye className="w-[11px] h-[11px] text-muted" />
            Observing active tab
          </div>
        )}

        {(hasResult || isScanning) && (
          <button
            type="button"
            disabled={isScanning}
            onClick={onAnalyze}
            className={`flex items-center gap-1.5 px-3 py-[7px] rounded-chip font-sans font-semibold text-12 shrink-0 transition-colors ${
              isScanning
                ? "bg-raised-2 border border-hairline text-muted cursor-not-allowed"
                : "bg-raised-2 border border-hairline text-ink hover:border-teal/40"
            }`}
          >
            {isScanning ? (
              <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            ) : (
              <Clock className="w-3 h-3 text-ink" />
            )}
            <span>{isScanning ? "Analyzing..." : "Scan"}</span>
          </button>
        )}
      </div>
    </header>
  );
};
