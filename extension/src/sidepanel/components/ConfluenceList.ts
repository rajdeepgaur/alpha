/**
 * ConfluenceList Component
 * Displays technical confluences: Trend, Key Levels, Patterns, Indicators, and Invalidation Criteria.
 */
import { renderIcon } from "../../utils/icons";
import type { TechnicalConfluences } from "@alpha/shared";

export interface ConfluenceListProps {
  confluences?: TechnicalConfluences;
  invalidationCriteria?: string;
}

export function createConfluenceList(props: ConfluenceListProps): HTMLElement {
  const container = document.createElement("div");
  container.className =
    "glass-panel rounded-xl p-3.5 border border-slate-800 flex flex-col gap-3 animate-fade-in";

  // Section Header
  const header = document.createElement("div");
  header.className = "flex items-center gap-1.5";
  header.innerHTML = `
    ${renderIcon("compass", "w-3.5 h-3.5 text-emerald-400")}
    <h3 class="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">Technical Confluences</h3>
  `;
  container.appendChild(header);

  const { confluences, invalidationCriteria } = props;

  if (confluences) {
    const list = document.createElement("div");
    list.className = "space-y-2.5 text-xs";

    // 1. Market Trend
    if (confluences.trend) {
      const trendItem = document.createElement("div");
      trendItem.className = "bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80";
      trendItem.innerHTML = `
        <div class="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1">
          ${renderIcon("trending-up", "w-3 h-3 text-cyan-400")}
          <span>Market Structure</span>
        </div>
        <p class="text-slate-200 font-medium">${confluences.trend}</p>
      `;
      list.appendChild(trendItem);
    }

    // 2. Key S/R Levels
    if (confluences.keyLevels) {
      const levelsItem = document.createElement("div");
      levelsItem.className = "bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80";
      levelsItem.innerHTML = `
        <div class="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1">
          ${renderIcon("activity", "w-3 h-3 text-amber-400")}
          <span>Key Pivot Levels</span>
        </div>
        <p class="text-slate-200 font-mono font-medium">${confluences.keyLevels}</p>
      `;
      list.appendChild(levelsItem);
    }

    // 3. Patterns
    if (confluences.patterns) {
      const patternItem = document.createElement("div");
      patternItem.className = "bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80";
      patternItem.innerHTML = `
        <div class="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1">
          ${renderIcon("bar-chart-2", "w-3 h-3 text-emerald-400")}
          <span>Formations & Patterns</span>
        </div>
        <p class="text-slate-200">${confluences.patterns}</p>
      `;
      list.appendChild(patternItem);
    }

    // 4. Indicator Signals
    if (confluences.indicators && confluences.indicators.length > 0) {
      const indicatorsItem = document.createElement("div");
      indicatorsItem.className = "bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80";
      const tags = confluences.indicators
        .map(
          (ind) =>
            `<span class="inline-block px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-cyan-300 font-mono text-[11px]">${ind}</span>`
        )
        .join(" ");

      indicatorsItem.innerHTML = `
        <div class="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1.5">
          ${renderIcon("zap", "w-3 h-3 text-cyan-400")}
          <span>Technical Indicators</span>
        </div>
        <div class="flex flex-wrap gap-1.5">${tags}</div>
      `;
      list.appendChild(indicatorsItem);
    }

    container.appendChild(list);
  }

  // 5. Invalidation Criteria Box
  if (invalidationCriteria) {
    const invalidationBox = document.createElement("div");
    invalidationBox.className =
      "bg-rose-950/30 border border-rose-800/40 rounded-lg p-2.5 text-xs text-rose-200/90 flex flex-col gap-1";
    invalidationBox.innerHTML = `
      <div class="flex items-center gap-1.5 font-bold font-mono text-[10px] text-rose-400 uppercase tracking-wider">
        ${renderIcon("alert-circle", "w-3 h-3 text-rose-400")}
        <span>Setup Invalidation Rule</span>
      </div>
      <p class="leading-relaxed text-[11px] text-rose-300/90">${invalidationCriteria}</p>
    `;
    container.appendChild(invalidationBox);
  }

  return container;
}
