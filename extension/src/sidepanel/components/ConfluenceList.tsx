/**
 * ConfluenceList Component
 * Displays technical confluences: Trend, Patterns, and Indicators.
 */
import type { FunctionalComponent } from "preact";
import {
  Compass,
  TrendingUp,
  BarChart2,
  Zap,
} from "lucide-preact";
import type { TechnicalConfluences } from "@alpha/shared";

export interface ConfluenceListProps {
  confluences?: TechnicalConfluences;
}

export const ConfluenceList: FunctionalComponent<ConfluenceListProps> = ({
  confluences,
}) => {
  return (
    <div className="glass-panel rounded-xl p-3.5 border border-slate-800 flex flex-col gap-3 animate-fade-in">
      {/* Section Header */}
      <div className="flex items-center gap-1.5">
        <Compass className="w-3.5 h-3.5 text-emerald-400" />
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
          Technical Confluences
        </h3>
      </div>

      {confluences && (
        <div className="space-y-2.5 text-xs">
          {/* 1. Market Trend */}
          {confluences.trend && (
            <div className="bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1">
                <TrendingUp className="w-3 h-3 text-cyan-400" />
                <span>Market Structure</span>
              </div>
              <p className="text-slate-200 font-medium">{confluences.trend}</p>
            </div>
          )}

          {/* 2. Patterns */}
          {confluences.patterns && (
            <div className="bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1">
                <BarChart2 className="w-3 h-3 text-emerald-400" />
                <span>Formations & Patterns</span>
              </div>
              <p className="text-slate-200">{confluences.patterns}</p>
            </div>
          )}

          {/* 3. Indicator Signals */}
          {confluences.indicators && confluences.indicators.length > 0 && (
            <div className="bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1.5">
                <Zap className="w-3 h-3 text-cyan-400" />
                <span>Technical Indicators</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {confluences.indicators.map((ind, idx) => (
                  <span
                    key={idx}
                    className="inline-block px-2 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-cyan-300 font-mono text-[11px]"
                  >
                    {ind}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
