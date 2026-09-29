/**
 * Alpha API Client
 * Connects Side Panel UI to Alpha Backend API (Fastify) via bearer-token auth.
 */
import {
  AnalysisResponse,
  AnalyzeRequest,
  ChatMessage,
  ChatRequest,
  UsageStatus,
  UserProfile,
} from "@alpha/shared";
import { getStorage, setStorage } from "../utils/storage";
import { requireEnv, DEV_DEFAULTS } from "../utils/env";

export class ApiClient {
  private static instance: ApiClient;

  public static getInstance(): ApiClient {
    if (!ApiClient.instance) {
      ApiClient.instance = new ApiClient();
    }
    return ApiClient.instance;
  }

  private getBackendUrl(): string {
    return requireEnv(import.meta.env.VITE_API_ORIGIN, "VITE_API_ORIGIN", DEV_DEFAULTS.apiOrigin).replace(
      /\/$/,
      ""
    );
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
    const backendUrl = this.getBackendUrl();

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
   * Follow-up conversational analysis / Q&A. The backend streams the reply
   * as plain text chunks; each chunk is handed to `onChunk` as it arrives,
   * and the full accumulated reply is also returned once the stream ends.
   */
  public async sendFollowUpMessageStream(
    messages: ChatMessage[],
    analysisContext: AnalysisResponse | undefined,
    imageDataUrl: string | undefined,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    const backendUrl = this.getBackendUrl();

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

    if (!response.ok || !response.body) {
      const errText = await response.text().catch(() => "Unknown server error");
      throw new Error(`Chat request failed (${response.status}): ${errText}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      if (chunk) {
        fullText += chunk;
        onChunk(chunk);
      }
    }

    return fullText;
  }

  /**
   * Validates the cached bearer token against the server rather than
   * trusting its mere presence in storage — it may have been revoked
   * elsewhere (website sign-out, natural expiry) without this extension
   * ever finding out. Returns `null` only on a definitive 401 (invalid
   * token); throws on network/server errors so the caller can distinguish
   * "actually signed out" from "couldn't check right now".
   */
  public async validateSession(): Promise<UserProfile | null> {
    const backendUrl = this.getBackendUrl();
    const headers = await this.getHeaders();

    const response = await fetch(`${backendUrl}/api/v1/user/me`, { headers });
    if (response.status === 401) return null;
    if (!response.ok) {
      throw new Error(`Failed to validate session (${response.status})`);
    }

    return response.json();
  }

  /**
   * Fetch current daily quota & scan consumption status from the backend,
   * caching it locally for immediate hydration on next side panel open.
   */
  public async fetchUsageStatus(): Promise<UsageStatus> {
    const backendUrl = this.getBackendUrl();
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
