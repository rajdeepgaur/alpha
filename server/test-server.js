// Scratch automated verification script for Alpha backend server endpoints
import http from "http";

const BASE_URL = "http://127.0.0.1:3001";

// 1x1 transparent PNG as base64 data url
const SAMPLE_IMAGE_BASE64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  const response = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const data = await response.json();
  return { status: response.status, data };
}

async function runTests() {
  console.log("--- STARTING BACKEND VERIFICATION TESTS ---");

  // 1. Health check
  console.log("\n1. Testing GET /health...");
  const healthRes = await request("/health");
  console.log("Status:", healthRes.status, "Data:", healthRes.data);
  if (healthRes.status !== 200 || healthRes.data.status !== "ok") {
    throw new Error("Health check failed");
  }

  // 2. User usage status (Default Dev User)
  console.log("\n2. Testing GET /api/v1/user/usage (Dev Auth)...");
  const usageRes = await request("/api/v1/user/usage", {
    headers: { Authorization: "Bearer dev-free-token" }
  });
  console.log("Status:", usageRes.status, "Data:", usageRes.data);
  if (usageRes.status !== 200 || !usageRes.data.user || !usageRes.data.usage) {
    throw new Error("User usage endpoint failed");
  }

  // 3. Analyze Route (Scan 1)
  console.log("\n3. Testing POST /api/v1/analyze (First Scan)...");
  const analyzeRes1 = await request("/api/v1/analyze", {
    method: "POST",
    headers: { Authorization: "Bearer dev-free-token" },
    body: {
      image: SAMPLE_IMAGE_BASE64,
      assetHint: "ETH/USDT",
      timeframeHint: "1h"
    }
  });
  console.log("Status:", analyzeRes1.status);
  console.log("Verdict:", analyzeRes1.data.verdict, "Asset:", analyzeRes1.data.asset);
  console.log("Remaining Scans:", analyzeRes1.data.usage?.scansRemaining);
  if (analyzeRes1.status !== 200 || !analyzeRes1.data.verdict) {
    throw new Error("Analyze endpoint failed");
  }

  // 4. Analyze Route (Scan 2 - reaching 2/2 daily limit)
  console.log("\n4. Testing POST /api/v1/analyze (Second Scan)...");
  const analyzeRes2 = await request("/api/v1/analyze", {
    method: "POST",
    headers: { Authorization: "Bearer dev-free-token" },
    body: {
      image: SAMPLE_IMAGE_BASE64,
      assetHint: "BTC/USDT",
      timeframeHint: "4h"
    }
  });
  console.log("Status:", analyzeRes2.status);
  console.log("Remaining Scans:", analyzeRes2.data.usage?.scansRemaining);

  // 5. Analyze Route (Scan 3 - Quota Exceeded 429)
  console.log("\n5. Testing POST /api/v1/analyze (Third Scan -> Quota Guard)...");
  const analyzeRes3 = await request("/api/v1/analyze", {
    method: "POST",
    headers: { Authorization: "Bearer dev-free-token" },
    body: {
      image: SAMPLE_IMAGE_BASE64
    }
  });
  console.log("Status:", analyzeRes3.status, "Data:", analyzeRes3.data);
  if (analyzeRes3.status !== 429 || analyzeRes3.data.error !== "QUOTA_EXCEEDED") {
    throw new Error(`Expected 429 Quota Exceeded, got status: ${analyzeRes3.status}`);
  }
  console.log("✅ Quota limit of 2 scans/day was enforced perfectly!");

  // 6. Analyze Route with Pro Token (Bypasses Quota)
  console.log("\n6. Testing POST /api/v1/analyze (Pro User Bypass)...");
  const analyzeProRes = await request("/api/v1/analyze", {
    method: "POST",
    headers: { Authorization: "Bearer dev-pro-token" },
    body: {
      image: SAMPLE_IMAGE_BASE64
    }
  });
  console.log("Status:", analyzeProRes.status, "IsPro:", analyzeProRes.data.usage?.isPro);
  if (analyzeProRes.status !== 200) {
    throw new Error("Pro user should bypass quota");
  }
  console.log("✅ Pro user quota bypass verified!");

  // 7. Interactive Follow-up Chat
  console.log("\n7. Testing POST /api/v1/chat...");
  const chatRes = await request("/api/v1/chat", {
    method: "POST",
    headers: { Authorization: "Bearer dev-free-token" },
    body: {
      messages: [
        { id: "1", role: "user", content: "What is the stop loss level?", timestamp: new Date().toISOString() }
      ],
      analysisContext: analyzeRes1.data
    }
  });
  console.log("Status:", chatRes.status, "Reply:", chatRes.data.reply);
  if (chatRes.status !== 200 || !chatRes.data.reply) {
    throw new Error("Chat endpoint failed");
  }

  console.log("\n🎉 ALL BACKEND TESTS PASSED SUCCESSFULLY!");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("❌ Test run failed:", err);
  process.exit(1);
});
