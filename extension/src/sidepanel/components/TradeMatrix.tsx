/**
 * TradeMatrix Component
 * Displays the scenario matrix: invalidation level and key levels to watch, plus a
 * confirmation trigger when one is meaningful (WATCH/NEUTRAL show both bullish and
 * bearish scenarios; BULLISH/BEARISH show only the matching, already-confirmed side).
 * Includes one-click copy buttons with visual feedback.
 */
import { useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { Target, Copy, Check, TrendingUp, TrendingDown, type LucideIcon } from "lucide-preact";
import type { Scenario } from "@alpha/shared";

export interface TradeMatrixProps {
  bullishScenario?: Scenario;
  bearishScenario?: Scenario;
  asset?: string;
  onShowToast: (msg: string) => void;
}

export const TradeMatrix: FunctionalComponent<TradeMatrixProps> = ({
  bullishScenario,
  bearishScenario,
  asset,
  onShowToast,
}) => {
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const formatScenario = (label: string, scenario: Scenario) => {
    const lines = [`${label} SCENARIO`];
    if (scenario.confirmationTrigger) lines.push(`• Confirmation Trigger: ${scenario.confirmationTrigger}`);
    lines.push(`• Key Levels to Watch: ${scenario.keyLevelsToWatch}`);
    lines.push(`• Invalidation Level: ${scenario.invalidationLevel}`);
    return lines.join("\n");
  };

  const handleCopyAll = () => {
    const sections: string[] = [];
    if (bullishScenario) {
      sections.push(formatScenario("BULLISH", bullishScenario));
    }
    if (bearishScenario) {
      sections.push(formatScenario("BEARISH", bearishScenario));
    }

    const fullSetup = `ALPHA SCENARIO MATRIX (${asset || "CHART"})\n\n${sections.join("\n\n")}`;

    navigator.clipboard.writeText(fullSetup).then(() => {
      onShowToast("Scenario matrix copied to clipboard!");
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    });
  };

  const handleCopyField = (id: string, value: string) => {
    navigator.clipboard.writeText(value).then(() => {
      onShowToast(`Copied ${id}: ${value}`);
      setCopiedField(id);
      setTimeout(() => setCopiedField(null), 1500);
    });
  };

  const renderField = (id: string, displayLabel: string, value: string, colorClass: string) => {
    const isCopied = copiedField === id;

    return (
      <div className="bg-slate-950/70 rounded-lg p-2 border border-slate-800/80 flex items-start justify-between gap-2 group hover:border-slate-700 transition-colors">
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">
            {displayLabel}
          </span>
          <span className={`text-xs font-mono font-bold ${colorClass} break-words`}>
            {value}
          </span>
        </div>
        <button
          type="button"
          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-all shrink-0"
          title={`Copy ${displayLabel}`}
          onClick={() => handleCopyField(id, value)}
        >
          {isCopied ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <Copy className="w-3 h-3" />
          )}
        </button>
      </div>
    );
  };

  const renderScenario = (
    label: string,
    scenario: Scenario,
    Icon: LucideIcon,
    colorClass: string
  ) => {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <Icon className={`w-3.5 h-3.5 ${colorClass}`} />
          <h4 className={`text-[11px] font-bold uppercase tracking-wider font-mono ${colorClass}`}>
            {label}
          </h4>
        </div>
        <div className="flex flex-col gap-1.5">
          {scenario.confirmationTrigger &&
            renderField(`${label} Confirmation`, "Confirmation", scenario.confirmationTrigger, "text-cyan-300")}
          {renderField(`${label} Key Levels`, "Key Levels", scenario.keyLevelsToWatch, "text-amber-300")}
          {renderField(`${label} Invalidation`, "Invalidation", scenario.invalidationLevel, "text-rose-400")}
        </div>
      </div>
    );
  };

  return (
    <div className="glass-panel rounded-xl p-3.5 border border-slate-800 flex flex-col gap-3 animate-fade-in">
      {/* Header & Master Copy Action */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Target className="w-3.5 h-3.5 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
            Scenario Matrix
          </h3>
        </div>

        <button
          type="button"
          className="text-[10px] font-medium text-slate-400 hover:text-cyan-300 px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 flex items-center gap-1 transition-colors"
          onClick={handleCopyAll}
        >
          {copiedAll ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <Copy className="w-3 h-3" />
          )}
          <span>{copiedAll ? "Copied!" : "Copy All"}</span>
        </button>
      </div>

      {/* Scenarios */}
      <div className="flex flex-col gap-3">
        {bullishScenario &&
          renderScenario("Bullish Bias", bullishScenario, TrendingUp, "text-emerald-400")}
        {bearishScenario &&
          renderScenario("Bearish Bias", bearishScenario, TrendingDown, "text-rose-400")}
      </div>

      <p className="text-[11px] text-slate-500 text-center leading-relaxed">
        All the prices are indicative and based on the chart analysis.
      </p>
    </div>
  );
};
