/**
 * HistoryList Component
 * The History drawer: a modal dialog over the whole side panel with the user's saved
 * scans, newest first, grouped Today / Yesterday / Earlier, per the M7 drawer boards
 * (Opening, List, First load, Load error, Empty, Loading more, End of list, Delete
 * confirm, Deleting, Delete failed). The whole row opens the scan; the bin is its own
 * button and asks first. The active scan's row is marked "Open now" and keeps its place.
 * It slides in from the right (no slide with reduced motion); focus moves to Close,
 * and Esc closes it unless the delete dialog is open.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import {
  CircleAlert,
  History,
  LoaderCircle,
  MessageSquare,
  RotateCw,
  Scan,
  Trash2,
  X,
} from "lucide-preact";
import type { ScanSummary, Verdict } from "@alpha/shared";
import type { DeleteResult, HistoryStatus } from "../hooks/useAlphaState";
import { daysAgo, formatScanDate, formatScanTime } from "./VerdictCard";

/**
 * Verdict pill colours, matching VerdictCard's badges so a scan reads the same in
 * the list and when opened: confirmed verdicts tinted, unconfirmed ones outlined.
 */
const VERDICT_PILL: Record<Verdict, string> = {
  BULLISH: "text-teal-2 bg-teal/[0.14] border-transparent",
  BEARISH: "text-red bg-red/[0.14] border-transparent",
  WATCH: "text-teal-2 bg-transparent border-teal",
  NEUTRAL: "text-amber bg-transparent border-amber",
  INVALID_TIMEFRAME: "text-amber bg-transparent border-amber",
  NO_CHART: "text-muted bg-raised-2 border-hairline",
};

export const VerdictPill: FunctionalComponent<{ verdict: Verdict }> = ({ verdict }) => (
  <span
    className={`font-sans font-bold text-10 tracking-[0.04em] px-[7px] py-[2px] rounded-[5px] border ${VERDICT_PILL[verdict]}`}
  >
    {verdict === "INVALID_TIMEFRAME" ? "TIMEFRAME < 1H" : verdict}
  </span>
);

/** How a scan is named to the user: "HDFCBANK 1D". */
export function scanLabel(scan: Pick<ScanSummary, "asset" | "timeframe">): string {
  return `${scan.asset || "Unknown asset"} ${scan.timeframe || "Unknown timeframe"}`;
}

type Group = { label: string; items: ScanSummary[] };

