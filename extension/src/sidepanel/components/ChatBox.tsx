/**
 * ChatBox Component
 * Interactive follow-up conversational interface for asking Alpha technical questions
 * about the current chart scan.
 */
import { useState, useRef, useEffect } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { Sparkles, Send, ChevronDown, CircleAlert, Clock, Scan } from "lucide-preact";
import type { ChatMessage, AnalysisResponse } from "@alpha/shared";
import type { ChatStatus } from "../hooks/useAlphaState";

export interface ChatBoxProps {
  messages: ChatMessage[];
  isLoading: boolean;
  streamingMessageId?: string | null;
  analysis?: AnalysisResponse;
  /** "unavailable" and "daily-limit" replace the quick prompts and the input with a note. */
  status: ChatStatus;
  /** Shows the "Too many messages" line above the input. */
  isRateLimited: boolean;
  /** Resolves to false when the message wasn't taken, so the text goes back in the input. */
  onSendMessage: (text: string) => Promise<boolean>;
}

/** The note shown in place of the quick prompts and the input. */
const CHAT_NOTES: Record<Exclude<ChatStatus, "ready">, { Icon: typeof Clock; text: string }> = {
  unavailable: { Icon: Scan, text: "Scan again to chat about this chart." },
  "daily-limit": { Icon: Clock, text: "Daily chat limit reached. Try again tomorrow." },
};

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
  const bearishInvalidation = analysis.bearishScenario?.invalidationLevel;

  if (analysis.verdict === "BULLISH") {
    return [
      `What could be a potential entry zone?`,
      `What's driving the ${tf} bullish structure right now?`,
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
  streamingMessageId,
  analysis,
  status,
  isRateLimited,
  onSendMessage,
}) => {
  const [inputText, setInputText] = useState("");
  // ChatBox remounts fresh each time it appears (App.tsx only renders it in the
  // "analyzed" view state). If it mounts already carrying messages, that's a
  // restored previous analysis's chat history, so start collapsed; a brand-new
  // scan mounts with an empty thread, so start expanded. Either way, collapse
  // state is then left entirely to the user via the toggle from here on.
  const [collapsed, setCollapsed] = useState(() => messages.length > 0);
  const messagesAreaRef = useRef<HTMLDivElement>(null);

  const symbol = extractTickerSymbol(analysis?.asset);
  const quickPrompts = getTailoredQuickPrompts(analysis);

  // Auto-scroll on new messages or loading
  useEffect(() => {
    if (messagesAreaRef.current) {
      messagesAreaRef.current.scrollTop = messagesAreaRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const note = status === "ready" ? null : CHAT_NOTES[status];

  // The input clears straight away; if the message isn't taken (rate limited),
  // the text comes back so it can be re-sent, unless something new was typed.
  const send = async (text: string) => {
    if (isLoading) return;
    setInputText("");
    const accepted = await onSendMessage(text);
    if (!accepted) setInputText((current) => current || text);
  };

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (trimmed) send(trimmed);
  };

  const contextLabel = analysis?.asset
    ? `${symbol}${analysis.timeframe ? ` · ${analysis.timeframe}` : ""}`
    : null;

  return (
    <footer className="border-t border-hairline px-4 pt-3.5 pb-4 flex flex-col gap-2.5 animate-fade-in shrink-0 z-10">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-11 tracking-wide uppercase text-teal-2">
          <Sparkles className="w-3 h-3" />
          Technical Follow-Up
        </span>
        <div className="flex items-center gap-2">
          {contextLabel && <span className="font-mono text-10 text-muted">{contextLabel}</span>}
          <button
            type="button"
            aria-label={collapsed ? "Expand follow-up" : "Collapse follow-up"}
            onClick={() => setCollapsed((c) => !c)}
            className="flex items-center justify-center w-5 h-5 p-0 bg-transparent shrink-0"
          >
            <ChevronDown
              className={`w-3 h-3 text-muted transition-transform ${collapsed ? "" : "rotate-180"}`}
            />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Messages Drawer */}
          {messages.length > 0 && (
            <div
              ref={messagesAreaRef}
              className="max-h-48 overflow-y-auto space-y-2.5 pr-1 transition-all duration-200"
            >
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                const isStreamingThis = msg.id === streamingMessageId;
                return (
                  <div key={msg.id} className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-2 font-sans text-12 leading-[1.55] ${
                        isUser
                          ? "bg-teal text-ground font-medium rounded-br-[2px]"
                          : "bg-raised-2 text-ink border border-hairline rounded-bl-[2px] leading-[1.6]"
                      }`}
                    >
                      {isStreamingThis && msg.content === "" ? (
                        <span className="inline-flex w-2 h-2 rounded-full bg-teal-2 animate-blink-dot" />
                      ) : (
                        <p className="whitespace-pre-wrap">
                          {msg.content}
                          {isStreamingThis && (
                            <span className="inline-block w-1.5 h-1.5 ml-1 rounded-full bg-teal-2 animate-blink-dot align-middle" />
                          )}
                        </p>
                      )}
                    </div>
                    {!isStreamingThis && (
                      <span className="text-10 text-muted mt-0.5 px-1 font-mono">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Action Chips */}
          {!note && (
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
              {quickPrompts.map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="shrink-0 whitespace-nowrap px-3 py-2 rounded-pill font-sans text-12 text-ink bg-raised-2 border border-hairline hover:border-teal/40 transition-colors"
                  onClick={() => send(promptText)}
                >
                  {promptText}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* With no scan to chat about, or the daily limit hit, a note takes the
          input's place. Earlier messages stay readable above it. */}
      {note && (
        <div
          role="status"
          className="flex items-center gap-2.5 bg-raised-2 border border-hairline rounded-row p-3"
        >
          <note.Icon className="w-[15px] h-[15px] text-muted shrink-0" aria-hidden="true" />
          <span className="font-sans text-13 leading-[1.5] text-ink">{note.text}</span>
        </div>
      )}

      {!note && isRateLimited && (
        <div role="alert" className="flex items-center gap-[7px] font-sans text-12 text-amber">
          <CircleAlert className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
          Too many messages. Wait a minute and try again.
        </div>
      )}

      {/* Input Field & Send Button — stays visible even when collapsed, so a
          new question can always be sent without expanding the thread first. */}
      {!note && (
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 bg-raised-2 border border-hairline rounded-row pl-3 pr-1.5 py-1.5"
        >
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
            className="flex-1 bg-transparent font-sans text-13 text-ink placeholder-muted outline-none border-none"
          />
          <button
            type="submit"
            disabled={isLoading || !inputText.trim()}
            className="w-7 h-7 flex items-center justify-center rounded-chip bg-teal disabled:opacity-40 disabled:cursor-not-allowed transition-opacity shrink-0"
          >
            <Send className="w-3.5 h-3.5 text-ground" />
          </button>
        </form>
      )}
    </footer>
  );
};
