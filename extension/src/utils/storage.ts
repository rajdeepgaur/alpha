/**
 * Strongly typed chrome.storage.local wrapper
 */
import type { AnalysisResponse, ChatMessage, UserProfile, UsageStatus } from "@alpha/shared";

export interface StorageData {
  authToken?: string | null;
  userProfile?: UserProfile | null;
  usageStatus?: UsageStatus | null;
  backendUrl?: string;
  byokApiKey?: string;
  useByok?: boolean;
  lastAnalysis?: AnalysisResponse | null;
  lastCapturedImage?: string | null;
  chatHistory?: ChatMessage[];
}

const DEFAULT_STORAGE: StorageData = {
  authToken: null,
  userProfile: null,
  usageStatus: {
    userId: "guest",
    date: new Date().toISOString().slice(0, 10),
    scanCount: 0,
    maxDailyScans: 2,
    scansRemaining: 2,
    isPro: false,
  },
  backendUrl: "http://localhost:3001",
  byokApiKey: "",
  useByok: false,
  lastAnalysis: null,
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
