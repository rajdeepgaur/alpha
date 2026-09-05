/**
 * Alpha API Client
 * Connects Side Panel UI to Alpha Backend API (Fastify) with BYOK & local fallback support.
 */
import {
  AnalysisResponse,
  AnalysisResponseSchema,
  AnalyzeRequest,
  ChatMessage,
  ChatRequest,
  ChatResponse,
  UsageStatus,
} from "@alpha/shared";
import { getStorage } from "../utils/storage";

export class ApiClient {
  private static instance: ApiClient;

  public static getInstance(): ApiClient {
    if (!ApiClient.instance) {
      ApiClient.instance = new ApiClient();
    }
    return ApiClient.instance;
  }

  private async getBackendUrl(): Promise<string> {
    const url = await getStorage("backendUrl");
    return (url || "http://localhost:3001").replace(/\/$/, "");
  }

  private async getHeaders(): Promise<Record<string, string>> {
    return {
      "Content-Type": "application/json",
    };
  }

  /**
   * Request vision analysis of captured chart viewport
   */
  public async analyzeChart(
    imageDataUrl: string,
    timeframeHint?: string,
    assetHint?: string
  ): Promise<AnalysisResponse> {
    const backendUrl = await this.getBackendUrl();
    const useByok = await getStorage("useByok");
    const byokKey = await getStorage("byokApiKey");

    // Clean base64 data prefix if present
    const base64Data = imageDataUrl.includes(",") ? imageDataUrl.split(",")[1] : imageDataUrl;

    // Check if user explicitly wants BYOK direct Gemini 2.0 Vision mode
    if (useByok && byokKey && byokKey.trim().length > 0) {
      return this.analyzeWithDirectGemini(base64Data, byokKey.trim(), timeframeHint, assetHint);
    }

    const payload: AnalyzeRequest = {
      image: base64Data,
      mimeType: "image/png",
      timeframeHint,
      assetHint,
    };

    try {
      const headers = await this.getHeaders();
      const response = await fetch(`${backendUrl}/api/v1/analyze`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Unknown server error");
        throw new Error(`Server analysis failed (${response.status}): ${errorText}`);
      }

      const data: AnalysisResponse = await response.json();
      return data;

      // Refresh daily usage status after successful scan
      this.fetchUsageStatus().catch(() => {});

      return data;
    } catch (err: any) {
      // If backend is unreachable and user has a BYOK key set, fallback automatically
      if (byokKey && byokKey.trim().length > 0 && err.message.includes("Failed to fetch")) {
        console.warn("Backend unreachable, falling back to direct Gemini BYOK mode...");
        return this.analyzeWithDirectGemini(base64Data, byokKey.trim(), timeframeHint, assetHint);
      }
      throw err;
    }
  }

