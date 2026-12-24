import {
  APICallError,
  NoObjectGeneratedError,
  Output,
  generateText,
  streamText,
  type TextStreamPart,
  type ToolSet
} from "ai";
import {
  AnalysisResponse,
  AnalysisResponseSchema
} from "@alpha/shared";
import { llm } from "./llm-provider.js";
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

// What a saved scan records as its model when the dev mock answered (no API key).
export const MOCK_MODEL = "mock";

// One LLM attempt, and how a failed one is retried. 429 is left out on purpose:
// it means the quota is used up, and a retry would spend more of it.
const LLM_RETRY = {
  // A scan attempt's limit; for chat, the longest wait for the next stream part.
  // This and the delays are in milliseconds.
  timeout: 60_000,
  attempts: 3, // the first call plus two retries
  initialDelay: 1_000,
  maxDelay: 4_000,
  statusCodes: [408, 500, 502, 503, 504, 529] // 529: Anthropic overloaded
};

// Sent with every call. The SDK's own retries stay off: nested inside withLlmRetry
// they would multiply the attempts. The token cap stops the SDK asking Anthropic for its 128k default.
const CALL_SETTINGS = { maxRetries: 0, maxOutputTokens: 8000 };

/**
 * The provider's safety filter blocked the prompt or the reply. Never retried: the same
 * request would be blocked again. Routes turn it into a fixed message.
 */
export class ContentBlockedError extends Error {
  constructor() {
    super("The provider's safety filter blocked the request or the reply");
    this.name = "ContentBlockedError";
  }
}

function timeoutError(): Error {
  return Object.assign(new Error(`No reply from the model within ${LLM_RETRY.timeout / 1000} s`), {
    name: "TimeoutError"
  });
}

function isRetryable(err: unknown): boolean {
  if (APICallError.isInstance(err)) {
    // No status: the request never got a reply (can't connect, or the connection dropped)
    if (err.statusCode === undefined) return true;
    if (LLM_RETRY.statusCodes.includes(err.statusCode)) return true;
    return err.cause instanceof Error && err.cause.message === "terminated";
  }
  if (!(err instanceof Error)) return false;
  // Only the timeouts abort an attempt (the SDK's, and openChatStream's).
  if (err.name === "TimeoutError" || err.name === "AbortError") return true;
  // Node's fetch when it can't connect or gets no reply ("fetch failed"), or loses
  // the connection partway through one ("terminated")
  return err instanceof TypeError && (err.message === "fetch failed" || err.message === "terminated");
}

/**
 * Owns every LLM retry (the SDK's are off, see CALL_SETTINGS).
 */
async function withLlmRetry<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (err) {
      if (attempt >= LLM_RETRY.attempts || !isRetryable(err)) throw err;

      const delay = Math.min(LLM_RETRY.initialDelay * 2 ** (attempt - 1), LLM_RETRY.maxDelay);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/**
 * An error's name, status and message, for the log and for the error the routes see.
 * The SDK's errors carry the whole request (screenshot, prompt, chat), so the
 * error object itself is never logged or attached as a `cause`.
 */
function describeError(err: unknown): string {
  if (!(err instanceof Error)) return "Unknown error";
  const status = APICallError.isInstance(err) && err.statusCode !== undefined ? ` ${err.statusCode}` : "";
  return `${err.name}${status}: ${err.message}`;
}

type ChatPart = TextStreamPart<ToolSet>;

/** A chat stream part's text; throws on a part that means the reply failed or was blocked. */
function textOf(part: ChatPart): string {
  if (part.type === "text-delta") return part.text;
  // A block doesn't throw or stream an error: the stream just finishes with this reason.
  if (part.type === "finish" && part.finishReason === "content-filter") throw new ContentBlockedError();
  if (part.type === "error") {
    throw part.error instanceof Error ? part.error : new Error("The reply stream reported an error");
  }
  // The SDK aborts the stream when no part arrives in time; nothing else aborts it.
  if (part.type === "abort") throw timeoutError();
  return "";
}

/**
 * Starts a chat stream and reads it up to its first text, so a failure before any
 * text can be retried and one after it never repeats text.
 * Its own timer covers the wait for the first text: the SDK's stream timeouts only
 * start once the provider answers, so a request that never gets a reply would hang.
 */
async function openChatStream(
  start: (abortSignal: AbortSignal) => AsyncIterator<ChatPart>
): Promise<{ firstText: string; rest: AsyncIterator<ChatPart> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(timeoutError()), LLM_RETRY.timeout);
  const stream = start(controller.signal);
  try {
    for (;;) {
      const { done, value } = await stream.next();
      if (done) throw new Error("The reply stream ended with no text");
      const text = textOf(value);
      if (text) return { firstText: text, rest: stream };
    }
  } catch (err) {
    await stream.return?.().catch(() => undefined);
    // An abort reports itself in many shapes; whichever came through, it was the timer.
    throw controller.signal.aborted ? timeoutError() : err;
  } finally {
    clearTimeout(timer);
  }
}

export interface AnalyzeChartOptions {
  image: ProcessedImage;
  assetHint?: string;
  timeframeHint?: string;
}

/** A validated analysis and the model that produced it (the configured model, or MOCK_MODEL in dev). */
export interface AnalyzeChartResult {
  analysis: AnalysisResponse;
  model: string;
}

