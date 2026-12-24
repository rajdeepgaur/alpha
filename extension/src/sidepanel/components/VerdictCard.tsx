/**
 * VerdictCard Component
 * Badge + timeframe on one row, bias title + timestamp stacked below, then the summary.
 * Badge fill rule: filled solid = confirmed (BULLISH/BEARISH), outlined = unconfirmed
 * (WATCH/NEUTRAL/INVALID_TIMEFRAME). WATCH reuses the teal hue outlined — there is no
 * separate WATCH color in the palette.
 */
import type { FunctionalComponent } from "preact";
import {
  TrendingUp,
  TrendingDown,
  MoveHorizontal,
  Eye,
  Clock,
  Check,
  type LucideIcon,
} from "lucide-preact";
import type { Verdict } from "@alpha/shared";

export interface VerdictCardProps {
  verdict: Verdict;
  summary?: string;
  /** When the scan was made (ISO). Without one, no time is shown. */
  timestamp?: string;
  /** A past scan: show the day as well as the time. */
  showDate?: boolean;
  asset?: string;
  timeframe?: string;
}

const TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };

/** Days from `date` to today, in the user's time zone (0 = today, 1 = yesterday). */
export function daysAgo(date: Date): number {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
}

/** "14:32" in the user's locale. */
export function formatScanTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], TIME_FORMAT);
}

/**
 * A saved scan's day and time: "Today, 09:40", "Yesterday, 16:02", "3 Dec, 14:32",
 * and the year too when it isn't this year.
 */
export function formatScanDate(iso: string): string {
  const date = new Date(iso);
  const time = formatScanTime(iso);
  const ago = daysAgo(date);
  if (ago === 0) return `Today, ${time}`;
  if (ago === 1) return `Yesterday, ${time}`;
  const day = date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}),
  });
  return `${day}, ${time}`;
}

interface VerdictStyle {
  cardStyle: { borderColor: string; boxShadow: string };
  badgeClass: string;
  icon: LucideIcon;
  title: string;
}

const VERDICT_STYLES: Record<string, VerdictStyle> = {
  BULLISH: {
    cardStyle: {
      borderColor: "rgba(28,152,115,0.5)",
      boxShadow: "0 0 0 1px rgba(28,152,115,0.1), 0 8px 24px -8px rgba(28,152,115,0.3)",
    },
    badgeClass: "bg-teal text-ground",
    icon: TrendingUp,
    title: "Bullish Bias",
  },
  BEARISH: {
    cardStyle: {
      borderColor: "rgba(229,72,77,0.5)",
      boxShadow: "0 0 0 1px rgba(229,72,77,0.1), 0 8px 24px -8px rgba(229,72,77,0.3)",
    },
    badgeClass: "bg-red text-ground",
    icon: TrendingDown,
    title: "Bearish Bias",
  },
  WATCH: {
    cardStyle: {
      borderColor: "rgba(28,152,115,0.4)",
      boxShadow: "0 0 0 1px rgba(28,152,115,0.08), 0 8px 24px -8px rgba(28,152,115,0.25)",
    },
    badgeClass: "bg-transparent border border-teal text-teal-2",
    icon: Eye,
    title: "Awaiting Confirmation",
  },
  NEUTRAL: {
    cardStyle: {
      borderColor: "rgba(229,164,69,0.45)",
      boxShadow: "0 0 0 1px rgba(229,164,69,0.08), 0 8px 24px -8px rgba(229,164,69,0.25)",
    },
    badgeClass: "bg-transparent border border-amber text-amber",
    icon: MoveHorizontal,
    title: "No Clear Lean / Chop",
  },
  INVALID_TIMEFRAME: {
    cardStyle: {
      borderColor: "rgba(229,164,69,0.45)",
      boxShadow: "0 0 0 1px rgba(229,164,69,0.08), 0 8px 24px -8px rgba(229,164,69,0.25)",
    },
    badgeClass: "bg-transparent border border-amber text-amber",
    icon: Clock,
    title: "Timeframe Too Low",
  },
};

const BADGE_LABELS: Record<string, string> = {
  INVALID_TIMEFRAME: "TIMEFRAME < 1H",
};

export const VerdictCard: FunctionalComponent<VerdictCardProps> = ({
  verdict,
  summary,
  timestamp,
  showDate = false,
  timeframe,
}) => {
  const style = VERDICT_STYLES[verdict];
  const badgeLabel = BADGE_LABELS[verdict] ?? verdict;

  const timeFormatted = timestamp ? (showDate ? formatScanDate(timestamp) : formatScanTime(timestamp)) : null;

  const isInvalidTimeframe = verdict === "INVALID_TIMEFRAME";
  const VerdictIcon = style?.icon;

  return (
    <div
      className="rounded-card bg-raised border p-4 animate-fade-in flex flex-col gap-3"
      style={style?.cardStyle ?? { borderColor: "rgba(232,236,239,0.1)", boxShadow: "none" }}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          {style && (
            <span
              className={`inline-flex items-center gap-[5px] font-sans font-bold text-12 tracking-wide px-2.5 py-[5px] rounded-chip shrink-0 ${style.badgeClass}`}
            >
              <VerdictIcon className="w-[11px] h-[11px]" />
              {badgeLabel}
            </span>
          )}
          <span className="font-sans text-11 text-muted whitespace-nowrap shrink-0">
            Timeframe: <span className="font-bold text-ink">{timeframe || "—"}</span>
          </span>
        </div>
        <div className="font-sans font-semibold text-13 text-ink">{style?.title ?? "Analysis Complete"}</div>
        {timeFormatted && <div className="font-mono text-10 text-muted mt-0.5">{timeFormatted}</div>}
      </div>

      {isInvalidTimeframe ? (
        <div className="bg-raised-2 border border-amber/30 rounded-row p-3 text-11 text-ink flex flex-col gap-2">
          <div className="flex items-center gap-1.5 font-bold font-mono text-amber uppercase text-10 tracking-wide">
            <Clock className="w-3.5 h-3.5 text-amber" />
            <span>Swing Trading Requires Timeframe ≥ 1 Hour</span>
          </div>
          <p className="text-ink/80 leading-relaxed">
            Alpha is engineered purely for <strong>Swing Trading</strong>. Timeframes below 1 hour
            (such as {timeframe || "1m, 5m, 15m, 30m"}) are distorted by intraday market noise.
            Please switch your chart to a higher timeframe and scan again.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-hairline text-10 font-mono text-amber">
            <span className="px-2 py-0.5 rounded bg-ground border border-amber/30 font-semibold flex items-center gap-1">
              <Check className="w-3 h-3 text-teal-2" /> Recommended: 4-Hour (4h)
            </span>
            <span className="px-2 py-0.5 rounded bg-ground border border-amber/30 font-semibold flex items-center gap-1">
              <Check className="w-3 h-3 text-teal-2" /> Recommended: Daily (1D)
            </span>
          </div>
        </div>
      ) : summary ? (
        <p className="font-sans text-13 leading-relaxed text-ink/80 m-0">{summary}</p>
      ) : null}
    </div>
  );
};
