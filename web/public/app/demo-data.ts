/**
 * The demo's saved scans, bundled at build time so /demo never calls the server.
 *
 * Each scan lives in its own folder under ./demo-data/: scan.json (exactly what
 * GET /api/v1/scans/:id returned) and chart.webp. ./demo-data/index.json lists the
 * folders in the order the picker shows them, each with an optional chart credit.
 */
import { ScanDetailResponseSchema, type ScanDetailResponse } from "@alpha/shared";
import index from "./demo-data/index.json";

export interface DemoIndexEntry {
  /** Folder name under demo-data/. */
  folder: string;
  /** Shown under the chart, e.g. "Chart by TradingView". Leave out when the chart has no logo. */
  credit?: string;
}

export interface DemoScan {
  folder: string;
  credit?: string;
  chartUrl: string;
  detail: ScanDetailResponse;
}

const scanFiles = import.meta.glob<unknown>("./demo-data/*/scan.json", { eager: true, import: "default" });
const chartFiles = import.meta.glob<string>("./demo-data/*/chart.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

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

    scans.push({ folder: entry.folder, credit: entry.credit, chartUrl, detail: parsed.data });
  }

  return scans;
}
