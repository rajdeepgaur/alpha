/**
 * Strongly typed chrome.storage.local wrapper
 */
import type { AnalysisResponse, ChatMessage, UserProfile, UsageStatus } from "@alpha/shared";

export interface StorageData {
  authToken?: string | null;
  userProfile?: UserProfile | null;
  usageStatus?: UsageStatus | null;
  lastAnalysis?: AnalysisResponse | null;
  /** The saved scan behind lastAnalysis; chat needs it. Cleared wherever lastAnalysis is. */
  lastScanId?: string | null;
  lastCapturedImage?: string | null;
  chatHistory?: ChatMessage[];
}

const DEFAULT_STORAGE: StorageData = {
  authToken: null,
  userProfile: null,
  usageStatus: null,
  lastAnalysis: null,
  lastScanId: null,
  lastCapturedImage: null,
  chatHistory: [],
};

export async function getStorage<K extends keyof StorageData>(key: K): Promise<StorageData[K]> {
  try {
    const result = await chrome.storage.local.get(key);
    if (result[key] !== undefined) {
      return result[key];
    }
    return DEFAULT_STORAGE[key];
  } catch (err) {
    console.error(`Error reading ${key} from storage:`, err);
    return DEFAULT_STORAGE[key];
  }
}

export async function setStorage<K extends keyof StorageData>(
  key: K,
  value: StorageData[K]
): Promise<void> {
  try {
    await chrome.storage.local.set({ [key]: value });
  } catch (err) {
    console.error(`Error writing ${key} to storage:`, err);
  }
}

export async function getAllStorage(): Promise<StorageData> {
  try {
    const data = await chrome.storage.local.get(null);
    return { ...DEFAULT_STORAGE, ...data };
  } catch (err) {
    console.error("Error reading all storage:", err);
    return DEFAULT_STORAGE;
  }
}

export async function clearAuthStorage(): Promise<void> {
  try {
    await chrome.storage.local.remove(["authToken", "userProfile", "usageStatus"]);
  } catch (err) {
    console.error("Error clearing auth storage:", err);
  }
}
