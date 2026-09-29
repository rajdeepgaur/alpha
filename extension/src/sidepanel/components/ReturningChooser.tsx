/**
 * ReturningChooser Component
 * Shown when a signed-in user reopens the panel and a previous analysis is
 * cached — asks rather than silently restoring stale data. No dedicated board exists for
 * this state; it reuses the shared token system.
 */
import { useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { History, Clock, ChevronDown } from "lucide-preact";
import { ScanGuidelines } from "./ScanGuidelines";

export interface ReturningChooserProps {
  asset?: string;
  timeframe?: string;
  onViewPrevious: () => void;
  onScanNew: () => void;
}

export const ReturningChooser: FunctionalComponent<ReturningChooserProps> = ({
  asset,
  timeframe,
  onViewPrevious,
  onScanNew,
}) => {
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 px-4 animate-fade-in">
      <div className="bg-raised border border-hairline rounded-card p-5 flex flex-col items-center gap-4 w-full max-w-[300px]">
        <div className="w-14 h-14 rounded-card bg-raised-2 border border-hairline flex items-center justify-center">
          <History className="w-7 h-7 text-teal-2" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h3 className="font-display font-semibold text-15 text-ink">Welcome back</h3>
          <p className="font-sans text-13 leading-[1.6] text-muted max-w-xs">
            {asset || timeframe
              ? `You have a previous scan${asset ? ` for ${asset}` : ""}${timeframe ? ` (${timeframe})` : ""}. View it, or start a fresh scan.`
              : "You have a previous scan available. View it, or start a fresh scan."}
          </p>
        </div>

        <div className="w-full flex flex-col gap-2">
          <button
            type="button"
            onClick={onViewPrevious}
            className="w-full py-[11px] px-4 rounded-[9px] bg-raised-2 border border-hairline text-ink font-sans font-semibold text-13 flex items-center justify-center gap-2 transition-colors hover:border-teal/40 active:scale-[0.98]"
          >
            <History className="w-4 h-4 text-teal-2" />
            <span>View Previous Analysis</span>
          </button>
          <button
            type="button"
            onClick={onScanNew}
            className="w-full py-[11px] px-4 rounded-[9px] bg-teal text-ground font-sans font-semibold text-13 flex items-center justify-center gap-2 transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            <Clock className="w-4 h-4 text-ground" />
            <span>Scan New Chart</span>
          </button>
        </div>

        <div className="w-full pt-3 border-t border-hairline text-left">
          <button
            type="button"
            onClick={() => setGuidelinesOpen((open) => !open)}
            aria-expanded={guidelinesOpen}
            aria-controls="returning-scan-guidelines"
            className="w-full flex items-center justify-between gap-2 font-mono text-10 font-bold text-muted hover:text-ink uppercase tracking-wide rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <span>For best results</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${guidelinesOpen ? "rotate-180" : ""}`}
            />
          </button>
          {guidelinesOpen && (
            <div id="returning-scan-guidelines" className="mt-2">
              <ScanGuidelines />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
