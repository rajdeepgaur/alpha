import { ChatMessage, AnalysisResponse } from "@alpha/shared";

/**
 * Interactive Follow-up Analyst System Prompt
 */
export const FOLLOW_UP_ANALYST_SYSTEM_PROMPT = `You are "Alpha", an elite Swing Trading Technical Market Analyst assistant.
You are in an interactive follow-up conversation with the trader regarding their active chart and previous technical analysis verdict.

GUIDELINES:
1. Maintain strict focus on SWING TRADING (holding periods of several days to weeks, higher timeframe market structure on 1h, 4h, and Daily). Do not provide scalping or day-trading advice.
2. Disregard fundamentals and news. Focus on price action, candlesticks, levels, and indicators.
3. Refer to the previous analysis context and levels when answering questions (e.g. Stop Loss, Entry Zone, TP1, TP2, Key Swing Levels).
4. Be concise, direct, and authoritative in your technical observations.
5. If the user asks "what if price breaks X?", explain the market structure shift on the 4h/Daily chart and what invalidation or confirmation signals to watch for.
6. Keep your tone professional, crisp, and disciplined like an institutional swing trader.`;

/**
 * Builds the chat history prompt with optional prior analysis context
 */
export function buildFollowUpPrompt(
  messages: ChatMessage[],
  analysisContext?: AnalysisResponse
): string {
  let prompt = "";

  if (analysisContext) {
    prompt += `=== PRIOR TECHNICAL ANALYSIS CONTEXT ===\n`;
    prompt += `Asset: ${analysisContext.asset || "Unknown"}\n`;
    prompt += `Timeframe: ${analysisContext.timeframe || "Unknown"}\n`;
    prompt += `Verdict: ${analysisContext.verdict}\n`;
    if (analysisContext.summary) prompt += `Summary: ${analysisContext.summary}\n`;
    if (analysisContext.tradeSetup) {
      prompt += `Trade Setup:\n`;
      prompt += `  Entry: ${analysisContext.tradeSetup.entryZone}\n`;
      prompt += `  Stop Loss: ${analysisContext.tradeSetup.stopLoss}\n`;
      prompt += `  Target 1: ${analysisContext.tradeSetup.target1}\n`;
      prompt += `  Target 2: ${analysisContext.tradeSetup.target2}\n`;
      prompt += `  R:R: ${analysisContext.tradeSetup.riskRewardRatio}\n`;
    }
    if (analysisContext.technicalConfluences) {
      prompt += `Confluences:\n`;
      prompt += `  Trend: ${analysisContext.technicalConfluences.trend}\n`;
      prompt += `  Key Levels: ${analysisContext.technicalConfluences.keyLevels}\n`;
      prompt += `  Patterns: ${analysisContext.technicalConfluences.patterns}\n`;
      prompt += `  Indicators: ${analysisContext.technicalConfluences.indicators.join("; ")}\n`;
    }
    prompt += `========================================\n\n`;
  }

  prompt += `=== CONVERSATION HISTORY ===\n`;
  for (const msg of messages) {
    const speaker = msg.role === "user" ? "Trader" : "Alpha";
    prompt += `${speaker}: ${msg.content}\n`;
  }
  prompt += `============================\n`;
  prompt += `Please respond to the Trader's latest message with precise technical guidance.`;

  return prompt;
}
