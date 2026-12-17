import { z } from "zod";
import { and, asc, count, desc, eq, gte, sql } from "drizzle-orm";
import {
  AnalysisResponseSchema,
  ScanDetailResponseSchema,
  ScanListResponseSchema,
  type AnalysisResponse,
  type ScanDetailResponse,
  type ScanListResponse
} from "@alpha/shared";
import { db } from "../db/index.js";
import { chartScans, chatMessages } from "../db/schema.js";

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

/**
 * Where the next page starts: the last row's created_at and id. createdAt is
 * kept as Postgres wrote it, to the microsecond; a JS Date keeps only
 * milliseconds, which would skip rows saved in the same millisecond.
 */
export type ScanCursor = { createdAt: string; id: string };

const ScanCursorSchema = z.object({
  createdAt: z.string().datetime({ precision: 6 }),
  id: z.string().uuid()
});

function encodeCursor(cursor: ScanCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

/** Reads a cursor from GET /scans; null when it isn't one this server made. */
export function decodeScanCursor(raw: string): ScanCursor | null {
  try {
    const parsed = ScanCursorSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** created_at in UTC to the microsecond, e.g. 2026-12-17T10:00:00.123456Z */
const createdAtText = sql<string>`to_char(${chartScans.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

/**
 * The number of saved chat messages in the scan, user and assistant together.
 * Columns are written out in full: in a one-table select Drizzle drops the
 * table name, and a bare "id" in the subquery would mean chat_messages.id.
 */
const messageCount = sql<number>`(select count(*) from "chat_messages" where "chat_messages"."scan_id" = "chart_scans"."id")`.mapWith(
  Number
);

/**
 * One page of the user's scans, newest first (created_at DESC, id DESC).
 * nextCursor is null when there are no more rows.
 */
export async function listScans(userId: string, cursor: ScanCursor | null, limit: number): Promise<ScanListResponse> {
  const rows = await db
    .select({
      id: chartScans.id,
      asset: chartScans.asset,
      timeframe: chartScans.timeframe,
      verdict: chartScans.verdict,
      summary: chartScans.summary,
      createdAt: chartScans.createdAt,
      createdAtText,
      messageCount
    })
    .from(chartScans)
    .where(
      and(
        eq(chartScans.userId, userId),
        cursor
          ? sql`(${chartScans.createdAt}, ${chartScans.id}) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`
          : undefined
      )
    )
    .orderBy(desc(chartScans.createdAt), desc(chartScans.id))
    // One extra row says whether another page exists
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor = rows.length > limit && last ? encodeCursor({ createdAt: last.createdAtText, id: last.id }) : null;

  return ScanListResponseSchema.parse({
    items: page.map(({ createdAtText: _, createdAt, ...row }) => ({ ...row, createdAt: createdAt.toISOString() })),
    nextCursor
  });
}

/** The user's scan with its chat, messages oldest first; null if missing or not theirs. */
export async function getScan(userId: string, scanId: string): Promise<ScanDetailResponse | null> {
  const [scan] = await db
    .select({
      id: chartScans.id,
      asset: chartScans.asset,
      timeframe: chartScans.timeframe,
      verdict: chartScans.verdict,
      summary: chartScans.summary,
      analysis: chartScans.analysis,
      createdAt: chartScans.createdAt
    })
    .from(chartScans)
    .where(and(eq(chartScans.id, scanId), eq(chartScans.userId, userId)))
    .limit(1);

  if (!scan) return null;

  const messages = await db
    .select({
      id: chatMessages.id,
      role: chatMessages.role,
      content: chatMessages.content,
      createdAt: chatMessages.createdAt
    })
    .from(chatMessages)
    .where(and(eq(chatMessages.scanId, scanId), eq(chatMessages.userId, userId)))
    .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id));

  return ScanDetailResponseSchema.parse({
    scan: { ...scan, createdAt: scan.createdAt.toISOString(), messageCount: messages.length },
    messages: messages.map((message) => ({ ...message, createdAt: message.createdAt.toISOString() }))
  });
}

/**
 * Deletes the user's scan; its messages go with it (ON DELETE CASCADE).
 * Returns false if the scan is missing or not theirs.
 */
export async function deleteScan(userId: string, scanId: string): Promise<boolean> {
  const deleted = await db
    .delete(chartScans)
    .where(and(eq(chartScans.id, scanId), eq(chartScans.userId, userId)))
    .returning({ id: chartScans.id });

  return deleted.length > 0;
}

/** The stored analysis of the user's scan, for chat; null if missing or not theirs. */
export async function getScanAnalysis(userId: string, scanId: string): Promise<AnalysisResponse | null> {
  const [row] = await db
    .select({ analysis: chartScans.analysis })
    .from(chartScans)
    .where(and(eq(chartScans.id, scanId), eq(chartScans.userId, userId)))
    .limit(1);

  return row ? AnalysisResponseSchema.parse(row.analysis) : null;
}

export type ChatRole = "user" | "assistant";

/** Saves one chat message on the user's scan. The caller has checked the scan is theirs. */
export async function addMessage(scanId: string, userId: string, role: ChatRole, content: string): Promise<void> {
  await db.insert(chatMessages).values({ scanId, userId, role, content });
}

/**
 * The user's messages sent since 00:00 UTC today, across all their scans: what
 * the daily chat limit counts. Replies don't count; a message whose reply
 * failed does.
 */
export async function countUserMessagesToday(userId: string): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.userId, userId),
        eq(chatMessages.role, "user"),
        gte(chatMessages.createdAt, sql`date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'`)
      )
    );

  return row?.count ?? 0;
}

/** The scan's last `limit` messages, oldest first, for the chat prompt. */
export async function recentMessages(
  userId: string,
  scanId: string,
  limit: number
): Promise<{ role: ChatRole; content: string }[]> {
  const rows = await db
    .select({ role: chatMessages.role, content: chatMessages.content })
    .from(chatMessages)
    .where(and(eq(chatMessages.scanId, scanId), eq(chatMessages.userId, userId)))
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
    .limit(limit);

  // The role column's CHECK allows only these two values
  return rows.reverse().map((row) => ({ role: row.role as ChatRole, content: row.content }));
}
