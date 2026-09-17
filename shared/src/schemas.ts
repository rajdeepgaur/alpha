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

export const VerdictSchema = z.enum(["BUY", "SELL", "AVOID", "WATCH", "NO_CHART", "INVALID_TIMEFRAME"]);

export const TradeSetupSchema = z.object({
  entryZone: robustString.describe("Specific price range or breakout trigger level to enter"),
  stopLoss: robustString.describe("Price level that invalidates the trade setup"),
  target1: robustString.describe("First conservative take-profit level (TP1)"),
  target2: robustString.describe("Second extended take-profit level (TP2)"),
  riskRewardRatio: robustString.describe("Risk to reward ratio (e.g. '1:2.5')")
});

export const TechnicalConfluencesSchema = z.object({
  trend: robustString.describe("Primary market structure (e.g. Bullish Higher-Highs, Bearish, Rangebound)"),
  keyLevels: robustString.describe("Immediate support and resistance pivot levels"),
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
  timeframe: robustString.optional().describe("Active chart timeframe identified visually (e.g. '15m', '1h', '4h', '1D')"),

  verdict: z.preprocess((val) => {
    if (typeof val === "string") {
      const upper = val.toUpperCase().trim();
      if (["BUY", "LONG", "BULLISH"].includes(upper)) return "BUY";
      if (["SELL", "SHORT", "BEARISH"].includes(upper)) return "SELL";
      if (["AVOID", "WAIT", "NEUTRAL", "CHOP", "HOLD"].includes(upper)) return "AVOID";
      if (["WATCH", "MONITOR"].includes(upper)) return "WATCH";
      if (["NO_CHART", "NOCHART", "FALSE"].includes(upper)) return "NO_CHART";
      if (["INVALID_TIMEFRAME", "INVALIDTIMEFRAME", "TIMEFRAME_TOO_LOW", "LOW_TIMEFRAME"].includes(upper)) return "INVALID_TIMEFRAME";
    }
    return val;
  }, VerdictSchema),

  confidenceScore: z.preprocess((val) => {
    if (typeof val === "number") return val;
    if (typeof val === "string") {
      const num = parseFloat(val.replace(/[^0-9.]/g, ""));
      return isNaN(num) ? undefined : num;
    }
    return undefined;
  }, z.number().min(0).max(100).optional().describe("Confidence score from 0 to 100")),

  summary: robustString.optional().describe("Concise 1-2 sentence overview of the setup"),
  tradeSetup: TradeSetupSchema.optional(),
  technicalConfluences: TechnicalConfluencesSchema.optional(),
  invalidationCriteria: robustString.optional().describe("Exact technical event that immediately invalidates this setup"),
  timestamp: robustString.optional().describe("ISO timestamp of analysis generation")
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

export const ChatRequestSchema = z.object({
  messages: z.array(ChatMessageSchema),
  analysisContext: AnalysisResponseSchema.optional(),
  image: z.string().optional()
});

export const ChatResponseSchema = z.object({
  reply: z.string()
});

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
