import { eq, sql } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";
import { db } from "../db/index.js";
import { dailyUsage, subscriptions } from "../db/schema.js";

export interface Entitlement {
  plan: string;
  dailyScanLimit: number | null;
}

// No `subscriptions` row means FREE plan at the env default — rows are only
// created when a user actually upgrades.
export async function getEntitlement(userId: string): Promise<Entitlement> {
  const [row] = await db
    .select({ plan: subscriptions.plan, dailyScanLimit: subscriptions.dailyScanLimit })
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);

  return row ?? { plan: "FREE", dailyScanLimit: env.FREE_DAILY_SCAN_LIMIT };
}

export async function checkAndIncrementQuota(
  userId: string,
  dailyScanLimit: number | null,
  today: string // "YYYY-MM-DD" in UTC
): Promise<boolean> {
  if (dailyScanLimit === null) return true; // unlimited plan (e.g. PRO)

  const result = await db.execute(sql`
    INSERT INTO daily_usage (user_id, date, scan_count)
    VALUES (${userId}, ${today}, 1)
    ON CONFLICT (user_id, date)
    DO UPDATE SET scan_count = daily_usage.scan_count + 1, updated_at = NOW()
    WHERE daily_usage.scan_count < ${dailyScanLimit}
    RETURNING scan_count;
  `);

  return result.rows.length > 0; // false if the resolved limit is already consumed today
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
  const entitlement = await getEntitlement(user.id);
  const allowed = await checkAndIncrementQuota(user.id, entitlement.dailyScanLimit, today);

  if (!allowed) {
    reply.code(429).send({
      error: "QUOTA_EXCEEDED",
      message: "Daily scan limit reached. Try again tomorrow."
    });
    return null;
  }

  return today;
}
