/**
 * Header Component
 * Top brand row (wordmark, quota, New scan, History, settings) + scan row for the active scan.
 * The scan row shows the active scan's ticker/timeframe chips, "Scanning chart..." while it
 * runs, or a plain "Observing active tab" indicator when there's nothing to show (New scan,
 * no-chart, error). It has no Scan button: a finished scan can't be rescanned, and New scan
 * leads to Ready to Scan. A scan opened from History shows its date in place of the price.
 */
import type { FunctionalComponent, RefObject } from "preact";
import { Settings, Eye, History, Plus, LoaderCircle } from "lucide-preact";
import type { UsageStatus } from "@alpha/shared";

export interface HeaderScan {
  asset?: string | null;
  timeframe?: string | null;
  /** A fresh scan's price. */
  price?: string;
  /** A scan opened from History: its date ("Yesterday, 16:02"), shown in place of the price. */
  date?: string;
}

export interface HeaderProps {
  /** The active scan's chips; undefined when there's nothing to show. */
  scan?: HeaderScan;
  /** The active scan is running: the scan row says so. */
  isScanning: boolean;
  /** A scan is running, as the active one or in the background: New scan is disabled. */
  isScanRunning: boolean;
  usage: UsageStatus | null;
  onNewScan: () => void;
  onOpenSettings: () => void;
  /** The History drawer is open. */
  isHistoryOpen: boolean;
  /** Opens the History drawer. Enabled during a scan. */
  onOpenHistory: () => void;
  /** Focus returns here when the drawer closes. */
  historyButtonRef: RefObject<HTMLButtonElement>;
}

const ICON_BUTTON =
  "w-[26px] h-[26px] rounded-chip border border-hairline flex items-center justify-center p-0";

export const Header: FunctionalComponent<HeaderProps> = ({
  scan,
  isScanning,
  isScanRunning,
  usage,
  onNewScan,
  onOpenSettings,
  isHistoryOpen,
  onOpenHistory,
  historyButtonRef,
}) => {
  const isLow = usage !== null && !usage.isPro && usage.scansRemaining <= 0;
  const isPast = scan?.date !== undefined;
  const hasChips = Boolean(scan && (isPast || scan.asset || scan.timeframe));

  return (
    <header className="flex flex-col shrink-0 z-20">
      {/* Brand row */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-hairline">
        <span className="font-display font-semibold text-15 text-ink">Alpha</span>

        <div className="flex items-center gap-2">
          {/* Nothing until real usage has loaded */}
          {usage && (
            <div
              className={`flex items-center gap-1.5 font-mono text-11 mr-0.5 ${isLow ? "text-red" : "text-muted"}`}
            >
              <span
                className={`w-[5px] h-[5px] rounded-full inline-block ${isLow ? "bg-red" : "bg-teal-2"}`}
              />
              {usage.isPro ? "Unlimited scans" : `${usage.scansRemaining}/${usage.maxDailyScans} scans`}
            </div>
          )}

          {isScanRunning ? (
            <button
              type="button"
              disabled
              aria-label="New scan. Not available while a scan is running"
              title="A scan is running"
              className={`${ICON_BUTTON} bg-transparent cursor-default`}
            >
              <LoaderCircle className="w-[13px] h-[13px] text-teal-2 animate-spin" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="New scan"
              title="New scan"
              onClick={onNewScan}
              className={`${ICON_BUTTON} bg-raised-2`}
            >
              <Plus className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
            </button>
          )}

          <button
            ref={historyButtonRef}
            type="button"
            aria-label="History"
            title="History"
            aria-haspopup="dialog"
            aria-expanded={isHistoryOpen}
            onClick={onOpenHistory}
            className={`${ICON_BUTTON} bg-raised-2`}
          >
            <History className="w-[13px] h-[13px] text-muted" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Settings"
            onClick={onOpenSettings}
            className={`${ICON_BUTTON} bg-raised-2`}
          >
            <Settings className="w-[13px] h-[13px] text-muted" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scan row */}
      <div className="flex items-center gap-1.5 px-4 py-3 border-b border-hairline min-w-0">
        {isScanning ? (
          <div className="flex items-center gap-2 text-11 min-w-0">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-2 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-2" />
            </span>
            <span className="font-mono text-teal-2 animate-pulse truncate">Scanning chart...</span>
          </div>
        ) : hasChips && scan ? (
          <>
            {scan.asset ? (
              <span className="inline-flex items-baseline gap-1.5 font-mono font-semibold text-12 text-ink bg-raised-2 px-[9px] py-[5px] rounded-chip whitespace-nowrap overflow-hidden min-w-0">
                <span className="truncate">{scan.asset}</span>
                {!isPast && scan.price && (
                  <span className="font-medium text-muted text-11 shrink-0">{scan.price}</span>
                )}
              </span>
            ) : (
              isPast && (
                <span className="font-sans italic font-semibold text-12 text-muted truncate min-w-0">
                  Unknown asset
                </span>
              )
            )}
            {scan.timeframe ? (
              <span className="font-mono text-12 text-muted bg-raised-2 px-[9px] py-[5px] rounded-chip shrink-0">
                {scan.timeframe}
              </span>
            ) : (
              isPast && <span className="font-sans italic text-11 text-muted shrink-0">Unknown timeframe</span>
            )}
            {isPast && (
              <span className="ml-auto pl-1 font-mono text-11 text-muted whitespace-nowrap shrink-0">
                {scan.date}
              </span>
            )}
          </>
        ) : (
          <div className="inline-flex items-center gap-1.5 font-mono text-11 text-muted bg-raised-2 border border-hairline px-2.5 py-[5px] rounded-chip">
            <Eye className="w-[11px] h-[11px] text-muted" />
            Observing active tab
          </div>
        )}
      </div>
    </header>
  );
};
