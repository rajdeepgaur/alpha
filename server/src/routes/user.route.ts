import { and, eq } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import type { UsageStatus } from "@alpha/shared";
import { env } from "../config/env.js";
import { db } from "../db/index.js";
import { dailyUsage } from "../db/schema.js";
import { authenticate } from "../middleware/auth.js";
import { buildUserProfile } from "../services/user-profile.js";

export const userRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get("/user/me", { preHandler: [authenticate] }, async (request, reply) => {
    const profile = await buildUserProfile(request.user!);
    return reply.send(profile);
  });

  fastify.get("/user/usage", { preHandler: [authenticate] }, async (request, reply) => {
    const user = request.user!;
    const today = new Date().toISOString().slice(0, 10);

    const [row] = await db
      .select({ scanCount: dailyUsage.scanCount })
      .from(dailyUsage)
      .where(and(eq(dailyUsage.userId, user.id), eq(dailyUsage.date, today)))
      .limit(1);

    const scanCount = row?.scanCount ?? 0;
    const maxDailyScans = env.FREE_DAILY_SCAN_LIMIT;
    const scansRemaining = Math.max(0, maxDailyScans - scanCount);

    const usage: UsageStatus = {
      userId: user.id,
      date: today,
      scanCount,
      maxDailyScans,
      scansRemaining
    };

    return reply.send(usage);
  });
};
