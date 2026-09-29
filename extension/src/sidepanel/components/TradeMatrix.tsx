/**
 * TradeMatrix Component
 * "Scenario Matrix" — rows: Confirmation Trigger (unconfirmed states only) -> Key Levels ->
 * Invalidation, grouped per scenario. Confirmed BULLISH/BEARISH shows only its matching
 * scenario (single-sided); WATCH/NEUTRAL shows both (dual-sided). Invalidation stays neutral
 * ink like the other rows — it is not colored red, that was a deliberate fix in the redesign.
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

  const formatScenario = (label: string, scenario: Scenario) => {
    const lines = [`${label} SCENARIO`];
    if (scenario.confirmationTrigger) lines.push(`• Confirmation: ${scenario.confirmationTrigger}`);
    lines.push(`• Key Levels: ${scenario.keyLevelsToWatch}`);
    lines.push(`• Invalidation: ${scenario.invalidationLevel}`);
    return lines.join("\n");
  };

  const handleCopyAll = () => {
    const sections: string[] = [];
    if (bullishScenario) sections.push(formatScenario("BULLISH", bullishScenario));
    if (bearishScenario) sections.push(formatScenario("BEARISH", bearishScenario));

    const fullSetup = `ALPHA SCENARIO MATRIX (${asset || "CHART"})\n\n${sections.join("\n\n")}`;

    navigator.clipboard.writeText(fullSetup).then(() => {
      onShowToast("Scenario matrix copied to clipboard!");
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    });
  };

  const renderRow = (label: string, value: string, emphasize: boolean) => (
    <div className="bg-ground px-[13px] py-[11px]">
      <div className="font-mono text-10 uppercase tracking-wide text-muted mb-[5px]">{label}</div>
      <div className={`font-mono text-13 text-ink leading-[1.5] ${emphasize ? "font-semibold" : "font-medium"}`}>
        {value}
      </div>
    </div>
  );

  const renderScenario = (label: string, scenario: Scenario, Icon: LucideIcon, colorClass: string) => (
    <div className="flex flex-col gap-2">
      <div className={`flex items-center gap-1.5 font-sans font-bold text-12 tracking-wide uppercase ${colorClass}`}>
        <Icon className="w-3 h-3" />
        {label}
      </div>
      <div className="flex flex-col gap-px bg-hairline border border-hairline rounded-row overflow-hidden">
        {scenario.confirmationTrigger && renderRow("Confirmation", scenario.confirmationTrigger, false)}
        {renderRow("Key Levels", scenario.keyLevelsToWatch, false)}
        {renderRow("Invalidation", scenario.invalidationLevel, true)}
      </div>
    </div>
  );

  return (
    <div className="rounded-card bg-raised border border-hairline p-4 flex flex-col gap-3.5 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-[7px] font-mono text-11 tracking-wide uppercase text-teal-2">
          <Target className="w-[13px] h-[13px]" />
          Scenario Matrix
        </div>

        <button
          type="button"
          className="flex items-center gap-[5px] px-[9px] py-[5px] rounded-chip bg-raised-2 border border-hairline font-sans font-semibold text-11 text-muted hover:text-ink transition-colors"
          onClick={handleCopyAll}
        >
          {copiedAll ? <Check className="w-[11px] h-[11px] text-teal-2" /> : <Copy className="w-[11px] h-[11px]" />}
          <span>{copiedAll ? "Copied!" : "Copy All"}</span>
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {bullishScenario && renderScenario("Bullish Bias", bullishScenario, TrendingUp, "text-teal-2")}
        {bearishScenario && renderScenario("Bearish Bias", bearishScenario, TrendingDown, "text-red")}
      </div>

      <p className="font-sans italic text-11 text-muted text-center">
        All the prices are indicative and based on the chart analysis.
      </p>
    </div>
  );
};
