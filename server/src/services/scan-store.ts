import type { AnalysisResponse } from "@alpha/shared";
import { db } from "../db/index.js";
import { chartScans } from "../db/schema.js";

/**
 * Saves one analysed scan for its user and returns the new scan's id.
 * The caller decides whether the analysis is worth saving.
 */
export async function createScan(userId: string, analysis: AnalysisResponse, model: string): Promise<string> {
  const [row] = await db
    .insert(chartScans)
    .values({
      userId,
      asset: analysis.asset ?? null,
      timeframe: analysis.timeframe ?? null,
      verdict: analysis.verdict,
      summary: analysis.summary ?? null,
      analysis,
      model
    })
    .returning({ id: chartScans.id });

  return row.id;
}
