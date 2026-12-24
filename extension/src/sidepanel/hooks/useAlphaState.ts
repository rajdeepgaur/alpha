/**
 * Alpha Side Panel State Hook
 * Centralized, idiomatic Preact hook managing all side panel state and service interactions.
 * Scans, chats, screenshots and the History list live only in memory while the
 * panel is open; chrome.storage.local holds just the sign-in and usage.
 *
 * The panel shows one active scan (or the empty New scan state when there is
 * none): a fresh scan, or one opened from History. History is a drawer over it,
 * and whether the drawer is open is separate state. A scan that is still running
 * is tracked apart from the active scan, so opening a past scan moves it to the
 * background instead of stopping it.
 */
import { useState, useEffect, useCallback, useRef } from "preact/hooks";
import type {
  AnalysisResponse,
  AnalyzeResponse,
  ChatMessage,
  ScanListResponse,
  ScanSummary,
  UserProfile,
  UsageStatus,
} from "@alpha/shared";
import { getAllStorage, getStorage, setStorage } from "../../utils/storage";
import { captureActiveTab } from "../../utils/capture";
import { apiClient, ApiError } from "../../services/api-client";
import { requireEnv, DEV_DEFAULTS } from "../../utils/env";

export type AuthStatus = "checking" | "authenticated" | "unauthenticated";

/**
 * Whether the chat input can be used:
 * - "unavailable": no saved scan to chat about (the save failed, or the scan was deleted)
 * - "daily-limit": the server's daily chat limit was hit today (UTC)
 */
export type ChatStatus = "ready" | "unavailable" | "daily-limit";

/**
 * What the active scan is showing. "opening", "open-error" and "gone" (a 404:
 * deleted, maybe elsewhere) belong to a scan picked from History.
 */
export type ActiveStatus = "scanning" | "analyzed" | "no-chart" | "error" | "opening" | "open-error" | "gone";

/** The one scan the panel shows, with its chat. */
export interface ActiveScan {
  /** The active-scan counter when this slot was set; ChatBox is keyed by it. */
  key: number;
  status: ActiveStatus;
  /** Picked from History: the scan row shows its date and no price. */
  fromHistory: boolean;
  /** The History row it was picked from, so the scan row fills while it opens. */
  summary: ScanSummary | null;
  /** The saved scan's id; null for an unsaved or failed scan. */
  scanId: string | null;
  analysis: AnalysisResponse | null;
  errorMessage: string | null;
  /** The screenshot chat sends with each message; without one, chat is text-only. */
  image: string | null;
  messages: ChatMessage[];
  isChatLoading: boolean;
  streamingMessageId: string | null;
  /** Chat answered 404: the scan was deleted elsewhere. */
  isChatGone: boolean;
}

export type HistoryStatus = "idle" | "loading" | "loaded" | "error";

/**
 * The History list, cached in memory. `epoch` goes up whenever the whole list
 * is replaced, so a Load more that was running for the old list is ignored.
 */
interface HistoryCache {
  status: HistoryStatus;
  items: ScanSummary[];
  cursor: string | null;
  epoch: number;
  isLoadingMore: boolean;
  loadMoreFailed: boolean;
}

const EMPTY_HISTORY: Omit<HistoryCache, "epoch"> = {
  status: "idle",
  items: [],
  cursor: null,
  isLoadingMore: false,
  loadMoreFailed: false,
};

/** What a delete from the History list came to; "signed-out" is a 401, which the sign-in flow handles. */
export type DeleteResult = "deleted" | "failed" | "signed-out";

/** The UTC day the daily chat limit counts in, e.g. "2026-12-18". */
function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

export type ToastTone = "teal" | "red";

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

/** Screenshots kept in memory for the most recent scans, so chat can still send them. */
const MAX_SCREENSHOTS = 5;

