/**
 * EmptyState / Fallback Component
 * Renders the friendly "I need a chart..." state when no financial chart is detected,
 * when a timeframe < 1 hour is detected, or when the extension is in its idle initial state.
 */
import type { FunctionalComponent } from "preact";
import {
  BarChart2,
  AlertCircle,
  Clock,
  AlertTriangle,
  Shield,
  Crosshair,
} from "lucide-preact";
import { ScanGuidelines } from "./ScanGuidelines";

export interface EmptyStateProps {
  mode: "idle" | "no-chart" | "error" | "invalid-timeframe";
  errorMessage?: string;
  onScanClick: () => void;
}

export const EmptyState: FunctionalComponent<EmptyStateProps> = ({
  mode,
  errorMessage,
  onScanClick,
}) => {
  let ModeIcon = BarChart2;
  let title = "Ready to Analyze Chart (Swing Trading)";
  let description =
    "Open any 1h, 4h, or Daily chart on TradingView, Binance, Zerodha, or your preferred broker, then click Scan Current Chart.";
  let badgeColor = "bg-cyan-500/10 text-cyan-400 border-cyan-500/30";
  let badgeLabel = "SWING VISION AI";

  if (mode === "no-chart") {
    ModeIcon = AlertCircle;
    title = "I need a chart to assist you with entry position.";
    description =
      "Please navigate to a tab displaying a financial price chart (candlesticks, line, or OHLC bars) and trigger the scan again.";
    badgeColor = "bg-amber-500/10 text-amber-400 border-amber-500/30";
    badgeLabel = "NO CHART";
  } else if (mode === "invalid-timeframe") {
    ModeIcon = Clock;
    title = "Higher Timeframe Required for Swing Trading";
    description =
      errorMessage ||
      "Alpha strictly analyzes charts for Swing Trading. Timeframes below 1 hour contain excessive intraday noise. Please switch to 1 hour or higher (ideally 4-hour or Daily) and scan again.";
    badgeColor = "bg-amber-500/10 text-amber-400 border-amber-500/30";
    badgeLabel = "TIMEFRAME < 1H";
  } else if (mode === "error") {
    ModeIcon = AlertTriangle;
    title = "Analysis Encountered an Issue";
    description =
      errorMessage ||
      "Unable to complete analysis. Please verify your connection or check API settings.";
    badgeColor = "bg-rose-500/10 text-rose-400 border-rose-500/30";
    badgeLabel = "ERROR";
  }

  return (
    <div className="glass-panel rounded-2xl p-5 border border-slate-800 flex flex-col items-center text-center gap-4 animate-fade-in my-auto">
      {/* Icon Orb */}
      <div className="relative">
        <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg">
          <ModeIcon className="w-7 h-7 text-cyan-400" />
        </div>
        <div
          className={`absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono border ${badgeColor}`}
        >
          {badgeLabel}
        </div>
      </div>

      {/* Title & Description */}
      <div className="space-y-1.5">
        <h3 className="text-sm font-bold text-slate-100">{title}</h3>
        <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
          {description}
        </p>
      </div>

      {mode === "invalid-timeframe" ? (
        /* Swing Timeframe Recommendations */
        <div className="w-full bg-amber-950/30 rounded-xl p-3 border border-amber-800/40 text-left">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-400 mb-2 font-semibold">
            <Clock className="w-3 h-3 text-amber-400" />
            <span>Recommended Swing Timeframes</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-amber-200">
            <div className="flex items-center gap-1.5 bg-slate-950/60 p-2 rounded border border-amber-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="font-bold font-mono">4-Hour (4h)</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950/60 p-2 rounded border border-amber-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="font-bold font-mono">Daily (1D)</span>
            </div>
          </div>
        </div>
      ) : (
        /* Supported Platforms Grid */
        <div className="w-full bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 text-left">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-slate-400 mb-2">
            <Shield className="w-3 h-3 text-emerald-400" />
            <span>100% Vision Swing Analysis</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>TradingView</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Binance & Bybit</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Zerodha & Groww</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Yahoo & Finviz</span>
            </div>
          </div>
        </div>
      )}

      {mode === "idle" && (
        <div className="w-full bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 text-left">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2">
            For best results
          </p>
          <ScanGuidelines />
        </div>
      )}

      {/* Scan Button */}
      <button
        type="button"
        onClick={onScanClick}
        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-bullish-glow transition-all active:scale-98"
      >
        <Crosshair className="w-4 h-4 text-slate-950" />
        <span>Scan Current Chart Tab</span>
      </button>
    </div>
  );
};
