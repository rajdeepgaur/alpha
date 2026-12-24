/**
 * Alpha API Client
 * Connects Side Panel UI to Alpha Backend API (Fastify) via bearer-token auth.
 */
import {
  AnalyzeRequest,
  AnalyzeResponse,
  ChatRequest,
  ScanDetailResponse,
  ScanListResponse,
  UsageStatus,
  UserProfile,
} from "@alpha/shared";
import { getStorage, setStorage } from "../utils/storage";
import { requireEnv, DEV_DEFAULTS } from "../utils/env";

/**
 * Chat errors the side panel handles itself instead of showing the text:
 * - SCAN_NOT_FOUND: the scan is gone (deleted, or never this user's), so chat is unavailable.
 * - CHAT_DAILY_LIMIT_REACHED / RATE_LIMITED: the server's 429 codes.
 * None of these save the user's message on the server.
 */
export type ChatErrorCode = "SCAN_NOT_FOUND" | "CHAT_DAILY_LIMIT_REACHED" | "RATE_LIMITED";

/** An error whose `message` is safe to show in the panel as-is. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: ChatErrorCode
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const ANALYSIS_FAILED = "Analysis failed. Try again.";

/**
 * Shown when the server answers `422 CONTENT_BLOCKED` (the provider's safety filter
 * blocked the scan). The panel hides "Try again" for it: the same image would be blocked again.
 */
export const CONTENT_BLOCKED_MESSAGE = "This screenshot can't be analysed. Try a different chart.";
const CHAT_FAILED = "Couldn't send your message. Try again.";
const HISTORY_FAILED = "Couldn't load your history. Try again.";
const OPEN_FAILED = "Couldn't open this scan. Try again.";
const DELETE_FAILED = "Couldn't delete this scan. Check your connection and try again.";

