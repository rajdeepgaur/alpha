/**
 * ConfluenceList Component
 * Displays technical confluences: Trend, Key Levels, Patterns, Indicators, and Invalidation Criteria.
 */
import type { FunctionalComponent } from "preact";
import { Icon } from "./Icon";
import type { TechnicalConfluences } from "@alpha/shared";

export interface ConfluenceListProps {
  confluences?: TechnicalConfluences;
  invalidationCriteria?: string;
}

export const ConfluenceList: FunctionalComponent<ConfluenceListProps> = ({
  confluences,
  invalidationCriteria,
}) => {
  return (
    <div className="glass-panel rounded-xl p-3.5 border border-slate-800 flex flex-col gap-3 animate-fade-in">
      {/* Section Header */}
      <div className="flex items-center gap-1.5">
        <Icon name="compass" className="w-3.5 h-3.5 text-emerald-400" />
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
                <Icon name="trending-up" className="w-3 h-3 text-cyan-400" />
                <span>Market Structure</span>
              </div>
              <p className="text-slate-200 font-medium">{confluences.trend}</p>
            </div>
          )}

          {/* 2. Key S/R Levels */}
          {confluences.keyLevels && (
            <div className="bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1">
                <Icon name="activity" className="w-3 h-3 text-amber-400" />
                <span>Key Pivot Levels</span>
              </div>
              <p className="text-slate-200 font-mono font-medium">
                {confluences.keyLevels}
              </p>
            </div>
          )}

          {/* 3. Patterns */}
          {confluences.patterns && (
            <div className="bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1">
                <Icon name="bar-chart-2" className="w-3 h-3 text-emerald-400" />
                <span>Formations & Patterns</span>
              </div>
              <p className="text-slate-200">{confluences.patterns}</p>
            </div>
          )}

          {/* 4. Indicator Signals */}
          {confluences.indicators && confluences.indicators.length > 0 && (
            <div className="bg-slate-950/60 rounded-lg p-2.5 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono uppercase mb-1.5">
                <Icon name="zap" className="w-3 h-3 text-cyan-400" />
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

      {/* 5. Invalidation Criteria Box */}
      {invalidationCriteria && (
        <div className="bg-rose-950/30 border border-rose-800/40 rounded-lg p-2.5 text-xs text-rose-200/90 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 font-bold font-mono text-[10px] text-rose-400 uppercase tracking-wider">
            <Icon name="alert-circle" className="w-3 h-3 text-rose-400" />
            <span>Setup Invalidation Rule</span>
          </div>
          <p className="leading-relaxed text-[11px] text-rose-300/90">
            {invalidationCriteria}
          </p>
        </div>
      )}
    </div>
  );
};