// Matches manifest.config.ts's externally_connectable entry, both driven by
// VITE_WEB_ORIGIN (see extension/.env.example).
const ALPHA_WEB_ORIGIN = requireEnv(import.meta.env.VITE_WEB_ORIGIN, "VITE_WEB_ORIGIN", DEV_DEFAULTS.webOrigin);

function newSlot(key: number, fields: Partial<ActiveScan> & Pick<ActiveScan, "status">): ActiveScan {
  return {
    key,
    fromHistory: false,
    summary: null,
    scanId: null,
    analysis: null,
    errorMessage: null,
    image: null,
    messages: [],
    isChatLoading: false,
    streamingMessageId: null,
    isChatGone: false,
    ...fields,
  };
}

/** "ETERNAL 1D scan finished. It's in History.", leaving out what couldn't be read. */
function savedToastMessage(analysis: AnalysisResponse): string {
  const name = [analysis.asset, analysis.timeframe].filter(Boolean).join(" ");
  return `${name ? `${name} scan` : "Scan"} finished. It's in History.`;
}

/**
 * A failed scan's toast. "It wasn't counted" only when that is sure: the
 * capture failed, or the server answered with a 500 or a 4xx. With no answer,
 * or a 502 to 504, the server may still have counted it.
 */
function failedToastMessage(err: unknown, captureFailed: boolean): string {
  if (captureFailed) return "Scan failed. It wasn't counted.";
  const status = err instanceof ApiError ? err.status : 0;
  const notCounted = status === 500 || (status >= 400 && status < 500);
  return notCounted ? "Scan failed. It wasn't counted." : "Scan failed.";
}

/**
 * Merges a fresh first page into the cached list: the page goes on top and the
 * cached rows after its last row stay, with their cursor, so pages from Load
 * more are kept. If its last row isn't cached, or it is the only page, the whole
 * list and cursor are replaced, and a Load more still running is ignored.
 */
function mergeFirstPage(prev: HistoryCache, page: ScanListResponse): HistoryCache {
  const last = page.items[page.items.length - 1];
  const index = prev.status === "loaded" && last ? prev.items.findIndex((item) => item.id === last.id) : -1;

  if (index === -1 || page.nextCursor === null) {
    return {
      status: "loaded",
      items: page.items,
      cursor: page.nextCursor,
      epoch: prev.epoch + 1,
      isLoadingMore: false,
      loadMoreFailed: false,
    };
  }

  const onPage = new Set(page.items.map((item) => item.id));
  return {
    ...prev,
    status: "loaded",
    items: [...page.items, ...prev.items.slice(index + 1).filter((item) => !onPage.has(item.id))],
  };
}

