/**
 * Header Component
 * Displays brand, active asset/timeframe badge, analyze button, quota badge, and settings button.
 */
import type { FunctionalComponent } from "preact";
import { Icon } from "./Icon";
import type { UsageStatus } from "@alpha/shared";

export interface HeaderProps {
  asset?: string;
  timeframe?: string;
  isScanning: boolean;
  usage: UsageStatus | null;
  onAnalyze: () => void;
  onOpenSettings: () => void;
}

export const Header: FunctionalComponent<HeaderProps> = ({
  asset,
  timeframe,
  isScanning,
  usage,
  onAnalyze,
  onOpenSettings,
}) => {
  const isSub1h =
    timeframe &&
    ["1m", "3m", "5m", "15m", "30m", "45m"].includes(timeframe.toLowerCase());

  const remaining = usage?.scansRemaining ?? 2;
  const max = usage?.maxDailyScans ?? 2;
  const isLow = remaining <= 0;

  return (
    <header className="bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-3.5 py-2.5 flex flex-col gap-2 shadow-sm shrink-0 z-20">
      {/* Top Bar: Logo & Branding + Settings Cog */}
      <div className="flex items-center justify-between">
        {/* Logo & Title */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center shadow-accent-glow p-1">
            <span className="font-bold text-xs text-slate-950 font-mono tracking-tighter">
              α
            </span>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold tracking-tight text-white">
                Alpha
              </h1>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-800/50 font-mono font-medium">
                SWING AI
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Swing Trading Analyst (≥ 1H)
            </p>
          </div>
        </div>

        {/* Right Actions: Quota & Settings */}
        <div className="flex items-center gap-1.5">
          {usage?.isPro ? (
            <div className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
              <Icon name="sparkles" className="w-3 h-3 text-amber-400" /> PRO
            </div>
          ) : (
            <div
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border flex items-center gap-1 ${
                isLow
                  ? "bg-rose-950/60 text-rose-300 border-rose-800/50"
                  : "bg-slate-800/80 text-slate-300 border-slate-700/60"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLow ? "bg-rose-400" : "bg-emerald-400"
                }`}
              />
              <span className="font-mono">
                {remaining}/{max} Free
              </span>
            </div>
          )}

          <button
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            title="Settings & Account"
            onClick={onOpenSettings}
          >
            <Icon name="settings" className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Bottom Bar: Symbol/Timeframe Indicator & Trigger Button */}
      <div className="flex items-center gap-2 pt-0.5">
        {/* Asset/Timeframe Badge */}
        <div className="flex-1 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-xs">
          {isScanning ? (
            <div className="flex items-center gap-2 text-slate-400 text-[11px]">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500" />
              </span>
              <span className="text-cyan-300 font-mono text-[11px] animate-pulse">
                Scanning chart...
              </span>
            </div>
          ) : asset || timeframe ? (
            <>
              <div className="flex items-center gap-1.5 truncate">
                <Icon
                  name="bar-chart-2"
                  className="w-3.5 h-3.5 text-cyan-400 shrink-0"
                />
                <span className="font-semibold text-slate-200 truncate font-mono">
                  {asset || "CHART"}
                </span>
              </div>
              {timeframe && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 ${
                    isSub1h
                      ? "bg-amber-950/80 text-amber-300 border border-amber-800/60 font-semibold"
                      : "bg-slate-800 text-cyan-300"
                  }`}
                >
                  {timeframe}
                </span>
              )}
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
              <Icon name="eye" className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Observing active tab</span>
            </div>
          )}
        </div>

        {/* Primary Analyze Trigger Button */}
        <button
          type="button"
          disabled={isScanning}
          onClick={onAnalyze}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md active:scale-95 ${
            isScanning
              ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed"
              : "bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 shadow-bullish-glow hover:shadow-cyan-glow"
          }`}
        >
          {isScanning ? (
            <>
              <svg
                className="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span>Analyzing...</span>
            </>
          ) : (
            <>
              <Icon name="crosshair" className="w-3.5 h-3.5 text-slate-950" />
              <span>Scan Chart</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};