export interface FollowUpChatOptions {
  // The scan's stored analysis and its recent messages, oldest first, both from the database
  analysisContext: AnalysisResponse;
  messages: PromptMessage[];
  image?: ProcessedImage;
}

/**
 * Multimodal AI gateway for chart analysis and follow-up chat, on the provider
 * chosen in the env file (services/llm-provider.ts).
 */
export class AIGateway {
  /**
   * Analyzes a financial chart screenshot and generates a structured Trade Setup
   */
  async analyzeChart(options: AnalyzeChartOptions): Promise<AnalyzeChartResult> {
    const { image, assetHint, timeframeHint } = options;

    // Fallback simulated response if no API key is configured in dev
    if (!llm) {
      console.info("ℹ️ No LLM API key configured — returning mock technical analysis response for dev");
      return { analysis: this.getMockAnalysis(assetHint, timeframeHint), model: MOCK_MODEL };
    }

    const { model, modelName, acceptsTemperature, hasJsonMode, providerOptions } = llm;
    const userPrompt = buildTechnicalAnalysisPrompt(assetHint, timeframeHint);

    try {
      let responseText: string;
      try {
        const result = await withLlmRetry(() =>
          generateText({
            model,
            instructions: TECHNICAL_ANALYST_SYSTEM_PROMPT,
            messages: [
              {
                role: "user",
                content: [
                  { type: "file", data: image.base64Data, mediaType: image.mimeType },
                  { type: "text", text: userPrompt }
                ]
              }
            ],
            // JSON mode where the provider has one. Anthropic's JSON comes from the prompt alone.
            ...(hasJsonMode ? { output: Output.json() } : {}),
            ...(acceptsTemperature ? { temperature: 0.1 } : {}),
            providerOptions,
            ...CALL_SETTINGS,
            timeout: LLM_RETRY.timeout
          })
        );
        // A block doesn't throw: the text is empty and the finish reason says why.
        if (result.finishReason === "content-filter") throw new ContentBlockedError();
        responseText = result.text;
      } catch (err) {
        // A reply the SDK couldn't parse (say, wrapped in code fences) is cleaned up below
        if (!NoObjectGeneratedError.isInstance(err)) throw err;
        if (err.finishReason === "content-filter") throw new ContentBlockedError();
        responseText = err.text ?? "";
      }

      if (!responseText) {
        throw new Error("Empty response received from the model");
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
      return { analysis: validatedResponse, model: modelName };
    } catch (err) {
      if (err instanceof ContentBlockedError) {
        console.warn("⚠️ Chart analysis blocked by the provider's safety filter");
        throw err;
      }
      const description = describeError(err);
      console.error(`❌ Chart analysis failed: ${description}`);
      throw new Error(`AI Analysis failed: ${description}`);
    }
  }

  /**
   * Handles follow-up interactive questions with chart & trade setup context,
   * yielding text chunks as they arrive so the caller can stream them onward.
   * Throws if the reply fails at any point, so a cut or empty reply is never saved.
   * A safety block throws ContentBlockedError, before or after text has been yielded.
   */
  async *followUpChatStream(options: FollowUpChatOptions): AsyncGenerator<string> {
    const { messages, analysisContext, image } = options;

    if (!llm) {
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

    const { model, acceptsTemperature, providerOptions } = llm;
    const chatPrompt = buildFollowUpPrompt(analysisContext, messages);

    const content: Array<
      { type: "file"; data: string; mediaType: string } | { type: "text"; text: string }
    > = [];
    if (image) {
      content.push({ type: "file", data: image.base64Data, mediaType: image.mimeType });
    }
    content.push({ type: "text", text: chatPrompt });

    let stream: AsyncIterator<ChatPart> | undefined;
    try {
      // Retries cover only the start of the stream, so a retry never repeats text
      const opened = await withLlmRetry(() =>
        openChatStream((abortSignal) =>
          streamText({
            model,
            instructions: FOLLOW_UP_ANALYST_SYSTEM_PROMPT,
            messages: [{ role: "user", content }],
            ...(acceptsTemperature ? { temperature: 0.3 } : {}),
            providerOptions,
            ...CALL_SETTINGS,
            abortSignal,
            // After the first text: the longest gap between stream parts, so a long reply
            // isn't cut while it is still arriving
            timeout: { chunkMs: LLM_RETRY.timeout },
            // The default handler logs the whole error, request included. Errors are read from the stream instead.
            onError: () => {}
          }).fullStream[Symbol.asyncIterator]()
        )
      );
      stream = opened.rest;
      yield opened.firstText;

      for (;;) {
        const { done, value } = await stream.next();
        if (done) return;
        const text = textOf(value);
        if (text) yield text;
      }
    } catch (err) {
      // Passed on as itself, so the route can tell a block (before or after text) from a failure
      if (err instanceof ContentBlockedError) {
        console.warn("⚠️ Chat reply blocked by the provider's safety filter");
        throw err;
      }
      const description = describeError(err);
      console.error(`❌ Chat follow-up stream failed: ${description}`);
      throw new Error(`AI Chat failed: ${description}`);
    } finally {
      // Ends the provider request too when the caller stops reading (client gone)
      await stream?.return?.().catch(() => undefined);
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
