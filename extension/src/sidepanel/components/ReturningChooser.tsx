/**
 * ReturningChooser Component
 * Shown when a signed-in user reopens the panel and a previous analysis is
 * cached — asks rather than silently restoring stale data.
 */
import { useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { History, Crosshair, ChevronDown } from "lucide-preact";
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
    <div className="glass-panel rounded-2xl p-5 border border-slate-800 flex flex-col items-center text-center gap-4 animate-fade-in my-auto">
      <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg">
        <History className="w-7 h-7 text-cyan-400" />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-sm font-bold text-slate-100">Welcome back</h3>
        <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
          {asset || timeframe
            ? `You have a previous scan${asset ? ` for ${asset}` : ""}${timeframe ? ` (${timeframe})` : ""}. View it, or start a fresh scan.`
            : "You have a previous scan available. View it, or start a fresh scan."}
        </p>
      </div>

      <div className="w-full flex flex-col gap-2">
        <button
          type="button"
          onClick={onViewPrevious}
          className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-slate-100 font-bold text-xs flex items-center justify-center gap-2 transition-colors active:scale-98"
        >
          <History className="w-4 h-4 text-cyan-400" />
          <span>View Previous Analysis</span>
        </button>
        <button
          type="button"
          onClick={onScanNew}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-bullish-glow transition-all active:scale-98"
        >
          <Crosshair className="w-4 h-4 text-slate-950" />
          <span>Scan New Chart</span>
        </button>
      </div>

      <div className="w-full pt-3 border-t border-slate-800/80 text-left">
        <button
          type="button"
          onClick={() => setGuidelinesOpen((open) => !open)}
          aria-expanded={guidelinesOpen}
          aria-controls="returning-scan-guidelines"
          className="w-full flex items-center justify-between gap-2 text-[10px] font-bold text-slate-500 hover:text-slate-300 uppercase tracking-wide rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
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
  );
};
