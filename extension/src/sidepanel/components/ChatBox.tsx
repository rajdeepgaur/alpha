/**
 * ChatBox Component
 * Interactive follow-up conversational interface for asking Alpha technical questions
 * about the current chart scan.
 */
import { useState, useRef, useEffect } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { Sparkles, Send } from "lucide-preact";
import type { ChatMessage, AnalysisResponse } from "@alpha/shared";

export interface ChatBoxProps {
  messages: ChatMessage[];
  isLoading: boolean;
  analysis?: AnalysisResponse;
  onSendMessage: (text: string) => void;
}

/**
 * Extracts only the concise ticker/symbol from an asset string that may contain
 * both company name and ticker (e.g. "Apple Inc. (AAPL)" -> "AAPL",
 * "NVIDIA Corporation (NVDA)" -> "NVDA", "Tesla Inc - TSLA" -> "TSLA",
 * "BTC/USDT - Bitcoin" -> "BTC/USDT", "Reliance Industries (RELIANCE)" -> "RELIANCE").
 */
export function extractTickerSymbol(raw?: string): string {
  if (!raw) return "chart";
  const str = raw.trim();

  // 1. Ticker enclosed in parentheses: e.g. "Apple Inc. (AAPL)" or "NVIDIA (NVDA)"
  const insideParenMatch = str.match(/\(([^)]+)\)/);
  if (insideParenMatch) {
    const inside = insideParenMatch[1].trim();
    if (inside.length > 0 && inside.length <= 10 && !inside.includes(" ")) {
      return inside.toUpperCase();
    }
    // If the ticker was outside and company name inside parens, e.g. "AAPL (Apple Inc.)"
    const outside = str.replace(/\([^)]+\)/, "").trim();
    if (outside.length > 0 && outside.length <= 10 && !outside.includes(" ")) {
      return outside.toUpperCase();
    }
  }

  // 2. Check for standard delimiters like " - ", " – ", " — ", " | "
  // e.g. "NVDA - NVIDIA Corp", "Tesla Inc - TSLA", "BTC/USDT - Bitcoin"
  const parts = str.split(/\s*[-–—|]\s*/).filter(Boolean);
  if (parts.length > 1) {
    const cryptoPair = parts.find((p) =>
      /^[A-Z0-9]{2,6}\/[A-Z0-9]{2,6}$/i.test(p.trim())
    );
    if (cryptoPair) {
      return cryptoPair.trim().toUpperCase();
    }
    const uppercaseTicker = parts.find((p) => /^[A-Z0-9.:]{1,8}$/.test(p.trim()));
    if (uppercaseTicker) {
      return uppercaseTicker.trim().toUpperCase();
    }
  }

  // 3. Check for slash delimiter (e.g. "Apple / AAPL" vs crypto pair "BTC/USDT")
  if (str.includes("/")) {
    if (/^[A-Z0-9]{2,6}\/[A-Z0-9]{2,6}$/i.test(str)) {
      return str.toUpperCase(); // Preserve crypto trading pairs
    }
    const slashParts = str.split("/").map((s) => s.trim());
    const tickerPart = slashParts.find((p) => /^[A-Za-z0-9.:]{1,8}$/.test(p));
    if (tickerPart) {
      return tickerPart.toUpperCase();
    }
  }

  // 4. If space-separated, check if first or last word looks like an uppercase ticker
  const words = str.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    const lastWord = words[words.length - 1];
    if (
      /^[A-Z0-9.]{1,7}$/.test(lastWord) &&
      lastWord === lastWord.toUpperCase()
    ) {
      return lastWord;
    }
    const firstWord = words[0];
    if (
      /^[A-Z0-9.]{1,7}$/.test(firstWord) &&
      firstWord === firstWord.toUpperCase()
    ) {
      return firstWord;
    }
  }

  return str;
}

/**
 * Returns contextual suggestion chips tailored specifically to the analyzed asset,
 * timeframe, verdict, and trade levels using only the clean ticker symbol.
 */
