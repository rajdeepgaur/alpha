import { and, eq } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import type { UsageStatus } from "@alpha/shared";
import { db } from "../db/index.js";
import { dailyUsage } from "../db/schema.js";
import { authenticate } from "../middleware/auth.js";
import { getEntitlement } from "../middleware/quota.js";
import { buildUserProfile } from "../services/user-profile.js";

// Sentinel used for unlimited (PRO) plans — UsageStatusSchema requires finite numbers.
const UNLIMITED_SENTINEL = 999_999;

export const userRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get("/user/me", { preHandler: [authenticate] }, async (request, reply) => {
    const profile = await buildUserProfile(request.user!);
    return reply.send(profile);
  });

  fastify.get("/user/usage", { preHandler: [authenticate] }, async (request, reply) => {
    const user = request.user!;
    const entitlement = await getEntitlement(user.sub);
    const today = new Date().toISOString().slice(0, 10);

    const [row] = await db
      .select({ scanCount: dailyUsage.scanCount })
      .from(dailyUsage)
      .where(and(eq(dailyUsage.userId, user.sub), eq(dailyUsage.date, today)))
      .limit(1);

    const scanCount = row?.scanCount ?? 0;
    const isPro = entitlement.plan === "PRO";
    const maxDailyScans = entitlement.dailyScanLimit ?? UNLIMITED_SENTINEL;
    const scansRemaining =
      entitlement.dailyScanLimit === null ? UNLIMITED_SENTINEL : Math.max(0, entitlement.dailyScanLimit - scanCount);

    const usage: UsageStatus = {
      userId: user.sub,
      date: today,
      scanCount,
      maxDailyScans,
      scansRemaining,
      isPro
    };

    return reply.send(usage);
  });
};
