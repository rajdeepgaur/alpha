/**
 * Alpha API Client
 * Connects Side Panel UI to Alpha Backend API (Fastify) via bearer-token auth.
 */
import {
  AnalysisResponse,
  AnalyzeRequest,
  ChatMessage,
  ChatRequest,
  ChatResponse,
  UsageStatus,
} from "@alpha/shared";
import { getStorage, setStorage } from "../utils/storage";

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
    const token = await getStorage("authToken");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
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

    // Clean base64 data prefix if present
    const base64Data = imageDataUrl.includes(",") ? imageDataUrl.split(",")[1] : imageDataUrl;

    const payload: AnalyzeRequest = {
      image: base64Data,
      mimeType: "image/png",
      timeframeHint,
      assetHint,
    };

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

    // Refresh daily usage status after successful scan
    this.fetchUsageStatus().catch(() => {});

    return data;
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

    const base64Data = imageDataUrl && imageDataUrl.includes(",")
      ? imageDataUrl.split(",")[1]
      : imageDataUrl;

    const payload: ChatRequest = {
      messages,
      analysisContext,
      image: base64Data,
    };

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
  }

  /**
   * Fetch current daily quota & scan consumption status from the backend,
   * caching it locally for immediate hydration on next side panel open.
   */
  public async fetchUsageStatus(): Promise<UsageStatus> {
    const backendUrl = await this.getBackendUrl();
    const headers = await this.getHeaders();

    const response = await fetch(`${backendUrl}/api/v1/user/usage`, { headers });
    if (!response.ok) {
      const cached = await getStorage("usageStatus");
      if (cached) return cached;
      throw new Error(`Failed to fetch usage status (${response.status})`);
    }

    const usage: UsageStatus = await response.json();
    await setStorage("usageStatus", usage);
    return usage;
  }
}

export const apiClient = ApiClient.getInstance();
