import { ApiError, GoogleGenAI } from "@google/genai";
import {
  AnalysisResponse,
  AnalysisResponseSchema
} from "@alpha/shared";
import { GEMINI_API_KEY_PLACEHOLDER, env } from "../config/env.js";
import {
  TECHNICAL_ANALYST_SYSTEM_PROMPT,
  buildTechnicalAnalysisPrompt
} from "../prompts/technical-analyst.js";
import {
  FOLLOW_UP_ANALYST_SYSTEM_PROMPT,
  buildFollowUpPrompt,
  type PromptMessage
} from "../prompts/follow-up-analyst.js";
import { ProcessedImage } from "./image-processor.js";

// The one place the Gemini model is named. Saved scans record it.
export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// What a saved scan records as its model when the dev mock answered (no API key).
export const MOCK_MODEL = "mock";

// One Gemini attempt, and how a failed one is retried. 429 is left out on purpose:
// it means the quota is used up, and a retry would spend more of it.
const GEMINI_RETRY = {
  timeout: 60_000, // per attempt; this and the delays are in milliseconds
  attempts: 3, // the first call plus two retries
  initialDelay: 1_000,
  maxDelay: 4_000,
  statusCodes: [408, 500, 502, 503, 504]
};

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiError) return GEMINI_RETRY.statusCodes.includes(err.status);
  if (!(err instanceof Error)) return false;
  // The SDK aborts an attempt that runs past the timeout. Nothing else aborts one.
  if (err.name === "AbortError") return true;
  // Node's fetch when it can't connect or gets no reply ("fetch failed"), or loses
  // the connection partway through one ("terminated")
  return err instanceof TypeError && (err.message === "fetch failed" || err.message === "terminated");
}

/**
 * Owns every Gemini retry. The SDK's own retries stay off: nested inside this
 * loop they would multiply the attempts, and alone they skip network errors.
 */
