/**
 * TradeMatrix Component
 * Displays execution coordinates: Entry Zone, Stop Loss, Target 1, Target 2, Risk:Reward Ratio.
 * Includes one-click copy buttons with visual feedback.
 */
import { useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { Target, Copy, Check } from "lucide-preact";
import type { TradeSetup } from "@alpha/shared";

export interface TradeMatrixProps {
  tradeSetup: TradeSetup;
  asset?: string;
  onShowToast: (msg: string) => void;
}

export const TradeMatrix: FunctionalComponent<TradeMatrixProps> = ({
  tradeSetup,
  asset,
  onShowToast,
}) => {
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const { entryZone, stopLoss, target1, target2, riskRewardRatio } = tradeSetup;

  const handleCopyAll = () => {
    const fullSetup = `ALPHA TRADE SETUP (${asset || "CHART"})
• Entry Zone: ${entryZone}
• Stop Loss: ${stopLoss}
• Target 1 (TP1): ${target1}
• Target 2 (TP2): ${target2}
• Risk/Reward: ${riskRewardRatio}`;

    navigator.clipboard.writeText(fullSetup).then(() => {
      onShowToast("Trade setup copied to clipboard!");
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    });
  };

  const handleCopyField = (label: string, value: string) => {
    navigator.clipboard.writeText(value).then(() => {
      onShowToast(`Copied ${label}: ${value}`);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1500);
    });
  };

  const renderField = (
    label: string,
    value: string,
    colorClass: string,
    isWide = false
  ) => {
    const isCopied = copiedField === label;

    return (
      <div
        className={`bg-slate-950/70 rounded-lg p-2 border border-slate-800/80 flex items-center justify-between group hover:border-slate-700 transition-colors ${
          isWide ? "col-span-2" : ""
        }`}
      >
        <div className="flex flex-col truncate pr-1">
          <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">
            {label}
          </span>
          <span className={`text-xs font-mono font-bold ${colorClass} truncate`}>
            {value}
          </span>
        </div>
        <button
          type="button"
          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-all shrink-0"
          title={`Copy ${label}`}
          onClick={() => handleCopyField(label, value)}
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

  return (
    <div className="glass-panel rounded-xl p-3.5 border border-slate-800 flex flex-col gap-3 animate-fade-in">
      {/* Header & Master Copy Action */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Target className="w-3.5 h-3.5 text-cyan-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
            Execution Matrix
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

      {/* Matrix Grid */}
      <div className="grid grid-cols-2 gap-2">
        {renderField("Entry Zone", entryZone, "text-cyan-300", true)}
        {renderField("Stop Loss", stopLoss, "text-rose-400")}
        {renderField("Risk:Reward", riskRewardRatio, "text-amber-300")}
        {renderField("Target 1 (TP1)", target1, "text-emerald-400")}
        {renderField("Target 2 (TP2)", target2, "text-emerald-300")}
      </div>

      <p className="text-[11px] text-slate-500 text-center leading-relaxed">
        All the prices are indicative and based on the chart analysis.
      </p>
    </div>
  );
};
