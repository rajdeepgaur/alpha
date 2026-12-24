import { sql } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";
import { db } from "../db/index.js";

export async function checkAndIncrementQuota(
  userId: string,
  today: string // "YYYY-MM-DD" in UTC
): Promise<boolean> {
  const result = await db.execute(sql`
    INSERT INTO daily_usage (user_id, date, scan_count)
    VALUES (${userId}, ${today}, 1)
    ON CONFLICT (user_id, date)
    DO UPDATE SET scan_count = daily_usage.scan_count + 1, updated_at = NOW()
    WHERE daily_usage.scan_count < ${env.FREE_DAILY_SCAN_LIMIT}
    RETURNING scan_count;
  `);

  return result.rows.length > 0; // false if today's limit is already used up
}

/**
 * Gives back one scan on the UTC date it was counted (from consumeDailyScan),
 * for a scan that failed after it was counted. Never takes the count below 0.
 */
export async function refundQuota(userId: string, date: string): Promise<void> {
  await db.execute(sql`
    UPDATE daily_usage
    SET scan_count = scan_count - 1, updated_at = NOW()
    WHERE user_id = ${userId} AND date = ${date} AND scan_count > 0;
  `);
}

/**
 * Counts one scan against the user's daily limit. Call it only once the request
 * body is known to be valid. Returns the UTC date ("YYYY-MM-DD") the scan was
 * counted on, for refundQuota, or null, with the 429 already sent, if the limit
 * is used up.
 */
export async function consumeDailyScan(request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  const user = request.user!;
  const today = new Date().toISOString().slice(0, 10); // "YYYY-MM-DD" in UTC
  const allowed = await checkAndIncrementQuota(user.id, today);

  if (!allowed) {
    reply.code(429).send({
      error: "QUOTA_EXCEEDED",
      message: "Daily scan limit reached. Try again tomorrow."
    });
    return null;
  }

  return today;
}
