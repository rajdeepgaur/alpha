/**
 * VerdictCard Component
 * Displays BUY / SELL / AVOID / WATCH / INVALID_TIMEFRAME decision with confidence score and executive summary.
 */
import type { FunctionalComponent } from "preact";
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Clock,
  Check,
  Eye,
  type LucideIcon,
} from "lucide-preact";
import type { Verdict } from "@alpha/shared";

export interface VerdictCardProps {
  verdict: Verdict;
  confidenceScore?: number;
  summary?: string;
  timestamp?: string;
  asset?: string;
  timeframe?: string;
}

export const VerdictCard: FunctionalComponent<VerdictCardProps> = ({
  verdict,
  confidenceScore,
  summary,
  timestamp,
  timeframe,
}) => {
  let colorClasses = {
    bg: "bg-slate-900/90",
    border: "border-slate-800",
    badgeBg: "bg-slate-800",
    badgeText: "text-slate-200",
    badgeBorder: "border-slate-700",
    glow: "",
    icon: Sparkles as LucideIcon,
    title: "ANALYSIS COMPLETE",
    meterBg: "bg-slate-500",
    badgeLabel: verdict as string,
  };

  if (verdict === "BUY") {
    colorClasses = {
      bg: "bg-gradient-to-b from-emerald-950/40 to-slate-900/90",
      border: "border-emerald-500/30",
      badgeBg: "bg-emerald-500/20",
      badgeText: "text-emerald-300",
      badgeBorder: "border-emerald-500/50",
      glow: "glow-emerald",
      icon: TrendingUp,
      title: "SWING BUY (LONG)",
      meterBg: "bg-emerald-500",
      badgeLabel: "BUY",
    };
  } else if (verdict === "SELL") {
    colorClasses = {
      bg: "bg-gradient-to-b from-rose-950/40 to-slate-900/90",
      border: "border-rose-500/30",
      badgeBg: "bg-rose-500/20",
      badgeText: "text-rose-300",
      badgeBorder: "border-rose-500/50",
      glow: "glow-crimson",
      icon: TrendingDown,
      title: "SWING SELL (SHORT)",
      meterBg: "bg-rose-500",
      badgeLabel: "SELL",
    };
  } else if (verdict === "AVOID") {
    colorClasses = {
      bg: "bg-gradient-to-b from-amber-950/40 to-slate-900/90",
      border: "border-amber-500/30",
      badgeBg: "bg-amber-500/20",
      badgeText: "text-amber-300",
      badgeBorder: "border-amber-500/50",
      glow: "glow-amber",
      icon: AlertTriangle,
      title: "NO SWING EDGE / CHOP",
      meterBg: "bg-amber-500",
      badgeLabel: "AVOID",
    };
  } else if (verdict === "WATCH") {
    colorClasses = {
      bg: "bg-gradient-to-b from-cyan-950/40 to-slate-900/90",
      border: "border-cyan-500/30",
      badgeBg: "bg-cyan-500/20",
      badgeText: "text-cyan-300",
      badgeBorder: "border-cyan-500/50",
      glow: "glow-cyan",
      icon: Eye,
      title: "AWAITING CONFIRMATION",
      meterBg: "bg-cyan-500",
      badgeLabel: "WATCH",
    };
  } else if (verdict === "INVALID_TIMEFRAME") {
    colorClasses = {
      bg: "bg-gradient-to-b from-amber-950/50 to-slate-900/90",
      border: "border-amber-500/50",
      badgeBg: "bg-amber-500/20",
      badgeText: "text-amber-300",
      badgeBorder: "border-amber-500/60",
      glow: "glow-amber",
      icon: Clock,
      title: "TIMEFRAME < 1H REJECTED",
      meterBg: "bg-amber-500",
      badgeLabel: "TIMEFRAME < 1H",
    };
  }

  const confidence = confidenceScore ?? 75;
  const timeFormatted = timestamp
    ? new Date(timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

  const isInvalidTimeframe = verdict === "INVALID_TIMEFRAME";
  const VerdictIcon = colorClasses.icon;

  return (
    <div
      className={`rounded-xl p-4 ${colorClasses.bg} border ${colorClasses.border} ${colorClasses.glow} transition-all duration-300 animate-fade-in flex flex-col gap-3`}
    >
      {/* Top Header: Verdict & Confidence Score */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className={`px-3 py-1.5 rounded-lg border font-mono font-bold text-sm tracking-wider flex items-center gap-1.5 shadow-sm ${colorClasses.badgeBg} ${colorClasses.badgeText} ${colorClasses.badgeBorder}`}
          >
            <VerdictIcon className="w-4 h-4" />
            <span>{colorClasses.badgeLabel}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
              {colorClasses.title}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {timeFormatted}
            </span>
          </div>
        </div>

        {/* Confidence / Timeframe Indicator */}
        <div className="flex flex-col items-end">
          <div className="flex items-baseline gap-1">
            <span className="text-xs text-slate-400 font-medium">
              {isInvalidTimeframe ? "Status:" : "Confidence:"}
            </span>
            <span className="text-sm font-bold font-mono text-slate-100">
              {isInvalidTimeframe ? "Sub-1H" : `${confidence}%`}
            </span>
          </div>
          <div className="w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
            <div
              className={`h-full rounded-full ${colorClasses.meterBg} transition-all duration-500`}
              style={{ width: `${isInvalidTimeframe ? 100 : confidence}%` }}
            />
          </div>
        </div>
      </div>

      {/* Higher Timeframe Callout for INVALID_TIMEFRAME */}
      {isInvalidTimeframe ? (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-xs text-amber-200 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 font-bold font-mono text-amber-400 uppercase text-[11px]">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Swing Trading Requires Timeframe ≥ 1 Hour</span>
          </div>
          <p className="text-amber-200/90 leading-relaxed text-[11px]">
            Alpha is engineered purely for <strong>Swing Trading</strong>.
            Timeframes below 1 hour (such as {timeframe || "1m, 5m, 15m, 30m"})
            are distorted by intraday market noise. Please switch your chart to a
            higher timeframe and scan again.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-500/20 text-[10px] font-mono text-amber-300">
            <span className="px-2 py-0.5 rounded bg-amber-900/60 border border-amber-600/50 font-semibold flex items-center gap-1">
              <Check className="w-3 h-3 text-emerald-400" /> Recommended: 4-Hour
              (4h)
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-900/60 border border-amber-600/50 font-semibold flex items-center gap-1">
              <Check className="w-3 h-3 text-emerald-400" /> Recommended: Daily
              (1D)
            </span>
          </div>
        </div>
      ) : summary ? (
        <div className="bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
          <p className="text-xs leading-relaxed text-slate-200">{summary}</p>
        </div>
      ) : null}
    </div>
  );
};
