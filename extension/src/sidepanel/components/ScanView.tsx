/**
 * ScanView Component
 * The states of an active scan picked from History before its analysis shows, per the
 * Opening, Open error and No longer available boards. The scan row above already shows
 * the History row's asset, timeframe and date. Retry repeats the same request; Open
 * History opens the drawer.
 */
import type { FunctionalComponent } from "preact";
import { CircleAlert, LoaderCircle, RotateCw, SearchX } from "lucide-preact";

export interface ScanViewProps {
  status: "opening" | "open-error" | "gone";
  onRetry: () => void;
  onOpenHistory: () => void;
}

export const ScanView: FunctionalComponent<ScanViewProps> = ({ status, onRetry, onOpenHistory }) => {
  if (status === "opening") {
    return (
      <div role="status" aria-label="Opening scan" className="flex-1 flex items-center justify-center pb-[60px]">
        <LoaderCircle className="w-6 h-6 text-teal-2 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  if (status === "open-error") {
    return (
      <div role="alert" className="bg-raised border border-red/[0.45] rounded-card p-4 flex flex-col gap-3 animate-fade-in">
        <div className="flex items-center gap-[9px]">
          <CircleAlert className="w-4 h-4 text-red shrink-0" aria-hidden="true" />
          <h2 className="m-0 font-display font-semibold text-15 text-ink">Couldn't open this scan</h2>
        </div>
        <p className="m-0 font-sans text-13 leading-[1.6] text-ink/[0.85]">
          Check your connection and try again. The scan is still saved.
        </p>
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-3.5 rounded-row bg-raised-2 border border-hairline font-sans font-semibold text-12 text-ink flex items-center gap-[7px] hover:border-teal/40"
          >
            <RotateCw className="w-[13px] h-[13px]" aria-hidden="true" />
            Retry
          </button>
          <button
            type="button"
            onClick={onOpenHistory}
            className="h-9 px-3.5 rounded-row bg-transparent font-sans font-semibold text-12 text-muted hover:text-ink"
          >
            Open History
          </button>
        </div>
      </div>
    );
  }

  return (
    <div role="status" className="bg-raised border border-hairline rounded-card p-4 flex flex-col gap-3 animate-fade-in">
      <div className="flex items-center gap-[9px]">
        <SearchX className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
        <h2 className="m-0 font-display font-semibold text-15 text-ink">This scan is no longer available</h2>
      </div>
      <p className="m-0 font-sans text-13 leading-[1.6] text-ink/[0.85]">
        It was deleted, maybe from another browser. It's been removed from your list.
      </p>
      <div className="flex gap-2 flex-wrap">
        <button
          type="button"
          onClick={onOpenHistory}
          className="h-9 px-3.5 rounded-row bg-raised-2 border border-hairline font-sans font-semibold text-12 text-ink hover:border-teal/40"
        >
          Open History
        </button>
      </div>
    </div>
  );
};
