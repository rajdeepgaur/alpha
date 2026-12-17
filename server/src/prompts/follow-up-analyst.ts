import type { AnalysisResponse } from "@alpha/shared";

/** One message of a scan's chat, as the prompt needs it. */
export interface PromptMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Interactive Follow-up Analyst System Prompt
 */
export const FOLLOW_UP_ANALYST_SYSTEM_PROMPT = `You are "Alpha", an elite Swing Trading Technical Market Analyst assistant.
You are in an interactive follow-up conversation with the trader regarding their active chart and previous technical analysis verdict.

GUIDELINES:
1. Maintain strict focus on SWING TRADING (holding periods of several days to weeks, higher timeframe market structure on 1h, 4h, and Daily). Do not provide scalping or day-trading advice.
2. Disregard fundamentals and news. Focus on price action, candlesticks, levels, and indicators.
3. Refer to the previous analysis context and levels when answering questions (e.g. confirmation triggers, invalidation levels, and key levels from both scenarios).
4. Be concise, direct, and authoritative in your technical observations.
5. If the user asks "what if price breaks X?", explain the market structure shift on the 4h/Daily chart and what invalidation or confirmation signals to watch for.
6. Keep your tone professional, crisp, and disciplined like an institutional swing trader.`;

/**
 * Builds the chat prompt from the scan's stored analysis and its recent
 * messages (oldest first, ending with the trader's new message). Both come
 * from the database, never from the client.
 */
export function buildFollowUpPrompt(analysisContext: AnalysisResponse, messages: PromptMessage[]): string {
  let prompt = "";

  prompt += `=== PRIOR TECHNICAL ANALYSIS CONTEXT ===\n`;
  prompt += `Asset: ${analysisContext.asset || "Unknown"}\n`;
  prompt += `Timeframe: ${analysisContext.timeframe || "Unknown"}\n`;
  prompt += `Verdict: ${analysisContext.verdict}\n`;
  if (analysisContext.summary) prompt += `Summary: ${analysisContext.summary}\n`;
  if (analysisContext.bullishScenario) {
    prompt += `Bullish Scenario:\n`;
    if (analysisContext.bullishScenario.confirmationTrigger) {
      prompt += `  Confirmation: ${analysisContext.bullishScenario.confirmationTrigger}\n`;
    }
    prompt += `  Invalidation: ${analysisContext.bullishScenario.invalidationLevel}\n`;
    prompt += `  Key Levels: ${analysisContext.bullishScenario.keyLevelsToWatch}\n`;
  }
  if (analysisContext.bearishScenario) {
    prompt += `Bearish Scenario:\n`;
    if (analysisContext.bearishScenario.confirmationTrigger) {
      prompt += `  Confirmation: ${analysisContext.bearishScenario.confirmationTrigger}\n`;
    }
    prompt += `  Invalidation: ${analysisContext.bearishScenario.invalidationLevel}\n`;
    prompt += `  Key Levels: ${analysisContext.bearishScenario.keyLevelsToWatch}\n`;
  }
  if (analysisContext.technicalConfluences) {
    prompt += `Confluences:\n`;
    prompt += `  Trend: ${analysisContext.technicalConfluences.trend}\n`;
    prompt += `  Patterns: ${analysisContext.technicalConfluences.patterns}\n`;
    prompt += `  Indicators: ${analysisContext.technicalConfluences.indicators.join("; ")}\n`;
  }
  prompt += `========================================\n\n`;

  prompt += `=== CONVERSATION HISTORY ===\n`;
  for (const msg of messages) {
    const speaker = msg.role === "user" ? "Trader" : "Alpha";
    prompt += `${speaker}: ${msg.content}\n`;
  }
  prompt += `============================\n`;
  prompt += `Please respond to the Trader's latest message with precise technical guidance.`;

  return prompt;
}
