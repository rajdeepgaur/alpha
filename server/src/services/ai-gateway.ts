import { GoogleGenAI } from "@google/genai";
import {
  AnalysisResponse,
  AnalysisResponseSchema,
  ChatMessage
} from "@alpha/shared";
import { env } from "../config/env.js";
import {
  TECHNICAL_ANALYST_SYSTEM_PROMPT,
  buildTechnicalAnalysisPrompt
} from "../prompts/technical-analyst.js";
import {
  FOLLOW_UP_ANALYST_SYSTEM_PROMPT,
  buildFollowUpPrompt
} from "../prompts/follow-up-analyst.js";
import { ProcessedImage } from "./image-processor.js";

export interface AnalyzeChartOptions {
  image: ProcessedImage;
  assetHint?: string;
  timeframeHint?: string;
  model?: string;
}

export interface FollowUpChatOptions {
  messages: ChatMessage[];
  analysisContext?: AnalysisResponse;
  image?: ProcessedImage;
  model?: string;
}

/**
 * Multimodal AI Gateway for Technical Chart Analysis powered by Gemini 2.0
 */
export class AIGateway {
  private client: GoogleGenAI | null = null;

  constructor() {
    if (env.GEMINI_API_KEY && env.GEMINI_API_KEY !== "your_gemini_api_key_here") {
      try {
        this.client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
      } catch (err) {
        console.warn("⚠️ Failed to initialize GoogleGenAI client:", err);
      }
    }
  }

  /**
   * Analyzes a financial chart screenshot and generates a structured Trade Setup
   */
  async analyzeChart(options: AnalyzeChartOptions): Promise<AnalysisResponse> {
    const { image, assetHint, timeframeHint, model = "gemini-3.5-flash-lite" } = options;

    // Fallback simulated response if no API key is configured in dev
    if (!this.client) {
      console.info("ℹ️ No GEMINI_API_KEY configured — returning mock technical analysis response for dev");
      return this.getMockAnalysis(assetHint, timeframeHint);
    }

    const userPrompt = buildTechnicalAnalysisPrompt(assetHint, timeframeHint);

    try {
      const response = await this.client.models.generateContent({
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
      });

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
      return validatedResponse;
    } catch (err: any) {
      console.error("❌ Gemini Vision Analysis failed:", err);
      throw new Error(`AI Analysis failed: ${err.message || "Unknown error"}`);
    }
  }

  /**
   * Handles follow-up interactive questions with chart & trade setup context
   */
  async followUpChat(options: FollowUpChatOptions): Promise<string> {
    const { messages, analysisContext, image, model = "gemini-3.5-flash-lite" } = options;

    if (!this.client) {
      const lastMsg = messages[messages.length - 1]?.content || "";
      return `[Mock AI Analyst]: Regarding "${lastMsg}", price is currently holding above the key support pivot. Maintain your stop loss at ${
        analysisContext?.tradeSetup?.stopLoss || "the specified invalidation level"
      } and watch for volume expansion on the 15m candle close.`;
    }

    const chatPrompt = buildFollowUpPrompt(messages, analysisContext);

    try {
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

      const response = await this.client.models.generateContent({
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
      });

      return response.text || "No response received from technical analyst.";
    } catch (err: any) {
      console.error("❌ Gemini Chat follow-up failed:", err);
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
        confidenceScore: 90,
        message: "Alpha is designed purely for swing trading and does not analyze timeframes under 1 hour. Please switch your chart to a higher timeframe of 1 hour or greater (ideally 4-hour or Daily) and scan again.",
        summary: "Chart timeframe (< 1 hour) is too low for swing trade analysis. Intraday noise obscures higher timeframe edge. Switch to 4h or Daily (1D) for swing setups.",
        timestamp: new Date().toISOString()
      };
    }

    return {
      chartDetected: true,
      asset: assetHint || "BTC/USDT",
      timeframe: timeframeHint || "4h",
      verdict: "BUY",
      confidenceScore: 88,
      summary: "High-probability 4h swing trade setup: Bullish retest of prior range resistance as new support confluence with 50 EMA.",
      tradeSetup: {
        entryZone: "64,250 - 64,500",
        stopLoss: "62,800 (below 4h swing low)",
        target1: "67,500 (major swing pivot)",
        target2: "71,000 (macro liquidity pool)",
        riskRewardRatio: "1:2.8"
      },
      technicalConfluences: {
        trend: "Strong Bullish Structure (Higher swing highs & lows on 4h/Daily)",
        keyLevels: "Support: 64,000 | Resistance: 67,500 & 71,000",
        patterns: "4h Bullish Flag / Ascending Triangle retest with long lower wicks",
        indicators: [
          "4h RSI(14) rebounding from 48 neutral support zone",
          "Price holding firmly above 50 and 200 EMAs on 4h timeframe",
          "MACD bullish cross with positive histogram expansion",
          "Daily volume profile showing value area high acceptance"
        ]
      },
      invalidationCriteria: "A 4-hour candle close below 62,800 invalidates this swing trade setup.",
      timestamp: new Date().toISOString()
    };
  }
}

export const aiGateway = new AIGateway();