async function withGeminiRetry<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (err) {
      if (attempt >= GEMINI_RETRY.attempts || !isRetryable(err)) throw err;

      const delay = Math.min(GEMINI_RETRY.initialDelay * 2 ** (attempt - 1), GEMINI_RETRY.maxDelay);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

export interface AnalyzeChartOptions {
  image: ProcessedImage;
  assetHint?: string;
  timeframeHint?: string;
  model?: string;
}

/** A validated analysis and the model that produced it (GEMINI_MODEL, or MOCK_MODEL in dev). */
export interface AnalyzeChartResult {
  analysis: AnalysisResponse;
  model: string;
}

export interface FollowUpChatOptions {
  // The scan's stored analysis and its recent messages, oldest first, both from the database
  analysisContext: AnalysisResponse;
  messages: PromptMessage[];
  image?: ProcessedImage;
  model?: string;
}

/**
 * Multimodal AI Gateway for Technical Chart Analysis powered by Gemini 2.0
 */
export class AIGateway {
  private client: GoogleGenAI | null = null;

  constructor() {
    // With no key (or the placeholder) the dev mock answers. With a key, a client
    // that can't be created throws here and stops the server at startup, rather
    // than serving mock analyses and replies.
    if (env.GEMINI_API_KEY && env.GEMINI_API_KEY !== GEMINI_API_KEY_PLACEHOLDER) {
      this.client = new GoogleGenAI({
        apiKey: env.GEMINI_API_KEY,
        httpOptions: { timeout: GEMINI_RETRY.timeout }
      });
    }
  }

  /**
   * Analyzes a financial chart screenshot and generates a structured Trade Setup
   */
  async analyzeChart(options: AnalyzeChartOptions): Promise<AnalyzeChartResult> {
    const { image, assetHint, timeframeHint, model = GEMINI_MODEL } = options;

    // Fallback simulated response if no API key is configured in dev
    if (!this.client) {
      console.info("ℹ️ No GEMINI_API_KEY configured — returning mock technical analysis response for dev");
      return { analysis: this.getMockAnalysis(assetHint, timeframeHint), model: MOCK_MODEL };
    }

    const client = this.client;
    const userPrompt = buildTechnicalAnalysisPrompt(assetHint, timeframeHint);

    try {
      const response = await withGeminiRetry(() =>
        client.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType: image.mimeType,
                    data: image.base64Data
                  }
                },
                {
                  text: userPrompt
                }
              ]
            }
          ],
          config: {
            systemInstruction: TECHNICAL_ANALYST_SYSTEM_PROMPT,
            responseMimeType: "application/json",
            temperature: 0.1
          }
        })
      );

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Empty response received from Gemini Vision model");
      }

      // Clean markdown fences if any
      let cleanedJson = responseText.trim();
      if (cleanedJson.startsWith("```json")) {
        cleanedJson = cleanedJson.replace(/^```json\s*/, "").replace(/\s*```$/, "");
      } else if (cleanedJson.startsWith("```")) {
        cleanedJson = cleanedJson.replace(/^```\s*/, "").replace(/\s*```$/, "");
      }

      const parsedRaw = JSON.parse(cleanedJson);

      // Add timestamp if not provided by model
      if (!parsedRaw.timestamp) {
        parsedRaw.timestamp = new Date().toISOString();
      }

      // Strict validation through shared Zod schema
      const validatedResponse = AnalysisResponseSchema.parse(parsedRaw);
      return { analysis: validatedResponse, model };
    } catch (err: any) {
      console.error("❌ Gemini Vision Analysis failed:", err);
      throw new Error(`AI Analysis failed: ${err.message || "Unknown error"}`);
    }
  }

  /**
   * Handles follow-up interactive questions with chart & trade setup context,
   * yielding text chunks as they arrive so the caller can stream them onward.
   */
  async *followUpChatStream(options: FollowUpChatOptions): AsyncGenerator<string> {
    const { messages, analysisContext, image, model = GEMINI_MODEL } = options;

    if (!this.client) {
      const lastMsg = messages[messages.length - 1]?.content || "";
      const mockReply = `[Mock AI Analyst]: Regarding "${lastMsg}", price is currently holding above the key support pivot. Watch the invalidation level at ${
        analysisContext.bullishScenario?.invalidationLevel || "the specified invalidation level"
      } and watch for volume expansion on the 15m candle close.`;

      // Simulate token-by-token streaming for local/dev without an API key
      for (const word of mockReply.split(" ")) {
        await new Promise((resolve) => setTimeout(resolve, 35));
        yield word + " ";
      }
      return;
    }

    const client = this.client;
    const chatPrompt = buildFollowUpPrompt(analysisContext, messages);

    const parts: any[] = [];
    if (image) {
      parts.push({
        inlineData: {
          mimeType: image.mimeType,
          data: image.base64Data
        }
      });
    }
    parts.push({ text: chatPrompt });

    try {
      // Covers only the start of the stream, so a retry never repeats text
      const stream = await withGeminiRetry(() =>
        client.models.generateContentStream({
          model,
          contents: [
            {
              role: "user",
              parts
            }
          ],
          config: {
            systemInstruction: FOLLOW_UP_ANALYST_SYSTEM_PROMPT,
            temperature: 0.3
          }
        })
      );

      for await (const chunk of stream) {
        if (chunk.text) yield chunk.text;
      }
    } catch (err: any) {
      console.error("❌ Gemini Chat follow-up stream failed:", err);
      throw new Error(`AI Chat failed: ${err.message || "Unknown error"}`);
    }
  }

  /**
   * High-quality mock response for offline/preview development
   */
  private getMockAnalysis(assetHint?: string, timeframeHint?: string): AnalysisResponse {
    const isSub1h = timeframeHint && ["1m", "3m", "5m", "15m", "30m", "45m"].includes(timeframeHint.toLowerCase());

    if (isSub1h) {
      return {
        chartDetected: true,
        asset: assetHint || "BTC/USDT",
        timeframe: timeframeHint,
        verdict: "INVALID_TIMEFRAME",
        message: "Alpha is designed purely for swing trading and does not analyze timeframes under 1 hour. Please switch your chart to a higher timeframe of 1 hour or greater (ideally 4-hour or Daily) and scan again.",
        summary: "Chart timeframe (< 1 hour) is too low for swing trade analysis. Intraday noise obscures higher timeframe edge. Switch to 4h or Daily (1D) for swing setups.",
        timestamp: new Date().toISOString()
      };
    }

    return {
      chartDetected: true,
      asset: assetHint || "BTC/USDT",
      timeframe: timeframeHint || "4h",
      verdict: "BULLISH",
      summary: "4h bullish continuation: retest of prior range resistance as new support confluence with 50 EMA.",
      bullishScenario: {
        invalidationLevel: "62,800 (below 4h swing low)",
        keyLevelsToWatch: "Support: 64,000 | Resistance: 67,500 & 71,000"
      },
      technicalConfluences: {
        trend: "Strong Bullish Structure (Higher swing highs & lows on 4h/Daily)",
        patterns: "4h Bullish Flag / Ascending Triangle retest with long lower wicks",
        indicators: [
          "4h RSI(14) rebounding from 48 neutral support zone",
          "Price holding firmly above 50 and 200 EMAs on 4h timeframe",
          "MACD bullish cross with positive histogram expansion",
          "Daily volume profile showing value area high acceptance"
        ]
      },
      timestamp: new Date().toISOString()
    };
  }
}

export const aiGateway = new AIGateway();