  /**
   * Follow-up conversational analysis / Q&A
   */
  public async sendFollowUpMessage(
    messages: ChatMessage[],
    analysisContext?: AnalysisResponse,
    imageDataUrl?: string
  ): Promise<string> {
    const backendUrl = await this.getBackendUrl();
    const useByok = await getStorage("useByok");
    const byokKey = await getStorage("byokApiKey");

    const base64Data = imageDataUrl && imageDataUrl.includes(",")
      ? imageDataUrl.split(",")[1]
      : imageDataUrl;

    if (useByok && byokKey && byokKey.trim().length > 0) {
      return this.chatWithDirectGemini(messages, byokKey.trim(), analysisContext);
    }

    const payload: ChatRequest = {
      messages,
      analysisContext,
      image: base64Data,
    };

    try {
      const headers = await this.getHeaders();
      const response = await fetch(`${backendUrl}/api/v1/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Chat request failed (${response.status}): ${errText}`);
      }

      const data: ChatResponse = await response.json();
      return data.reply;
    } catch (err: any) {
      if (byokKey && byokKey.trim().length > 0 && err.message.includes("Failed to fetch")) {
        return this.chatWithDirectGemini(messages, byokKey.trim(), analysisContext);
      }
      throw err;
    }
  }

  /**
   * Fetch current daily quota & scan consumption status
   */
  public async fetchUsageStatus(): Promise<UsageStatus> {
    const cached = await getStorage("usageStatus");
    return (
      cached || {
        userId: "trader",
        date: new Date().toISOString().slice(0, 10),
        scanCount: 0,
        maxDailyScans: 2,
        scansRemaining: 2,
        isPro: false,
      }
    );
  }

  /**
   * Direct Gemini 2.0 Flash Vision fallback when user supplies BYOK API Key
   */
  private async analyzeWithDirectGemini(
    imageBase64: string,
    apiKey: string,
    _timeframeHint?: string,
    _assetHint?: string
  ): Promise<AnalysisResponse> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

    const prompt = `You are "Alpha", an elite Swing Trading Technical Market Analyst assistant.
Analyze the provided high-definition screenshot of the user's active browser tab.

CRITICAL RULES:
1. PURE SWING TRADING: Base analysis 100% on price action, candlesticks, higher timeframe market structure, key swing levels, and indicators. Disregard fundamentals and news.
2. STEP 1 — VALIDATION:
   - If NO financial price chart is clearly visible, return:
     {"chartDetected": false, "verdict": "NO_CHART", "message": "I need a chart to assist you with entry position."}
3. STEP 2 — STRICT < 1 HOUR TIMEFRAME REJECTION:
   - Identify the chart timeframe visually (e.g. 1m, 5m, 15m, 30m, 1h, 4h, 1D).
   - If the timeframe is LESS THAN 1 HOUR (< 1h):
     Alpha strictly refuses to analyze sub-1-hour charts. Return IMMEDIATELY:
     {
       "chartDetected": true,
       "asset": "IDENTIFIED_ASSET",
       "timeframe": "IDENTIFIED_TIMEFRAME",
       "verdict": "INVALID_TIMEFRAME",
       "message": "Alpha is designed purely for swing trading and does not analyze timeframes under 1 hour. Please switch your chart to a higher timeframe of 1 hour or greater (ideally 4-hour or Daily) and scan again.",
       "summary": "Chart timeframe (< 1 hour) is too low for swing trade analysis. Intraday noise obscures higher timeframe edge. Switch to 4h or Daily (1D) for swing setups."
     }
4. STEP 3 — VERDICT (For Timeframes >= 1 Hour Only):
   - Output ONE verdict: "BUY" | "SELL" | "AVOID" for swing trade setups.
5. STEP 4 — SWING TRADE EXECUTION:
   - Provide Entry Zone, Stop Loss, Target 1 (TP1), Target 2 (TP2), and Risk:Reward Ratio (min 1:2.0).

Return ONLY a valid JSON object matching the required schema.`;

    const body = {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: "image/png",
                data: imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Direct Gemini API call failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    const contentText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!contentText) {
      throw new Error("No response returned by Gemini model.");
    }

    let cleaned = contentText.trim();
    if (cleaned.startsWith("```json")) {
      cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    const parsed = JSON.parse(cleaned);
    return AnalysisResponseSchema.parse(parsed);
  }

  /**
   * Direct Gemini chat fallback
   */
  private async chatWithDirectGemini(
    messages: ChatMessage[],
    apiKey: string,
    context?: AnalysisResponse
  ): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

    const systemInstruction = `You are Alpha, a technical market analyst assistant.
Answer the user's follow-up questions strictly from a technical analysis perspective.
Context of current chart: ${context ? JSON.stringify(context) : "No context"}`;

    const contents = [
      {
        role: "user",
        parts: [{ text: systemInstruction }],
      },
      ...messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
    ];

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents }),
    });

    if (!res.ok) throw new Error("Gemini Chat failed: " + (await res.text()));
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "No reply generated.";
  }
}

export const apiClient = ApiClient.getInstance();
