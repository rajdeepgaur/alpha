/**
 * The demo's saved scans, bundled at build time so /demo never calls the server.
 *
 * Each scan lives in its own folder under ./demo-data/: scan.json (exactly what
 * GET /api/v1/scans/:id returned) and chart.webp. ./demo-data/index.json lists the
 * folders in the order the picker shows them, each with an optional chart credit
 * and the chart's date.
 */
import { ScanDetailResponseSchema, type ScanDetailResponse } from "@alpha/shared";
import index from "./demo-data/index.json";

export interface DemoIndexEntry {
  /** Folder name under demo-data/. */
  folder: string;
  /** Shown under the chart, e.g. "Chart by TradingView". Leave out when the chart has no logo. */
  credit?: string;
  /**
   * The chart's date, "YYYY-MM-DD", when the scan was run on a past chart (TradingView
   * replay). The page shows it as the chart's date, with no time.
   */
  chartDate?: string;
}

export interface DemoScan {
  folder: string;
  credit?: string;
  chartUrl: string;
  /** The chart's date, shown as "chart of 16 Sep 2026". */
  chartDay: Date;
  detail: ScanDetailResponse;
}

const scanFiles = import.meta.glob<unknown>("./demo-data/*/scan.json", { eager: true, import: "default" });
const chartFiles = import.meta.glob<string>("./demo-data/*/chart.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/**
 * The chart's day as a local date (no time, so it doesn't move with the viewer's
 * time zone): chartDate when given, else the day of createdAt.
 */
function chartDay(createdAt: string, chartDate: string | undefined): Date {
  const match = chartDate ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(chartDate) : null;
  if (!match) return new Date(createdAt);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** The index's scans that have both files and pass ScanDetailResponseSchema, in index order. */
export function loadDemoScans(): DemoScan[] {
  const entries = (index as { scans: DemoIndexEntry[] }).scans;
  const scans: DemoScan[] = [];

  for (const entry of entries) {
    const raw = scanFiles[`./demo-data/${entry.folder}/scan.json`];
    const chartUrl = chartFiles[`./demo-data/${entry.folder}/chart.webp`];
    if (raw === undefined || chartUrl === undefined) {
      console.error(`Demo scan "${entry.folder}" is missing scan.json or chart.webp; skipped.`);
      continue;
    }

    const parsed = ScanDetailResponseSchema.safeParse(raw);
    if (!parsed.success) {
      console.error(`Demo scan "${entry.folder}" fails ScanDetailResponseSchema; skipped.`, parsed.error.issues);
      continue;
    }

    scans.push({
      folder: entry.folder,
      credit: entry.credit,
      chartUrl,
      chartDay: chartDay(parsed.data.scan.createdAt, entry.chartDate),
      detail: parsed.data,
    });
  }

  return scans;
}