function getTailoredQuickPrompts(analysis?: AnalysisResponse): string[] {
  if (!analysis) {
    return [
      "What is the exact invalidation rule?",
      "Explain the indicators confluence",
      "Calculate 1% risk position size",
      "What's the bullish vs bearish scenario here?",
    ];
  }

  const symbol = extractTickerSymbol(analysis.asset);
  const tf = analysis.timeframe || "4h";
  const bullishInvalidation = analysis.bullishScenario?.invalidationLevel;
  const bearishInvalidation = analysis.bearishScenario?.invalidationLevel;

  if (analysis.verdict === "BULLISH") {
    return [
      `What's driving the ${tf} bullish structure right now?`,
      bullishInvalidation
        ? `What invalidates the bullish case at ${bullishInvalidation}?`
        : "Where is the structural swing invalidation?",
      `Explain the ${tf} EMA & RSI confluence`,
      "How should I size a position on this setup?",
    ];
  }

  if (analysis.verdict === "BEARISH") {
    return [
      `What's driving the ${tf} bearish structure right now?`,
      bearishInvalidation
        ? `What invalidates the bearish case at ${bearishInvalidation}?`
        : "Where is the structural swing invalidation?",
      `What breakdown volume triggers to watch on ${tf}?`,
      "How should I size a position on this setup?",
    ];
  }

  if (analysis.verdict === "NEUTRAL") {
    return [
      `What breakout level on ${symbol} confirms the bullish case?`,
      `What breakdown level on ${symbol} confirms the bearish case?`,
      "Why is there no clear directional lean right now?",
      "What key horizontal levels should I set alerts for?",
    ];
  }

  if (analysis.verdict === "WATCH") {
    return [
      "What confirms the pullback is over?",
      "How long do setups like this typically take to trigger?",
      "What price alert should I set to catch entry?",
      `How should I size the position once ${symbol} triggers?`,
    ];
  }

  if (analysis.verdict === "INVALID_TIMEFRAME") {
    return [
      `Why is ${tf} unsuitable for swing trading?`,
      "What should I look for once I switch to 4h?",
      "How do 4h swing setups filter intraday noise?",
    ];
  }

  return [
    "What is the exact invalidation rule?",
    "Explain the technical confluences",
    "Calculate 1% risk position size",
    "What's the bullish vs bearish scenario here?",
  ];
}

export const ChatBox: FunctionalComponent<ChatBoxProps> = ({
  messages,
  isLoading,
  analysis,
  onSendMessage,
}) => {
  const [inputText, setInputText] = useState("");
  const messagesAreaRef = useRef<HTMLDivElement>(null);

  const symbol = extractTickerSymbol(analysis?.asset);
  const quickPrompts = getTailoredQuickPrompts(analysis);

  // Auto-scroll on new messages or loading
  useEffect(() => {
    if (messagesAreaRef.current) {
      messagesAreaRef.current.scrollTop = messagesAreaRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (trimmed && !isLoading) {
      setInputText("");
      onSendMessage(trimmed);
    }
  };

  return (
    <footer className="bg-slate-900/95 backdrop-blur-md border-t border-slate-800 p-3 flex flex-col gap-2 shadow-2xl animate-fade-in shrink-0 z-10">
      {/* Section Header: Scoped context indicator with symbol only */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-0.5">
        <span className="flex items-center gap-1.5 font-bold tracking-wider text-cyan-400 uppercase">
          <Sparkles className="w-3 h-3 text-cyan-400" />
          <span>TECHNICAL FOLLOW-UP</span>
        </span>
        {analysis?.asset && (
          <span className="text-slate-400 font-semibold">
            {symbol}
            {analysis.timeframe ? ` • ${analysis.timeframe}` : ""}
          </span>
        )}
      </div>

      {/* Messages Drawer (Collapsible/Scrollable) */}
      {(messages.length > 0 || isLoading) && (
        <div
          ref={messagesAreaRef}
          className="max-h-48 overflow-y-auto space-y-2 pr-1 text-xs transition-all duration-200"
        >
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 ${
                    isUser
                      ? "bg-cyan-600 text-white rounded-br-none"
                      : "bg-slate-800/90 text-slate-200 border border-slate-700/70 rounded-bl-none"
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </p>
                </div>
                <span className="text-[9px] text-slate-500 mt-0.5 px-1 font-mono">
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-slate-400 p-2">
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse delay-150" />
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse delay-300" />
              </div>
              <span className="text-[11px] font-mono text-cyan-300">
                Alpha is evaluating market structure...
              </span>
            </div>
          )}
        </div>
      )}

      {/* Quick Action Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {quickPrompts.map((promptText, idx) => (
          <button
            key={idx}
            type="button"
            className="px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap bg-slate-950/80 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 transition-colors shrink-0"
            onClick={() => onSendMessage(promptText)}
          >
            {promptText}
          </button>
        ))}
      </div>

      {/* Input Field & Send Button */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
        <input
          type="text"
          value={inputText}
          onInput={(e) => setInputText((e.target as HTMLInputElement).value)}
          placeholder={
            analysis?.asset
              ? `Ask Alpha about this ${symbol} setup...`
              : "Ask Alpha a follow-up question..."
          }
          disabled={isLoading}
          className="flex-1 bg-slate-950/90 border border-slate-800 focus:border-cyan-500/60 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none transition-colors"
        />
        <button
          type="submit"
          disabled={isLoading || !inputText.trim()}
          className="p-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <Send className="w-4 h-4 text-slate-950" />
        </button>
      </form>
    </footer>
  );
};
