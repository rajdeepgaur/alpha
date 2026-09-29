/**
 * ConfluenceList Component
 * "Technical Confluences" — Market Structure / Formations & Patterns / Technical Indicators,
 * all inside one hairline-bordered grid (same visual weight as the Scenario Matrix above it).
 * Indicator items are neutral-toned boxes, never tinted to the verdict color.
 */
import type { FunctionalComponent } from "preact";
import { Compass } from "lucide-preact";
import type { TechnicalConfluences } from "@alpha/shared";

export interface ConfluenceListProps {
  confluences?: TechnicalConfluences;
}

export const ConfluenceList: FunctionalComponent<ConfluenceListProps> = ({ confluences }) => {
  if (!confluences) return null;

  return (
    <div className="rounded-card bg-raised border border-hairline p-4 animate-fade-in">
      <div className="flex items-center gap-[7px] font-mono text-11 tracking-wide uppercase text-teal-2 mb-3.5">
        <Compass className="w-[13px] h-[13px]" />
        Technical Confluences
      </div>

      <div className="flex flex-col gap-px bg-hairline border border-hairline rounded-row overflow-hidden">
        {confluences.trend && (
          <div className="bg-ground px-[13px] py-[11px]">
            <div className="font-mono text-10 uppercase tracking-wide text-muted mb-[5px]">Market Structure</div>
            <div className="font-sans text-13 leading-[1.6] text-ink/80">{confluences.trend}</div>
          </div>
        )}

        {confluences.patterns && (
          <div className="bg-ground px-[13px] py-[11px]">
            <div className="font-mono text-10 uppercase tracking-wide text-muted mb-[5px]">
              Formations &amp; Patterns
            </div>
            <div className="font-sans text-13 leading-[1.6] text-ink/80">{confluences.patterns}</div>
          </div>
        )}

        {confluences.indicators && confluences.indicators.length > 0 && (
          <div className="bg-ground px-[13px] py-[11px]">
            <div className="font-mono text-10 uppercase tracking-wide text-muted mb-[7px]">
              Technical Indicators
            </div>
            <div className="flex flex-col gap-1.5">
              {confluences.indicators.map((ind, idx) => (
                <div
                  key={idx}
                  className="bg-raised-2 border border-hairline rounded-chip px-[11px] py-[9px] font-sans text-12 leading-[1.55] text-ink/80"
                >
                  {ind}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
