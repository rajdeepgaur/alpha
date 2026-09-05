/**
 * Header Component
 * Displays brand, active asset/timeframe badge, analyze button, quota badge, and settings button.
 */
import { renderIcon } from "../../utils/icons";
import type { UsageStatus } from "@alpha/shared";

export interface HeaderProps {
  asset?: string;
  timeframe?: string;
  isScanning: boolean;
  usage: UsageStatus | null;
  onAnalyze: () => void;
  onOpenSettings: () => void;
}

export function createHeader(props: HeaderProps): HTMLElement {
  const container = document.createElement("div");
  container.className =
    "bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-3.5 py-2.5 flex flex-col gap-2 shadow-sm";

  // Top Bar: Logo & Branding + Settings Cog
  const topBar = document.createElement("div");
  topBar.className = "flex items-center justify-between";

  // Logo & Title
  const brand = document.createElement("div");
  brand.className = "flex items-center gap-2";
  brand.innerHTML = `
    <div class="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center shadow-accent-glow p-1">
      <span class="font-bold text-xs text-slate-950 font-mono tracking-tighter">α</span>
    </div>
    <div>
      <div class="flex items-center gap-1.5">
        <h1 class="text-sm font-bold tracking-tight text-white">Alpha</h1>
        <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-800/50 font-mono font-medium">SWING AI</span>
      </div>
      <p class="text-[10px] text-slate-400">Swing Trading Analyst (≥ 1H)</p>
    </div>
  `;

  // Right Actions: Quota & Settings
  const rightActions = document.createElement("div");
  rightActions.className = "flex items-center gap-1.5";

  // Quota Badge
  const quotaBadge = document.createElement("div");
  if (props.usage?.isPro) {
    quotaBadge.className =
      "px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1";
    quotaBadge.innerHTML = `${renderIcon("sparkles", "w-3 h-3 text-amber-400")} PRO`;
  } else {
    const remaining = props.usage?.scansRemaining ?? 2;
    const max = props.usage?.maxDailyScans ?? 2;
    const isLow = remaining <= 0;
    quotaBadge.className = `px-2 py-0.5 rounded-full text-[10px] font-medium border flex items-center gap-1 ${
      isLow
        ? "bg-rose-950/60 text-rose-300 border-rose-800/50"
        : "bg-slate-800/80 text-slate-300 border-slate-700/60"
    }`;
    quotaBadge.innerHTML = `
      <span class="w-1.5 h-1.5 rounded-full ${isLow ? "bg-rose-400" : "bg-emerald-400"}"></span>
      <span class="font-mono">${remaining}/${max} Free</span>
    `;
  }
  rightActions.appendChild(quotaBadge);

  // Settings Button
  const settingsBtn = document.createElement("button");
  settingsBtn.type = "button";
  settingsBtn.className =
    "p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors";
  settingsBtn.title = "Settings & Account";
  settingsBtn.innerHTML = renderIcon("settings", "w-4 h-4 text-slate-400");
  settingsBtn.onclick = props.onOpenSettings;
  rightActions.appendChild(settingsBtn);

  topBar.appendChild(brand);
  topBar.appendChild(rightActions);
  container.appendChild(topBar);

  // Bottom Bar: Symbol/Timeframe Indicator & Trigger Button
  const bottomBar = document.createElement("div");
  bottomBar.className = "flex items-center gap-2 pt-0.5";

  // Asset/Timeframe Badge
  const symbolBadge = document.createElement("div");
  symbolBadge.className =
    "flex-1 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-xs";
  
  if (props.isScanning) {
    symbolBadge.innerHTML = `
      <div class="flex items-center gap-2 text-slate-400 text-[11px]">
        <span class="relative flex h-2 w-2 shrink-0">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
        </span>
        <span class="text-cyan-300 font-mono text-[11px] animate-pulse">Scanning chart...</span>
      </div>
    `;
  } else if (props.asset || props.timeframe) {
    const isSub1h = props.timeframe && ["1m", "3m", "5m", "15m", "30m", "45m"].includes(props.timeframe.toLowerCase());
    symbolBadge.innerHTML = `
      <div class="flex items-center gap-1.5 truncate">
        ${renderIcon("bar-chart-2", "w-3.5 h-3.5 text-cyan-400 shrink-0")}
        <span class="font-semibold text-slate-200 truncate font-mono">${props.asset || "CHART"}</span>
      </div>
      ${
        props.timeframe
          ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 ${
              isSub1h
                ? "bg-amber-950/80 text-amber-300 border border-amber-800/60 font-semibold"
                : "bg-slate-800 text-cyan-300"
            }">${props.timeframe}</span>`
          : ""
      }
    `;
  } else {
    symbolBadge.innerHTML = `
      <div class="flex items-center gap-1.5 text-slate-400 text-[11px]">
        ${renderIcon("eye", "w-3.5 h-3.5 text-slate-500 shrink-0")}
        <span>Observing active tab</span>
      </div>
    `;
  }

  // Primary Analyze Trigger Button
  const analyzeBtn = document.createElement("button");
  analyzeBtn.type = "button";
  analyzeBtn.disabled = props.isScanning;
  analyzeBtn.className = `px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md active:scale-95 ${
    props.isScanning
      ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed"
      : "bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 shadow-bullish-glow hover:shadow-cyan-glow"
  }`;

  if (props.isScanning) {
    analyzeBtn.innerHTML = `
      <svg class="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
      <span>Analyzing...</span>
    `;
  } else {
    analyzeBtn.innerHTML = `
      ${renderIcon("crosshair", "w-3.5 h-3.5 text-slate-950")}
      <span>Scan Chart</span>
    `;
  }

  analyzeBtn.onclick = props.onAnalyze;

  bottomBar.appendChild(symbolBadge);
  bottomBar.appendChild(analyzeBtn);

  container.appendChild(topBar);
  container.appendChild(bottomBar);

  return container;
}
