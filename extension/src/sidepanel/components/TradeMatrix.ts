/**
 * TradeMatrix Component
 * Displays execution coordinates: Entry Zone, Stop Loss, Target 1, Target 2, Risk:Reward Ratio.
 * Includes one-click copy buttons with visual feedback.
 */
import { renderIcon } from "../../utils/icons";
import type { TradeSetup } from "@alpha/shared";

export interface TradeMatrixProps {
  tradeSetup: TradeSetup;
  asset?: string;
  onShowToast: (msg: string) => void;
}

export function createTradeMatrix(props: TradeMatrixProps): HTMLElement {
  const container = document.createElement("div");
  container.className =
    "glass-panel rounded-xl p-3.5 border border-slate-800 flex flex-col gap-3 animate-fade-in";

  const { entryZone, stopLoss, target1, target2, riskRewardRatio } = props.tradeSetup;

  // Header & Master Copy Action
  const header = document.createElement("div");
  header.className = "flex items-center justify-between";
  header.innerHTML = `
    <div class="flex items-center gap-1.5">
      ${renderIcon("target", "w-3.5 h-3.5 text-cyan-400")}
      <h3 class="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">Execution Matrix</h3>
    </div>
  `;

  const copyAllBtn = document.createElement("button");
  copyAllBtn.type = "button";
  copyAllBtn.className =
    "text-[10px] font-medium text-slate-400 hover:text-cyan-300 px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 flex items-center gap-1 transition-colors";
  copyAllBtn.innerHTML = `${renderIcon("copy", "w-3 h-3")} Copy All`;
  copyAllBtn.onclick = () => {
    const fullSetup = `ALPHA TRADE SETUP (${props.asset || "CHART"})
• Entry Zone: ${entryZone}
• Stop Loss: ${stopLoss}
• Target 1 (TP1): ${target1}
• Target 2 (TP2): ${target2}
• Risk/Reward: ${riskRewardRatio}`;

    navigator.clipboard.writeText(fullSetup).then(() => {
      props.onShowToast("Trade setup copied to clipboard!");
      copyAllBtn.innerHTML = `${renderIcon("check", "w-3 h-3 text-emerald-400")} Copied!`;
      setTimeout(() => {
        copyAllBtn.innerHTML = `${renderIcon("copy", "w-3 h-3")} Copy All`;
      }, 2000);
    });
  };

  header.appendChild(copyAllBtn);
  container.appendChild(header);

  // Matrix Grid
  const grid = document.createElement("div");
  grid.className = "grid grid-cols-2 gap-2";

  function createField(
    label: string,
    value: string,
    colorClass: string,
    isWide = false
  ): HTMLElement {
    const item = document.createElement("div");
    item.className = `bg-slate-950/70 rounded-lg p-2 border border-slate-800/80 flex items-center justify-between group hover:border-slate-700 transition-colors ${
      isWide ? "col-span-2" : ""
    }`;

    item.innerHTML = `
      <div class="flex flex-col truncate pr-1">
        <span class="text-[10px] text-slate-400 uppercase font-mono tracking-wider">${label}</span>
        <span class="text-xs font-mono font-bold ${colorClass} truncate">${value}</span>
      </div>
    `;

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className =
      "opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-all shrink-0";
    copyBtn.title = `Copy ${label}`;
    copyBtn.innerHTML = renderIcon("copy", "w-3 h-3");
    copyBtn.onclick = () => {
      navigator.clipboard.writeText(value).then(() => {
        props.onShowToast(`Copied ${label}: ${value}`);
        copyBtn.innerHTML = renderIcon("check", "w-3 h-3 text-emerald-400");
        setTimeout(() => {
          copyBtn.innerHTML = renderIcon("copy", "w-3 h-3");
        }, 1500);
      });
    };

    item.appendChild(copyBtn);
    return item;
  }

  // 1. Entry Zone
  grid.appendChild(createField("Entry Zone", entryZone, "text-cyan-300", true));

  // 2. Stop Loss (Invalidation)
  grid.appendChild(createField("Stop Loss", stopLoss, "text-rose-400"));

  // 3. Risk-to-Reward Ratio
  grid.appendChild(createField("Risk:Reward", riskRewardRatio, "text-amber-300"));

  // 4. Target 1 (TP1)
  grid.appendChild(createField("Target 1 (TP1)", target1, "text-emerald-400"));

  // 5. Target 2 (TP2)
  grid.appendChild(createField("Target 2 (TP2)", target2, "text-emerald-300"));

  container.appendChild(grid);
  return container;
}
