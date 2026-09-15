import { pgTable, uuid, text, integer, timestamp, date, unique, vector, jsonb } from "drizzle-orm/pg-core";

/**
 * Entitlements: what a user is allowed to do. Written rarely (only on
 * upgrade/downgrade/cancellation). Kept separate from daily_usage so a future
 * billing webhook never contends with the atomic per-scan counter updates.
 * No row means FREE plan with the default daily limit — rows are only
 * created when a user actually upgrades.
 */
export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(), // neon_auth user id (JWT `sub`)
  plan: text("plan").notNull().default("FREE"), // "FREE" | "PRO" | future tiers
  status: text("status").notNull().default("active"), // "active" | "canceled" | "past_due"
  dailyScanLimit: integer("daily_scan_limit"), // null = unlimited; overrides the FREE default
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  currentPeriodEnd: timestamp("current_period_end"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
}, (table) => [
  unique("subscriptions_user_id_unique").on(table.userId)
]);

/**
 * Usage metering: what a user has done. Enforces the atomic daily scan limit.
 */
export const dailyUsage = pgTable("daily_usage", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  date: date("date").notNull(), // "YYYY-MM-DD" UTC
  scanCount: integer("scan_count").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
}, (table) => [
  unique("daily_usage_user_date_unique").on(table.userId, table.date)
]);

/**
 * Rotating refresh tokens backing the access-token layer minted on top of
 * Neon's short-lived JWT (see AGENTS.md §2a). Hashed at rest — only
 * sha256(raw) is stored, never the raw token.
 */
export const refreshTokens = pgTable("refresh_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  // "rotated" (normal single-token rotation — eligible for the reuse grace
  // window) vs "security" (theft-response family revocation) vs "manual"
  // (explicit sign-out). Distinguishing these is what stops a token caught up
  // in a family revocation from being resurrected by the grace window that
  // exists to tolerate ordinary concurrent-refresh races.
  revokedReason: text("revoked_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});

/**
 * Chart scan history & future pattern memory (pgvector similarity search).
 */
export const chartScans = pgTable("chart_scans", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  asset: text("asset"),
  timeframe: text("timeframe"),
  verdict: text("verdict").notNull(), // "BUY" | "SELL" | "AVOID" | "NO_CHART" | "INVALID_TIMEFRAME"
  summary: text("summary"),
  tradeSetup: jsonb("trade_setup"),
  confluences: jsonb("confluences"),
  patternEmbedding: vector("pattern_embedding", { dimensions: 768 }),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
