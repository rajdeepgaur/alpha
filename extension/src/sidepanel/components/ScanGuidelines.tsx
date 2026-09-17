/**
 * ScanGuidelines Component
 * Shared list of quick tips for getting accurate scan results — reused by
 * the idle EmptyState (first scan / no cache) and the returning-user chooser
 * (available on demand) so the copy only ever lives in one place.
 */
import type { FunctionalComponent } from "preact";

export const SCAN_GUIDELINES = [
  "Use a 1H timeframe or higher — Alpha rejects anything below 1 hour.",
  "Keep the timeframe label and ticker symbol visible in frame.",
  "Zoom out to show 120+ sessions (~5–6 months on Daily) for accurate analysis.",
  "Switch to Weekly/Monthly timeframes for multi-year charts.",
  "Use 2–4 indicators max — more can add noise, not clarity.",
  "Alpha is purely technical as of now — no fundamentals or news sentiment.",
];

export const ScanGuidelines: FunctionalComponent = () => {
  return (
    <ul className="space-y-1">
      {SCAN_GUIDELINES.map((guideline) => (
        <li
          key={guideline}
          className="flex items-start gap-1.5 text-[10px] text-slate-400 leading-relaxed"
        >
          <span className="mt-[5px] w-1 h-1 rounded-full bg-cyan-500 flex-shrink-0" />
          <span>{guideline}</span>
        </li>
      ))}
    </ul>
  );
};