/** The server's `{ error, message }` body, or empty fields when it isn't JSON. */
async function readErrorBody(response: Response): Promise<{ error?: string; message?: string }> {
  try {
    const body = await response.json();
    return {
      error: typeof body?.error === "string" ? body.error : undefined,
      message: typeof body?.message === "string" ? body.message : undefined,
    };
  } catch {
    return {};
  }
}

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

  /**
   * `fetch` with the stored bearer token. A 401 means the token is dead (signed
   * out elsewhere, expired, or an old unsigned one), so it's dropped here.
   */
  private async authedFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const token = await getStorage("authToken");
    // Only a request with a body says it's JSON: Fastify rejects an empty body
    // with that header (DELETE /scans/:id has none).
    const headers: Record<string, string> = {};
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;

    // Chrome would otherwise attach the website's session cookie (the extension has
    // host permission), and the server would accept that in place of a dead token.
    let response: Response;
    try {
      response = await fetch(url, { ...init, headers, credentials: "omit" });
    } catch {
      // Offline, or the server is down: fetch's own "Failed to fetch" means nothing to the user.
      throw new ApiError("Couldn't reach Alpha. Check your connection and try again.", 0);
    }
    if (response.status === 401 && token) await this.clearRejectedToken(token);
    return response;
  }

  /**
   * Clears the rejected token and its profile. The side panel watches
   * `authToken` in storage, resets its in-memory scan and shows sign-in once
   * it's gone.
   */
  private async clearRejectedToken(rejected: string): Promise<void> {
    // A fresh sign-in may have replaced the token while the request was in flight.
    if ((await getStorage("authToken")) !== rejected) return;

    await Promise.all([
      setStorage("authToken", null),
      setStorage("userProfile", null),
    ]);
  }

  /**
   * Request vision analysis of captured chart viewport
   */
  public async analyzeChart(
    imageDataUrl: string,
    timeframeHint?: string,
    assetHint?: string
  ): Promise<AnalyzeResponse> {
    const backendUrl = this.getBackendUrl();

    // Clean base64 data prefix if present
    const base64Data = imageDataUrl.includes(",") ? imageDataUrl.split(",")[1] : imageDataUrl;

    const payload: AnalyzeRequest = {
      image: base64Data,
      mimeType: "image/png",
      timeframeHint,
      assetHint,
    };

    const response = await this.authedFetch(`${backendUrl}/api/v1/analyze`, {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      // The server's messages are written for the user ("Analysis failed. Try again.").
      const { error, message } = await readErrorBody(response);
      if (error === "CONTENT_BLOCKED") throw new ApiError(CONTENT_BLOCKED_MESSAGE, response.status);
      throw new ApiError(message || ANALYSIS_FAILED, response.status);
    }

    const data: AnalyzeResponse = await response.json();

    // Refresh daily usage status after successful scan
    this.fetchUsageStatus().catch(() => {});

    return data;
  }

  /**
   * Sends one new message about a saved scan. The server loads the scan's
   * analysis and recent messages itself, so only the new message goes up.
   * The reply streams back as plain text chunks; each chunk is handed to
   * `onChunk` as it arrives, and the full reply is returned once the stream ends.
   * Throws an ApiError with a `code` for a missing scan and the two limits.
   */
  public async sendFollowUpMessageStream(
    scanId: string,
    message: string,
    imageDataUrl: string | undefined,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    const backendUrl = this.getBackendUrl();

    const base64Data = imageDataUrl && imageDataUrl.includes(",")
      ? imageDataUrl.split(",")[1]
      : imageDataUrl;

    const payload: ChatRequest = {
      scanId,
      message,
      image: base64Data,
    };

    const response = await this.authedFetch(`${backendUrl}/api/v1/chat`, {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!response.ok || !response.body) {
      throw await this.chatError(response);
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

  /** Maps a failed chat response to the error the side panel shows. */
  private async chatError(response: Response): Promise<ApiError> {
    if (response.status === 404) {
      return new ApiError("This scan is no longer saved. Scan again to chat about this chart.", 404, "SCAN_NOT_FOUND");
    }
    if (response.status === 429) {
      const { error } = await readErrorBody(response);
      if (error === "CHAT_DAILY_LIMIT_REACHED") {
        return new ApiError("Daily chat limit reached. Try again tomorrow.", 429, "CHAT_DAILY_LIMIT_REACHED");
      }
      return new ApiError("Too many messages. Wait a minute and try again.", 429, "RATE_LIMITED");
    }
    return new ApiError(CHAT_FAILED, response.status);
  }

  /**
   * One page of the user's saved scans, newest first. Pass the previous page's
   * `nextCursor` for the next page; it is null once there are no more.
   */
  public async listScans(cursor?: string): Promise<ScanListResponse> {
    const params = new URLSearchParams();
    if (cursor) params.set("cursor", cursor);
    const query = params.toString();

    const response = await this.authedFetch(`${this.getBackendUrl()}/api/v1/scans${query ? `?${query}` : ""}`);
    if (!response.ok) throw new ApiError(HISTORY_FAILED, response.status);

    return response.json();
  }

  /**
   * A saved scan with its stored analysis and its chat, oldest message first.
   * Throws an ApiError with status 404 when the scan is gone or isn't the user's.
   */
  public async getScan(id: string): Promise<ScanDetailResponse> {
    const response = await this.authedFetch(`${this.getBackendUrl()}/api/v1/scans/${encodeURIComponent(id)}`);
    if (!response.ok) throw new ApiError(OPEN_FAILED, response.status);

    return response.json();
  }

  /**
   * Deletes a saved scan and its chat. A 404 means it is already gone, which
   * counts as deleted.
   */
  public async deleteScan(id: string): Promise<void> {
    const response = await this.authedFetch(`${this.getBackendUrl()}/api/v1/scans/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok || response.status === 404) return;

    throw new ApiError(DELETE_FAILED, response.status);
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
    const response = await this.authedFetch(`${backendUrl}/api/v1/user/me`);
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
    const response = await this.authedFetch(`${backendUrl}/api/v1/user/usage`);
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