export function useAlphaState() {
  const [active, setActive] = useState<ActiveScan | null>(null);
  const [isScanRunning, setIsScanRunning] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [history, setHistory] = useState<HistoryCache>({ ...EMPTY_HISTORY, epoch: 0 });

  // The UTC day a 429 CHAT_DAILY_LIMIT_REACHED came back; the limit resets at 00:00 UTC.
  const [chatLimitDay, setChatLimitDay] = useState<string | null>(null);
  // Set by a 429 RATE_LIMITED; cleared by the next successful send.
  const [isChatRateLimited, setIsChatRateLimited] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Late results. Requests note these counters when they start:
  // - account: up on every account change. A scan from the old account is ignored completely.
  // - active scan: up whenever the slot changes (triggerScan, retryScan, openScan,
  //   newScan, deleting the active scan, an account change). A scan whose slot
  //   changed finishes in the background; an open or chat request is ignored.
  const accountRef = useRef(0);
  const activeCounterRef = useRef(0);

  // Up on every row added or removed by the user's own actions. A first-page
  // request that saw it change is discarded and sent again, so a deleted scan
  // can't come back and a new one can't vanish.
  const listChangeRef = useRef(0);
  // The first-page request in flight, if any; a second one waits for it.
  const firstPageRef = useRef<Promise<void> | null>(null);
  // Deleted this session, so a Load more page that was already running can't bring them back.
  const deletedIdsRef = useRef<Set<string>>(new Set());

  // scanId → screenshot for the most recent saved scans, oldest first. Memory only.
  const screenshotsRef = useRef<Map<string, string>>(new Map());

  const activeRef = useRef<ActiveScan | null>(active);
  activeRef.current = active;

  const isScanRunningRef = useRef(isScanRunning);
  isScanRunningRef.current = isScanRunning;

  const historyRef = useRef<HistoryCache>(history);
  historyRef.current = history;

  const chatLimitDayRef = useRef<string | null>(chatLimitDay);
  chatLimitDayRef.current = chatLimitDay;

  const isChatLimitReached = chatLimitDay === utcDay();

  const chatStatus: ChatStatus =
    !active?.scanId || active.isChatGone ? "unavailable" : isChatLimitReached ? "daily-limit" : "ready";

  // The History row marked "Open now": none on New scan or while a new scan is running.
  const activeRowId =
    active && active.status !== "scanning" ? active.scanId ?? active.summary?.id ?? null : null;

  // Toast notification helper
  const showToast = useCallback((message: string, tone: ToastTone = "teal", durationMs = 2500) => {
    const id = "toast_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    setToasts((prev) => [...prev, { id, message, tone }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  }, []);

  /** Sets the active slot; open and chat requests for the old one are ignored from here on. */
  const replaceActive = useCallback((build: ((key: number) => ActiveScan) | null) => {
    const key = ++activeCounterRef.current;
    setActive(build ? build(key) : null);
    return key;
  }, []);

  /** Updates the active slot only if it is still the one with this key. */
  const updateActive = useCallback((key: number, update: (slot: ActiveScan) => ActiveScan) => {
    setActive((prev) => (prev && prev.key === key ? update(prev) : prev));
  }, []);

  const rememberScreenshot = useCallback((scanId: string, image: string) => {
    const map = screenshotsRef.current;
    map.delete(scanId);
    map.set(scanId, image);
    while (map.size > MAX_SCREENSHOTS) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }, []);

  /** Puts a just-saved scan on top, from the analyze response; the next refresh brings the server's values. */
  const addHistoryRow = useCallback((scanId: string, analysis: AnalysisResponse) => {
    listChangeRef.current++;
    const row: ScanSummary = {
      id: scanId,
      asset: analysis.asset ?? null,
      timeframe: analysis.timeframe ?? null,
      verdict: analysis.verdict,
      summary: analysis.summary ?? null,
      createdAt: new Date().toISOString(),
      messageCount: 0,
    };
    setHistory((prev) => ({ ...prev, items: [row, ...prev.items.filter((item) => item.id !== scanId)] }));
  }, []);

  /**
   * Requests the first page of History, unless one is already running, and
   * merges it into the cache. With no cached list a failure shows Load error;
   * with one, it is kept and nothing is shown.
   */
  const loadFirstPage = useCallback((): Promise<void> => {
    if (firstPageRef.current) return firstPageRef.current;
    const account = accountRef.current;

    const run = async () => {
      // A row added or removed while the request ran: discard it and ask again.
      for (;;) {
        const listChange = listChangeRef.current;
        let page: ScanListResponse;
        try {
          page = await apiClient.listScans();
        } catch (err) {
          if (account !== accountRef.current) return;
          console.error("History load failed:", err);
          setHistory((prev) => (prev.status === "loaded" ? prev : { ...prev, status: "error" }));
          return;
        }
        if (account !== accountRef.current) return;
        if (listChange !== listChangeRef.current) continue;
        setHistory((prev) => mergeFirstPage(prev, page));
        return;
      }
    };

    const request = run().finally(() => {
      if (firstPageRef.current === request) firstPageRef.current = null;
    });
    firstPageRef.current = request;
    return request;
  }, []);

  /**
   * Removes a row the user's own action removed (a delete, or a 404 from open or chat).
   * If that empties the loaded rows while there are more on the server, there is no
   * cached list any more: skeletons show and the first page is requested again.
   */
  const removeHistoryRow = useCallback(
    (id: string) => {
      listChangeRef.current++;
      deletedIdsRef.current.add(id);
      screenshotsRef.current.delete(id);

      // Every row deleted this session is in deletedIdsRef already, so two removes
      // before the next render agree on whether the list is now empty.
      const deleted = deletedIdsRef.current;
      const isEmptied = (cache: HistoryCache) =>
        cache.status === "loaded" && cache.cursor !== null && cache.items.every((item) => deleted.has(item.id));

      const reload = isEmptied(historyRef.current);
      setHistory((prev) =>
        isEmptied(prev)
          ? { ...EMPTY_HISTORY, status: "loading", epoch: prev.epoch + 1 }
          : { ...prev, items: prev.items.filter((item) => item.id !== id) }
      );
      if (reload) loadFirstPage();
    },
    [loadFirstPage]
  );

  /** The first load, or Retry on Load error: skeletons show until it ends. */
  const loadHistory = useCallback(() => {
    setHistory((prev) => (prev.status === "loaded" ? prev : { ...prev, status: "loading" }));
    loadFirstPage();
  }, [loadFirstPage]);

  // Drops everything that belongs to the account: the active scan, the running
  // scan, the screenshots, the History list, the drawer and the chat-limit state.
  // Runs on every sign-out and before a newly signed-in account is shown.
  // Requests still in flight for the old account are ignored.
  const resetScanState = useCallback(() => {
    accountRef.current++;
    activeCounterRef.current++;
    listChangeRef.current++;
    firstPageRef.current = null;
    deletedIdsRef.current = new Set();
    screenshotsRef.current = new Map();
    isScanRunningRef.current = false;

    setActive(null);
    setIsScanRunning(false);
    setIsDrawerOpen(false);
    setHistory((prev) => ({ ...EMPTY_HISTORY, epoch: prev.epoch + 1 }));
    setChatLimitDay(null);
    setIsChatRateLimited(false);
  }, []);

  // Resets in-memory state only — used when storage has already been
  // cleared by something else (the sign-out sync handler in
  // service-worker.ts, or clearAuthedState below), so this never re-writes
  // storage and can't re-trigger the onChanged listener that called it.
  const resetAuthedState = useCallback(() => {
    resetScanState();
    setUser(null);
    setAuthStatus("unauthenticated");
  }, [resetScanState]);

  // Clears the signed-in identity — used both on an explicit sign-out and
  // when the stored token turns out to be invalid.
  const clearAuthedState = useCallback(async () => {
    resetAuthedState();
    await Promise.all([setStorage("authToken", null), setStorage("userProfile", null)]);
  }, [resetAuthedState]);

  // Hydrate persisted state on mount
  useEffect(() => {
    async function loadInitialState() {
      try {
        const storage = await getAllStorage();
        if (storage.usageStatus) setUsage(storage.usageStatus);

        if (!storage.authToken) {
          setAuthStatus("unauthenticated");
          return;
        }

        // Validate the cached token against the server rather than trusting
        // its mere presence — it may have been revoked elsewhere (website
        // sign-out, natural expiry) without this extension ever finding out.
        setAuthStatus("checking");

        let profile: UserProfile | null;
        try {
          profile = await apiClient.validateSession();
        } catch (err) {
          // Couldn't confirm either way (network/server error, not a 401) —
          // fall back to the cached profile rather than bouncing a possibly
          // still-valid user to the sign-in screen.
          console.error("Session validation failed (treating as offline):", err);
          profile = storage.userProfile ?? null;
        }

        if (!profile) {
          await clearAuthedState();
          return;
        }

        setUser(profile);
        await setStorage("userProfile", profile);
        setAuthStatus("authenticated");

        apiClient.fetchUsageStatus().then(setUsage).catch(console.error);
        loadHistory();
      } catch (err) {
        console.error("Failed to load initial state from storage:", err);
      }
    }

    loadInitialState();
  }, [clearAuthedState, loadHistory]);

  // React to auth events arriving asynchronously from the service worker
  // (chrome.runtime.onMessageExternal) while the side panel is open — a
  // fresh sign-in or sign-out relayed from the website.
  useEffect(() => {
    function handleStorageChange(changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) {
      if (areaName !== "local") return;
      if (!("authToken" in changes)) return;

      if (changes.authToken.newValue) {
        // Signed in (fresh handoff) — the accompanying userProfile change
        // fires alongside this in the same batch. It may be a different
        // account than the one before, with no sign-out in between, so the
        // previous account's scans go first.
        const profile = changes.userProfile?.newValue as UserProfile | undefined;
        resetScanState();
        setUser(profile ?? null);
        setAuthStatus("authenticated");
        apiClient.fetchUsageStatus().then(setUsage).catch(console.error);
        loadHistory();
      } else {
        // Storage is already cleared by whatever caused this — the website's
        // sign-out sync push, or this extension's own signOut() below — so
        // only the in-memory state needs resetting here.
        resetAuthedState();
      }
    }

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, [resetScanState, resetAuthedState, loadHistory]);

  /**
   * Runs one scan: captures the tab (or re-sends `retryImage`) and analyzes it.
   * The scan starts as the active one. If the slot changes before it ends, it
   * finishes in the background: the active scan and the drawer don't change,
   * and a toast says how it ended. If the account changes, the result is
   * ignored completely.
   */
  const runScan = useCallback(
    async (retryImage: string | null) => {
      if (isScanRunningRef.current) return;
      const account = accountRef.current;
      const isOtherAccount = () => account !== accountRef.current;

      isScanRunningRef.current = true;
      setIsScanRunning(true);
      const key = replaceActive((k) => newSlot(k, { status: "scanning", image: retryImage }));
      const isForeground = () => key === activeCounterRef.current;

      let image = retryImage;
      try {
        if (!image) {
          const captureResult = await captureActiveTab();
          if (isOtherAccount()) return;
          if (!captureResult.ok || !captureResult.dataUrl) {
            const message = captureResult.error || "Failed to capture active tab.";
            if (isForeground()) {
              updateActive(key, (slot) => ({ ...slot, status: "error", errorMessage: message, image: null }));
            } else {
              showToast(failedToastMessage(null, true), "red");
            }
            return;
          }
          image = captureResult.dataUrl;
          updateActive(key, (slot) => ({ ...slot, image }));
        }

        let result: AnalyzeResponse;
        try {
          result = await apiClient.analyzeChart(image);
        } catch (err: any) {
          if (isOtherAccount()) return;
          console.error("Scan error:", err);
          if (isForeground()) {
            const message = err?.message || "An unexpected error occurred during scan.";
            updateActive(key, (slot) => ({ ...slot, status: "error", errorMessage: message }));
          } else {
            showToast(failedToastMessage(err, false), "red");
          }
          return;
        }
        if (isOtherAccount()) return;

        // The scanId is kept beside the analysis, not inside it.
        const { scanId: savedScanId, ...analysisOnly } = result;
        const scanId = savedScanId ?? null;
        const isNoChart = !analysisOnly.chartDetected || analysisOnly.verdict === "NO_CHART";
        const analysis: AnalysisResponse = isNoChart
          ? analysisOnly
          : { ...analysisOnly, timestamp: new Date().toISOString() };

        if (scanId) {
          rememberScreenshot(scanId, image);
          addHistoryRow(scanId, analysis);
        }

        if (isForeground()) {
          updateActive(key, (slot) =>
            isNoChart
              ? { ...slot, status: "no-chart", analysis, scanId: null }
              : { ...slot, status: "analyzed", analysis, scanId }
          );
        } else if (scanId) {
          showToast(savedToastMessage(analysis), "teal");
        } else {
          // Nothing is in History, though these scans do count.
          const message = isNoChart
            ? "No chart found. Nothing was saved."
            : analysis.verdict === "INVALID_TIMEFRAME"
              ? "Timeframe below 1 hour. Nothing was saved."
              : "Scan finished but couldn't be saved.";
          showToast(message, "red");
        }

        // A failure here must not replace the scan result
        apiClient
          .fetchUsageStatus()
          .then((status) => {
            if (!isOtherAccount()) setUsage(status);
          })
          .catch(console.error);
      } finally {
        // A new account's own running state is not this scan's to change.
        if (!isOtherAccount()) {
          isScanRunningRef.current = false;
          setIsScanRunning(false);
        }
      }
    },
    [replaceActive, updateActive, rememberScreenshot, addHistoryRow, showToast]
  );

  // Action: Scan Current Chart Tab. Never runs a second scan while one is running.
  const triggerScan = useCallback(() => runScan(null), [runScan]);

  // Action: "Try again" on the scan-failed screen. Re-sends the image held in
  // memory without capturing the tab again, so it works even if the
  // active tab has changed. A failed analysis is refunded by the server, so a
  // retry uses up a scan only when it succeeds.
  const retryScan = useCallback(() => {
    const image = activeRef.current?.status === "error" ? activeRef.current.image : null;
    if (image) runScan(image);
  }, [runScan]);

  // Action: the header's New scan button. Shows Ready to Scan; never starts a scan.
  const newScan = useCallback(() => {
    if (isScanRunningRef.current) return;
    replaceActive(null);
  }, [replaceActive]);

  // Action: send one follow-up message about the active scan. Only the new
  // message goes to the server, which owns the scan's chat; the scan's
  // screenshot goes with it when the panel still has one. The reply streams in
  // token-by-token into a placeholder message. If the active scan changes
  // meanwhile, the rest of the reply is ignored here; the request isn't
  // aborted, so the server still saves it with its own scan.
  // Resolves to false when the message was not taken (rate limited, daily
  // limit, scan gone, or chat unavailable), so the caller can keep the text.
  const sendMessage = useCallback(
    async (text: string): Promise<boolean> => {
      const slot = activeRef.current;
      if (!slot || slot.status !== "analyzed" || !slot.scanId || slot.isChatGone) return false;
      if (chatLimitDayRef.current === utcDay()) return false;
      const { key, scanId } = slot;
      const isStale = () => key !== activeCounterRef.current;

      const userId = "msg_" + Date.now();
      const userMsg: ChatMessage = {
        id: userId,
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };

      const assistantId = "msg_" + (Date.now() + 1);
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
      };

      updateActive(key, (s) => ({
        ...s,
        messages: [...s.messages, userMsg, assistantMsg],
        isChatLoading: true,
        streamingMessageId: assistantId,
      }));

      try {
        await apiClient.sendFollowUpMessageStream(scanId, text, slot.image ?? undefined, (chunk) => {
          if (isStale()) return;
          updateActive(key, (s) => ({
            ...s,
            messages: s.messages.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)),
          }));
        });

        if (isStale()) return true;
        setIsChatRateLimited(false);
        return true;
      } catch (err: any) {
        if (isStale()) return true;

        if (err instanceof ApiError && err.code) {
          // The server saved nothing, so neither bubble belongs in the chat.
          updateActive(key, (s) => ({
            ...s,
            messages: s.messages.filter((m) => m.id !== userId && m.id !== assistantId),
          }));

          if (err.code === "RATE_LIMITED") {
            setIsChatRateLimited(true);
          } else if (err.code === "CHAT_DAILY_LIMIT_REACHED") {
            setIsChatRateLimited(false);
            setChatLimitDay(utcDay());
          } else {
            // SCAN_NOT_FOUND: the scan was deleted, so it can't be chatted about.
            setIsChatRateLimited(false);
            updateActive(key, (s) => ({ ...s, isChatGone: true }));
            removeHistoryRow(scanId);
          }
          return false;
        }

        updateActive(key, (s) => ({
          ...s,
          messages: s.messages.map((m) =>
            m.id === assistantId
              ? { ...m, content: err instanceof ApiError ? err.message : "Couldn't send your message. Try again." }
              : m
          ),
        }));
        return true;
      } finally {
        if (!isStale()) {
          updateActive(key, (s) => ({ ...s, isChatLoading: false, streamingMessageId: null }));
        }
      }
    },
    [updateActive, removeHistoryRow]
  );

  // Action: the header's History button. Shows the cached list at once and
  // refreshes the first page quietly; with no cached list, skeletons show.
  const openDrawer = useCallback(() => {
    setIsDrawerOpen(true);
    if (historyRef.current.status === "loaded") loadFirstPage();
    else loadHistory();
  }, [loadFirstPage, loadHistory]);

  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  // Action: "Load more" at the end of the History list.
  const loadMoreHistory = useCallback(async () => {
    const { cursor, isLoadingMore, epoch } = historyRef.current;
    if (!cursor || isLoadingMore) return;
    const account = accountRef.current;

    setHistory((prev) => (prev.epoch === epoch ? { ...prev, isLoadingMore: true, loadMoreFailed: false } : prev));

    try {
      const page = await apiClient.listScans(cursor);
      if (account !== accountRef.current) return;
      const deleted = deletedIdsRef.current;
      setHistory((prev) => {
        if (prev.epoch !== epoch) return prev;
        const seen = new Set(prev.items.map((item) => item.id));
        return {
          ...prev,
          items: [...prev.items, ...page.items.filter((item) => !seen.has(item.id) && !deleted.has(item.id))],
          cursor: page.nextCursor,
          isLoadingMore: false,
        };
      });
    } catch (err) {
      if (account !== accountRef.current) return;
      console.error("History load more failed:", err);
      setHistory((prev) => (prev.epoch === epoch ? { ...prev, isLoadingMore: false, loadMoreFailed: true } : prev));
    }
  }, []);

  // Action: pick a scan in History. The drawer closes at once and the scan
  // becomes the active one: its row fills the scan row while it opens. Picking
  // the scan that is already active (loaded or still opening) only closes the
  // drawer; one in an error state is requested again.
  const openScan = useCallback(
    async (id: string) => {
      setIsDrawerOpen(false);

      const current = activeRef.current;
      const currentId = current ? current.scanId ?? current.summary?.id : null;
      if (current && currentId === id && current.status !== "open-error") return;

      const summary =
        historyRef.current.items.find((item) => item.id === id) ?? (currentId === id ? current?.summary : null);
      if (!summary) return;

      const key = replaceActive((k) =>
        newSlot(k, {
          status: "opening",
          fromHistory: true,
          summary,
          image: screenshotsRef.current.get(id) ?? null,
        })
      );
      const isStale = () => key !== activeCounterRef.current;

      try {
        const detail = await apiClient.getScan(id);
        if (isStale()) return;
        const { analysis: storedAnalysis, ...scanSummary } = detail.scan;
        updateActive(key, (slot) => ({
          ...slot,
          status: "analyzed",
          summary: scanSummary,
          scanId: scanSummary.id,
          analysis: storedAnalysis,
          messages: detail.messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.createdAt,
          })),
        }));
      } catch (err) {
        if (isStale()) return;
        const status = err instanceof ApiError ? err.status : 0;
        // A 401 signs the panel out; the sign-in flow takes over.
        if (status === 401) return;
        if (status === 404) {
          updateActive(key, (slot) => ({ ...slot, status: "gone" }));
          removeHistoryRow(id);
          return;
        }
        console.error("Open scan failed:", err);
        updateActive(key, (slot) => ({ ...slot, status: "open-error" }));
      }
    },
    [replaceActive, updateActive, removeHistoryRow]
  );

  // Action: Retry on the Open error state: the same request again.
  const retryOpenScan = useCallback(() => {
    const id = activeRef.current?.summary?.id;
    if (id) openScan(id);
  }, [openScan]);

  // Action: "Scan this chart" in the empty drawer.
  const scanFromHistory = useCallback(() => {
    if (isScanRunningRef.current) return;
    setIsDrawerOpen(false);
    runScan(null);
  }, [runScan]);

  // Action: delete a scan from the History list, after the confirm step. A 404
  // means it was already gone, so it counts as deleted. Deleting the active scan
  // clears the slot to New scan and leaves the drawer open.
  const deleteScan = useCallback(
    async (id: string): Promise<DeleteResult> => {
      const account = accountRef.current;
      try {
        await apiClient.deleteScan(id);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return "signed-out";
        console.error("Delete scan failed:", err);
        return "failed";
      }
      if (account !== accountRef.current) return "deleted";

      removeHistoryRow(id);
      const current = activeRef.current;
      if (current && current.status !== "scanning" && (current.scanId ?? current.summary?.id) === id) {
        replaceActive(null);
      }
      return "deleted";
    },
    [removeHistoryRow, replaceActive]
  );

  const openSettings = useCallback(() => setIsSettingsOpen(true), []);
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);

  // Opens the website's login page in a new tab — the website owns the actual
  // sign-in/sign-up method selection (Google today, more later); it relays the
  // bearer token + profile back via chrome.runtime.onMessageExternal
  // (service-worker.ts), which the chrome.storage.onChanged listener above
  // picks up to flip authStatus without needing the side panel reopened.
  const signIn = useCallback(async () => {
    await chrome.tabs.create({ url: `${ALPHA_WEB_ORIGIN}/login?source=extension` });
  }, []);

  const signOut = useCallback(async () => {
    const token = await getStorage("authToken");
    let revoked = true;

    if (token) {
      try {
        const url = requireEnv(
          import.meta.env.VITE_API_ORIGIN,
          "VITE_API_ORIGIN",
          DEV_DEFAULTS.apiOrigin
        ).replace(/\/$/, "");
        const response = await fetch(`${url}/api/auth/sign-out`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          // Keep the website's session cookie out of this: even with a dead
          // token, the response would delete it and sign the website out.
          credentials: "omit"
        });
        revoked = response.ok;
      } catch (err) {
        // Network/server failure — the server-side session may still be
        // live, so local state clears below but the toast must say so
        // rather than falsely claiming the credential is dead.
        console.error("Sign-out request failed:", err);
        revoked = false;
      }
    }

    await clearAuthedState();
    showToast(
      revoked
        ? "Signed out."
        : "Signed out on this device, but couldn't confirm the server session was revoked — sign out again once you're back online."
    );
  }, [clearAuthedState, showToast]);

  return {
    active,
    activeRowId,
    isScanRunning,
    chatStatus,
    isChatRateLimited,
    isDrawerOpen,
    historyItems: history.items,
    historyStatus: history.status,
    hasMoreHistory: history.cursor !== null,
    isLoadingMoreHistory: history.isLoadingMore,
    loadMoreHistoryFailed: history.loadMoreFailed,
    isSettingsOpen,
    user,
    usage,
    authStatus,
    toasts,
    triggerScan,
    retryScan,
    newScan,
    sendMessage,
    openDrawer,
    closeDrawer,
    loadHistory,
    loadMoreHistory,
    openScan,
    retryOpenScan,
    scanFromHistory,
    deleteScan,
    openSettings,
    closeSettings,
    signIn,
    signOut,
    showToast,
  };
}
