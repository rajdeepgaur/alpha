/**
 * EmptyState / Fallback Component
 * Renders the friendly "I need a chart..." state when no financial chart is detected,
 * when a timeframe < 1 hour is detected, or when the extension is in its idle initial state.
 */
import { renderIcon } from "../../utils/icons";

export interface EmptyStateProps {
  mode: "idle" | "no-chart" | "error" | "invalid-timeframe";
  errorMessage?: string;
  onScanClick: () => void;
}

export function createEmptyState(props: EmptyStateProps): HTMLElement {
  const container = document.createElement("div");
  container.className =
    "glass-panel rounded-2xl p-5 border border-slate-800 flex flex-col items-center text-center gap-4 animate-fade-in my-auto";

  let iconName: any = "bar-chart-2";
  let title = "Ready to Analyze Chart (Swing Trading)";
  let description =
    "Open any 1h, 4h, or Daily chart on TradingView, Binance, Zerodha, or your preferred broker, then click Scan Current Chart.";
  let badgeColor = "bg-cyan-500/10 text-cyan-400 border-cyan-500/30";
  let badgeLabel = "SWING VISION AI";

  if (props.mode === "no-chart") {
    iconName = "alert-circle";
    title = "I need a chart to assist you with entry position.";
    description =
      "Please navigate to a tab displaying a financial price chart (candlesticks, line, or OHLC bars) and trigger the scan again.";
    badgeColor = "bg-amber-500/10 text-amber-400 border-amber-500/30";
    badgeLabel = "NO CHART";
  } else if (props.mode === "invalid-timeframe") {
    iconName = "clock";
    title = "Higher Timeframe Required for Swing Trading";
    description =
      props.errorMessage ||
      "Alpha strictly analyzes charts for Swing Trading. Timeframes below 1 hour contain excessive intraday noise. Please switch to 1 hour or higher (ideally 4-hour or Daily) and scan again.";
    badgeColor = "bg-amber-500/10 text-amber-400 border-amber-500/30";
    badgeLabel = "TIMEFRAME < 1H";
  } else if (props.mode === "error") {
    iconName = "alert-triangle";
    title = "Analysis Encountered an Issue";
    description =
      props.errorMessage ||
      "Unable to complete analysis. Please verify your connection or check API settings.";
    badgeColor = "bg-rose-500/10 text-rose-400 border-rose-500/30";
    badgeLabel = "ERROR";
  }

  container.innerHTML = `
    <!-- Icon Orb -->
    <div class="relative">
      <div class="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg">
        ${renderIcon(iconName, "w-7 h-7 text-cyan-400")}
      </div>
      <div class="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono border ${badgeColor}">
        ${badgeLabel}
      </div>
    </div>

    <!-- Title & Description -->
    <div class="space-y-1.5">
      <h3 class="text-sm font-bold text-slate-100">${title}</h3>
      <p class="text-xs text-slate-400 leading-relaxed max-w-xs">${description}</p>
    </div>

    ${
      props.mode === "invalid-timeframe"
        ? `<!-- Swing Timeframe Recommendations -->
          <div class="w-full bg-amber-950/30 rounded-xl p-3 border border-amber-800/40 text-left">
            <div class="flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-400 mb-2 font-semibold">
              ${renderIcon("clock", "w-3 h-3 text-amber-400")}
              <span>Recommended Swing Timeframes</span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-[11px] text-amber-200">
              <div class="flex items-center gap-1.5 bg-slate-950/60 p-2 rounded border border-amber-500/20">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span class="font-bold font-mono">4-Hour (4h)</span>
              </div>
              <div class="flex items-center gap-1.5 bg-slate-950/60 p-2 rounded border border-amber-500/20">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span class="font-bold font-mono">Daily (1D)</span>
              </div>
            </div>
          </div>`
        : `<!-- Supported Platforms Grid -->
          <div class="w-full bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 text-left">
            <div class="flex items-center gap-1.5 text-[10px] font-mono uppercase text-slate-400 mb-2">
              ${renderIcon("shield", "w-3 h-3 text-emerald-400")}
              <span>100% Vision Swing Analysis</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
              <div class="flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>TradingView</span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Binance & Bybit</span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Zerodha & Groww</span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Yahoo & Finviz</span>
              </div>
            </div>
          </div>`
    }
  `;

  // Scan Button
  const scanBtn = document.createElement("button");
  scanBtn.type = "button";
  scanBtn.className =
    "w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-bullish-glow transition-all active:scale-98";
  scanBtn.innerHTML = `
    ${renderIcon("crosshair", "w-4 h-4 text-slate-950")}
    <span>Scan Current Chart Tab</span>
  `;
  scanBtn.onclick = props.onScanClick;

  container.appendChild(scanBtn);
  return container;
}
