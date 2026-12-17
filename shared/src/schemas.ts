import { z } from "zod";

/**
 * Robust string preprocessor that coerces strings, numbers, arrays, and objects into a clean string.
 * Prevents LLM polymorphic type errors (e.g. receiving an object or array when expecting a string).
 */
export const robustString = z.preprocess((val) => {
  if (val === null || val === undefined) return undefined;
  if (typeof val === "string") return val.trim();
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) => (typeof item === "object" && item !== null ? JSON.stringify(item) : String(item).trim()))
      .filter(Boolean)
      .join(", ");
  }
  if (typeof val === "object") {
    return Object.entries(val)
      .map(([k, v]) => {
        const keyFormatted = k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1");
        const valFormatted = typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);
        return `${keyFormatted}: ${valFormatted}`;
      })
      .join(" | ");
  }
  return String(val);
}, z.string());

/**
 * Robust string array preprocessor that normalizes arrays, objects, or strings into string[].
 * Prevents LLM polymorphic type errors (e.g. receiving an object { rsi: "54" } when expecting ["RSI: 54"]).
 */
export const robustStringArray = z.preprocess((val) => {
  if (val === null || val === undefined) return [];
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (typeof item === "object" && item !== null) {
          return Object.entries(item)
            .map(([k, v]) => `${k.toUpperCase()}: ${v}`)
            .join(" - ");
        }
        return String(item).trim();
      })
      .filter(Boolean);
  }
  if (typeof val === "object") {
    return Object.entries(val).map(([k, v]) => {
      const label = k.replace(/([A-Z])/g, " $1").toUpperCase().trim();
      const valStr = typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);
      return `${label}: ${valStr}`;
    });
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.includes("\n")) {
      return trimmed
        .split("\n")
        .map((s) => s.replace(/^[-*•\d.]+\s*/, "").trim())
        .filter(Boolean);
    }
    return [trimmed];
  }
  return [String(val)];
}, z.array(z.string()));

export const VerdictSchema = z.enum(["BULLISH", "BEARISH", "WATCH", "NEUTRAL", "NO_CHART", "INVALID_TIMEFRAME"]);

export const ScenarioSchema = z.object({
  confirmationTrigger: robustString.optional().describe("Price action/level that would confirm this scenario is playing out — only meaningful when the direction isn't already the confirmed bias (WATCH/NEUTRAL)"),
  invalidationLevel: robustString.describe("Price action/level that would invalidate this scenario (e.g. '4h close below 62,800')"),
  keyLevelsToWatch: robustString.describe("Relevant support/resistance levels for this scenario"),
});

export const TechnicalConfluencesSchema = z.object({
  trend: robustString.describe("Primary market structure (e.g. Bullish Higher-Highs, Bearish, Rangebound)"),
  patterns: robustString.describe("Recognized candlestick formations or chart patterns (e.g. Bull Flag, Double Bottom)"),
  indicators: robustStringArray.describe("Indicator readings & oscillator observations (RSI, MACD, EMAs, Volume)")
});

export const AnalysisResponseSchema = z.object({
  chartDetected: z.preprocess((val) => {
    if (typeof val === "boolean") return val;
    if (typeof val === "string") return val.toLowerCase() === "true";
    return Boolean(val);
  }, z.boolean().describe("Whether a valid financial price chart was detected in the viewport")),

  message: robustString.optional().describe("Explanation message, especially when chartDetected is false or timeframe < 1 hour"),
  asset: robustString.optional().describe("Asset ticker or symbol identified visually (e.g. 'BTC/USDT', 'NVDA')"),
  price: robustString.optional().describe("Current/last traded price visible on the chart (e.g. '327.50', '23,148'), as displayed — no currency symbol inference"),
  timeframe: robustString.optional().describe("Active chart timeframe identified visually (e.g. '15m', '1h', '4h', '1D')"),

  verdict: z.preprocess((val) => {
    if (typeof val === "string") {
      const upper = val.toUpperCase().trim();
      if (["BULLISH", "BUY", "LONG"].includes(upper)) return "BULLISH";
      if (["BEARISH", "SELL", "SHORT"].includes(upper)) return "BEARISH";
      if (["NEUTRAL", "AVOID", "WAIT", "CHOP", "HOLD"].includes(upper)) return "NEUTRAL";
      if (["WATCH", "MONITOR"].includes(upper)) return "WATCH";
      if (["NO_CHART", "NOCHART", "FALSE"].includes(upper)) return "NO_CHART";
      if (["INVALID_TIMEFRAME", "INVALIDTIMEFRAME", "TIMEFRAME_TOO_LOW", "LOW_TIMEFRAME"].includes(upper)) return "INVALID_TIMEFRAME";
    }
    return val;
  }, VerdictSchema),

  summary: robustString.optional().describe("Concise 1-2 sentence overview of the setup"),
  bullishScenario: ScenarioSchema.optional(),
  bearishScenario: ScenarioSchema.optional(),
  technicalConfluences: TechnicalConfluencesSchema.optional(),
  timestamp: robustString.optional().describe("ISO timestamp of analysis generation")
});

/**
 * What POST /analyze returns: the analysis, plus the saved scan's id when the
 * scan was stored (a chart was found and the timeframe is long enough).
 */
export const AnalyzeResponseSchema = AnalysisResponseSchema.extend({
  scanId: z.string().uuid().optional()
});

/**
 * One saved scan in the user's history. messageCount counts the scan's saved
 * chat messages, user and assistant together; it is for display only.
 */
export const ScanSummarySchema = z.object({
  id: z.string().uuid(),
  asset: z.string().nullable(),
  timeframe: z.string().nullable(),
  verdict: VerdictSchema,
  summary: z.string().nullable(),
  createdAt: z.string(), // ISO timestamp
  messageCount: z.number().int().nonnegative()
});

/**
 * GET /scans: one page of the user's scans, newest first. nextCursor is null
 * when there are no more scans.
 */
export const ScanListResponseSchema = z.object({
  items: z.array(ScanSummarySchema),
  nextCursor: z.string().nullable()
});

/**
 * GET /scans/:id: the scan with its stored analysis, and its chat messages,
 * oldest first.
 */
export const ScanDetailResponseSchema = z.object({
  scan: ScanSummarySchema.extend({
    analysis: AnalysisResponseSchema
  }),
  messages: z.array(
    z.object({
      id: z.string().uuid(),
      role: z.enum(["user", "assistant"]),
      content: z.string(),
      createdAt: z.string() // ISO timestamp
    })
  )
});

export const AnalyzeRequestSchema = z.object({
  image: z.string().min(1, "Base64 image data is required"),
  mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]).default("image/png"),
  timeframeHint: z.string().optional(),
  assetHint: z.string().optional()
});

export const ChatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  timestamp: z.string()
});

/**
 * POST /chat: one new message about a saved scan. The server loads the scan's
 * analysis and recent messages itself. Strict, so a client still sending
 * `messages` or `analysisContext` gets a 400 instead of having them dropped.
 */
export const ChatRequestSchema = z
  .object({
    scanId: z.string().uuid(),
    message: z.string().min(1).max(1000),
    image: z.string().optional()
  })
  .strict();

export const UserPlanSchema = z.enum(["FREE", "PRO"]);

export const UserProfileSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  plan: UserPlanSchema.default("FREE"),
  createdAt: z.string()
});

export const UsageStatusSchema = z.object({
  userId: z.string(),
  date: z.string(), // "YYYY-MM-DD"
  scanCount: z.number().int().nonnegative(),
  maxDailyScans: z.number().int().positive(),
  scansRemaining: z.number().int().nonnegative(),
  isPro: z.boolean()
});