/** Splits the newest-first list into Today, Yesterday and Earlier. */
function groupByDay(items: ScanSummary[]): Group[] {
  const groups: Group[] = [];
  for (const item of items) {
    const ago = daysAgo(new Date(item.createdAt));
    const label = ago <= 0 ? "Today" : ago === 1 ? "Yesterday" : "Earlier";
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

const messagesLabel = (count: number) => `${count} ${count === 1 ? "message" : "messages"}`;

/** The slide in and out; matches duration-200 below. */
export const DRAWER_SLIDE_MS = 200;

export interface HistoryDrawerProps extends HistoryListProps {
  /** False while it slides out; App unmounts it after DRAWER_SLIDE_MS. */
  open: boolean;
  onClose: () => void;
}

/**
 * The drawer shell: the dialog, its header with Close, and the slide in and out.
 * What is under it is made inert by App while it's open, so it can't be focused or clicked.
 */
export const HistoryDrawer: FunctionalComponent<HistoryDrawerProps> = ({ open, onClose, ...listProps }) => {
  const [entered, setEntered] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Start off-screen, then slide in on the next frame.
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Also when reopened during its slide-out, while it's still mounted.
  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  // The delete dialog stops its own Esc, so this one never closes the drawer under it.
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-40 bg-ground/50 transition-opacity duration-200 motion-reduce:transition-none ${
        open ? "" : "opacity-0 pointer-events-none"
      }`}
      onKeyDown={handleKeyDown}
      inert={!open}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="History"
        tabIndex={-1}
        className={`absolute inset-0 bg-ground flex flex-col outline-none transition-transform duration-200 ease-out motion-reduce:transition-none ${
          entered && open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center gap-2.5 py-3 pr-3 pl-4 border-b border-hairline shrink-0">
          <h1 className="m-0 font-display font-semibold text-15 text-ink">History</h1>
          <span className="ml-auto font-mono text-11 text-muted">Newest first</span>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close history"
            title="Close"
            onClick={onClose}
            className="w-[30px] h-[30px] rounded-[7px] bg-transparent hover:bg-raised-2 flex items-center justify-center p-0 shrink-0"
          >
            <X className="w-4 h-4 text-ink" aria-hidden="true" />
          </button>
        </div>
        <HistoryList {...listProps} onDeleted={() => dialogRef.current?.focus()} />
      </div>
    </div>
  );
};

export interface HistoryListProps {
  items: ScanSummary[];
  status: HistoryStatus;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreFailed: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => Promise<DeleteResult>;
  /** The empty state's "Scan this chart": closes the drawer and starts the scan. */
  onScan: () => void;
  /** The active scan's id: its row is marked "Open now". */
  activeId: string | null;
  /** A scan is running: "Scan this chart" shows disabled. */
  isScanRunning: boolean;
  /** After a delete closes its dialog, focus goes back into the drawer. */
  onDeleted?: () => void;
}

export const HistoryList: FunctionalComponent<HistoryListProps> = ({
  items,
  status,
  hasMore,
  isLoadingMore,
  loadMoreFailed,
  onRetry,
  onLoadMore,
  onOpen,
  onDelete,
  onScan,
  activeId,
  isScanRunning,
  onDeleted,
}) => {
  const [confirming, setConfirming] = useState<ScanSummary | null>(null);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      {status === "loading" && <HistorySkeleton />}

      {status === "error" && (
        <div className="p-4 animate-fade-in">
          <div
            role="alert"
            className="bg-raised border border-red/[0.45] rounded-card p-4 flex flex-col gap-3"
          >
            <div className="flex items-center gap-[9px]">
              <CircleAlert className="w-4 h-4 text-red shrink-0" aria-hidden="true" />
              <h2 className="m-0 font-display font-semibold text-15 text-ink">Couldn't load your history</h2>
            </div>
            <p className="m-0 font-sans text-13 leading-[1.6] text-ink/[0.85]">
              Check your connection and try again. Your saved scans are not affected.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="self-start flex items-center gap-[7px] h-9 px-3.5 rounded-row bg-raised-2 border border-hairline font-sans font-semibold text-12 text-ink hover:border-teal/40"
            >
              <RotateCw className="w-[13px] h-[13px]" aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      )}

      {status === "loaded" && items.length === 0 && !hasMore && (
        <div className="min-h-full flex flex-col items-center justify-center text-center gap-3.5 px-9 pt-8 pb-20 animate-fade-in">
          <span className="w-12 h-12 rounded-card bg-raised border border-hairline flex items-center justify-center">
            <History className="w-5 h-5 text-muted" aria-hidden="true" />
          </span>
          <h2 className="m-0 font-display font-semibold text-17 text-ink">No scans yet</h2>
          <p className="m-0 font-sans text-13 leading-[1.6] text-muted">
            Each chart you scan is saved here with its follow-up chat, so you can pick it up later.
          </p>
          <button
            type="button"
            onClick={onScan}
            disabled={isScanRunning}
            className={`mt-1.5 flex items-center gap-[7px] h-[38px] px-4 rounded-row font-sans font-bold text-13 ${
              isScanRunning
                ? "bg-raised-2 border border-hairline text-muted cursor-not-allowed"
                : "bg-teal text-ground"
            }`}
          >
            <Scan className="w-3.5 h-3.5" aria-hidden="true" />
            Scan this chart
          </button>
        </div>
      )}

      {status === "loaded" && items.length > 0 && (
        <div className="flex flex-col px-2 pt-1 pb-4 animate-fade-in">
          {groupByDay(items).map((group, index) => (
            <section key={group.label} aria-label={group.label} className="flex flex-col">
              <h2
                className={`m-0 font-mono font-normal text-10 tracking-[0.08em] uppercase text-muted px-2 pb-1.5 ${
                  index === 0 ? "pt-3" : "pt-4"
                }`}
              >
                {group.label}
              </h2>
              {group.items.map((scan) => (
                <HistoryRow
                  key={scan.id}
                  scan={scan}
                  isActive={scan.id === activeId}
                  isConfirming={confirming?.id === scan.id}
                  onOpen={() => onOpen(scan.id)}
                  onDelete={() => setConfirming(scan)}
                />
              ))}
            </section>
          ))}

          {hasMore ? (
            <div className="pt-4 px-2 flex flex-col items-stretch gap-2">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={isLoadingMore}
                aria-busy={isLoadingMore}
                className={`h-10 rounded-row bg-raised-2 border border-hairline font-sans font-semibold text-12 flex items-center justify-center gap-2 ${
                  isLoadingMore ? "text-muted cursor-default" : "text-ink hover:border-teal/40"
                }`}
              >
                {isLoadingMore && <LoaderCircle className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                {isLoadingMore ? "Loading more" : "Load more"}
              </button>
              {loadMoreFailed && !isLoadingMore && (
                <p role="alert" className="m-0 text-center font-sans text-12 text-amber">
                  Couldn't load more. Try again.
                </p>
              )}
            </div>
          ) : (
            <p className="m-0 pt-5 pb-1 px-2 text-center font-mono text-11 text-muted">That's all your scans</p>
          )}
        </div>
      )}

      {confirming && (
        <DeleteDialog
          scan={confirming}
          onDelete={onDelete}
          onClose={() => setConfirming(null)}
          onDeleted={onDeleted}
        />
      )}
    </div>
  );
};

const HistoryRow: FunctionalComponent<{
  scan: ScanSummary;
  isActive: boolean;
  isConfirming: boolean;
  onOpen: () => void;
  onDelete: () => void;
}> = ({ scan, isActive, isConfirming, onOpen, onDelete }) => {
  const isEarlier = daysAgo(new Date(scan.createdAt)) > 1;

  return (
    <div
      className={`flex items-center gap-0.5 ${
        isActive ? "rounded-row bg-teal/[0.12] ring-1 ring-inset ring-teal-2/[0.45]" : "border-b border-hairline"
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-current={isActive ? "true" : undefined}
        className={`flex-1 min-w-0 flex flex-col gap-[7px] text-left rounded-row px-2 py-[11px] ${
          isActive ? "bg-transparent" : `hover:bg-raised ${isConfirming ? "bg-raised" : "bg-transparent"}`
        }`}
      >
        <span className="flex items-center gap-[7px] min-w-0">
          {scan.asset ? (
            <span className="font-mono font-semibold text-13 text-ink truncate">{scan.asset}</span>
          ) : (
            <span className="font-sans italic font-semibold text-13 text-muted">Unknown asset</span>
          )}
          {scan.timeframe ? (
            <span className="font-mono text-11 text-muted bg-raised-2 px-1.5 py-0.5 rounded-[5px] shrink-0">
              {scan.timeframe}
            </span>
          ) : (
            <span className="font-sans italic text-11 text-muted border border-dashed border-ink/[0.22] px-1.5 py-px rounded-[5px] shrink-0">
              Unknown timeframe
            </span>
          )}
          {isActive && (
            <span className="ml-auto font-mono font-medium text-11 text-teal-2 shrink-0">Open now</span>
          )}
        </span>
        <span className="flex items-center gap-2.5 font-mono text-11 text-muted">
          <VerdictPill verdict={scan.verdict} />
          <span>{isEarlier ? formatScanDate(scan.createdAt) : formatScanTime(scan.createdAt)}</span>
          <span className="inline-flex items-center gap-1" aria-label={messagesLabel(scan.messageCount)}>
            <MessageSquare className="w-[11px] h-[11px]" aria-hidden="true" />
            {scan.messageCount}
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`Delete ${scanLabel(scan)} scan`}
        onClick={onDelete}
        className="w-[34px] h-[34px] rounded-[7px] bg-transparent hover:bg-red/[0.12] flex items-center justify-center p-0 shrink-0"
      >
        <Trash2 className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
      </button>
    </div>
  );
};

/** Five skeleton rows on first open (Loading board). */
const HistorySkeleton: FunctionalComponent = () => {
  const widths = [84, 70, 96, 60, 80];
  return (
    <div role="status" aria-label="Loading your scans" className="p-4 flex flex-col">
      <div className="bg-raised-2 rounded-[5px] w-12 h-[9px] mt-0.5 mb-3 animate-pulse" />
      {widths.map((w) => (
        <div key={w} className="flex flex-col gap-[9px] py-3 border-b border-hairline">
          <div className="flex gap-[7px]">
            <div className="bg-raised-2 rounded-[5px] h-[15px] animate-pulse" style={{ width: `${w}px` }} />
            <div className="bg-raised-2 rounded-[5px] h-[15px] w-[26px] animate-pulse" />
          </div>
          <div className="flex gap-2.5">
            <div className="bg-raised-2 rounded-[5px] h-[13px] w-[58px] animate-pulse" />
            <div className="bg-raised-2 rounded-[5px] h-[13px] w-9 animate-pulse" />
            <div className="bg-raised-2 rounded-[5px] h-[13px] w-[22px] animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Delete confirm, Deleting and Delete failed boards. Both buttons are disabled while
 * the delete runs; a 204 or 404 closes the dialog (the list drops the row); any other
 * failure keeps it open with an error and "Try again". Esc or Cancel closes it. Focus
 * starts on Cancel, or on Try again after a failure, and returns to the bin on cancel.
 */
const DeleteDialog: FunctionalComponent<{
  scan: ScanSummary;
  onDelete: (id: string) => Promise<DeleteResult>;
  onClose: () => void;
  onDeleted?: () => void;
}> = ({ scan, onDelete, onClose, onDeleted }) => {
  const [state, setState] = useState<"confirm" | "deleting" | "failed">("confirm");
  const cancelRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);
  const isDeleting = state === "deleting";

  useEffect(() => {
    openerRef.current = document.activeElement;
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    if (state === "failed") retryRef.current?.focus();
  }, [state]);

  const close = (returnFocus: boolean) => {
    if (returnFocus && openerRef.current instanceof HTMLElement) openerRef.current.focus();
    onClose();
  };

  const confirm = async () => {
    setState("deleting");
    const result = await onDelete(scan.id);
    if (result === "failed") {
      setState("failed");
      return;
    }
    close(false);
    // The bin that opened the dialog went with its row.
    if (result === "deleted") onDeleted?.();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (!isDeleting) close(true);
      return;
    }
    // Keep Tab inside the dialog.
    if (e.key === "Tab" && dialogRef.current) {
      const buttons = Array.from(dialogRef.current.querySelectorAll<HTMLButtonElement>("button:not([disabled])"));
      if (buttons.length === 0) {
        e.preventDefault();
        return;
      }
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ground/[0.74] flex items-start justify-center px-5 pt-[200px] animate-fade-in"
      onKeyDown={handleKeyDown}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-scan-title"
        aria-describedby="delete-scan-body"
        className="w-full bg-raised border border-hairline rounded-card p-[18px] shadow-2xl flex flex-col gap-3.5"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-row bg-red/[0.14] flex items-center justify-center shrink-0">
            <Trash2 className="w-[15px] h-[15px] text-red" aria-hidden="true" />
          </span>
          <h2 id="delete-scan-title" className="m-0 font-display font-semibold text-[16px] text-ink">
            Delete this scan?
          </h2>
        </div>

        <div className="flex items-center gap-2 bg-ground border border-hairline rounded-row px-3 py-2.5 font-mono text-12 text-ink min-w-0">
          <span className={`truncate ${scan.asset ? "font-semibold" : "font-sans italic text-muted"}`}>
            {scan.asset || "Unknown asset"}
          </span>
          <span className={`shrink-0 text-muted ${scan.timeframe ? "" : "font-sans italic"}`}>
            {scan.timeframe || "Unknown timeframe"}
          </span>
          <VerdictPill verdict={scan.verdict} />
          <span className="ml-auto text-muted text-11 whitespace-nowrap">{formatScanDate(scan.createdAt)}</span>
        </div>

        <p id="delete-scan-body" className="m-0 font-sans text-13 leading-[1.6] text-ink/[0.85]">
          {scan.messageCount > 0
            ? `The analysis and its ${scan.messageCount} chat ${scan.messageCount === 1 ? "message" : "messages"} will be removed from your account. This can't be undone.`
            : "The analysis will be removed from your account. This can't be undone."}
        </p>

        {state === "failed" && (
          <div
            role="alert"
            className="flex items-start gap-[9px] bg-red/[0.08] border border-red/40 rounded-row px-3 py-2.5"
          >
            <CircleAlert className="w-[13px] h-[13px] text-red shrink-0 mt-[3px]" aria-hidden="true" />
            <span className="font-sans text-12 leading-[1.55] text-ink">
              Couldn't delete this scan. Check your connection and try again.
            </span>
          </div>
        )}

        <div className="flex gap-2 justify-end">
          <button
            ref={cancelRef}
            type="button"
            disabled={isDeleting}
            onClick={() => close(true)}
            className={`h-9 px-4 rounded-row bg-raised-2 border border-hairline font-sans font-semibold text-13 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-2/60 focus-visible:ring-offset-2 focus-visible:ring-offset-raised ${
              isDeleting ? "text-muted cursor-default" : "text-ink"
            }`}
          >
            Cancel
          </button>
          <button
            ref={retryRef}
            type="button"
            disabled={isDeleting}
            aria-busy={isDeleting}
            onClick={confirm}
            className={`h-9 px-4 rounded-row bg-red font-sans font-bold text-13 text-ground flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red/60 focus-visible:ring-offset-2 focus-visible:ring-offset-raised ${
              isDeleting ? "opacity-75 cursor-default" : ""
            }`}
          >
            {isDeleting && <LoaderCircle className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            {isDeleting ? "Deleting" : state === "failed" ? "Try again" : "Delete scan"}
          </button>
        </div>
      </div>
    </div>
  );
};
