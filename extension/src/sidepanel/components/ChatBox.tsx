/**
 * ChatBox Component
 * Interactive follow-up conversational interface for asking Alpha technical questions
 * about the current chart scan.
 */
import { useState, useRef, useEffect } from "preact/hooks";
import type { FunctionalComponent, RefObject } from "preact";
import { Sparkles, Send, ChevronDown, CircleAlert, Clock, Scan, Info, X } from "lucide-preact";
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
  /** The side panel's header; the resizable chat reaches up to just below it. */
  headerRef: RefObject<HTMLElement>;
  /** The active scan has no screenshot: an info button in the title row explains the chat is text-only. */
  isTextOnly?: boolean;
}

/** The note shown in place of the quick prompts and the input. */
const CHAT_NOTES: Record<Exclude<ChatStatus, "ready">, { Icon: typeof Clock; text: string }> = {
  unavailable: { Icon: Scan, text: "Scan again to chat about this chart." },
  "daily-limit": { Icon: Clock, text: "Daily chat limit reached. Try again tomorrow." },
};

/** How much one Up/Down arrow press on the resize handle changes the chat's height. */
const RESIZE_KEY_STEP_PX = 24;
/** Room for two lines of messages: one two-line bubble (2 × 12px × 1.6 line height, plus padding and border). */
const MIN_MESSAGES_PX = 56;
/** The chat's border-t: at the maximum it lies on the scan row's bottom border, so the two show as one line. */
const BORDER_OVERLAP_PX = 1;
/** The footer's gap-2.5, which the messages area brings with it when it isn't rendered yet. */
const FOOTER_GAP_PX = 10;

/**
 * The chat's height limits, measured from the live layout. Min: everything in the
 * chat except the messages, plus two lines of messages once there are any. Max: the chat reaches up
 * to the side panel's header (brand row and scan row), its top edge on the header's bottom edge.
 */
function measureHeightBounds(
  footer: HTMLElement,
  messagesArea: HTMLElement | null,
  header: HTMLElement | null,
  hasMessages: boolean
) {
  const messagesHeight = messagesArea ? messagesArea.offsetHeight : -FOOTER_GAP_PX;
  const min = footer.offsetHeight - messagesHeight + (hasMessages ? MIN_MESSAGES_PX : 0);

  const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
  const max = Math.max(min, window.innerHeight - headerBottom + BORDER_OVERLAP_PX);

  return { min, max };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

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
  headerRef,
  isTextOnly = false,
}) => {
  const [inputText, setInputText] = useState("");
  // ChatBox remounts fresh whenever the active scan changes (App keys it by the
  // scan). It always starts expanded, even with messages, per the Opened from
  // History board; collapse state is then left entirely to the user via the
  // toggle from here on.
  const [collapsed, setCollapsed] = useState(false);
  // The text-only message, closed by default.
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const infoButtonRef = useRef<HTMLButtonElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const messagesAreaRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  // The chat's height once the user has resized it; null keeps the natural height.
  // Component state only, so it resets each time the side panel is reopened.
  const [height, setHeight] = useState<number | null>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startHeight: number; min: number; max: number } | null>(
    null
  );

  const symbol = extractTickerSymbol(analysis?.asset);
  const quickPrompts = getTailoredQuickPrompts(analysis);

  // Auto-scroll on new messages or loading
  useEffect(() => {
    if (messagesAreaRef.current) {
      messagesAreaRef.current.scrollTop = messagesAreaRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Keep a resized chat inside its limits when they change: the side panel gets
  // shorter, the first message arrives (the minimum gains two lines of messages),
  // the "Too many messages" line comes or goes, or the thread is re-expanded.
  // Collapsed, the chat has no resized height to keep.
  const hasMessages = messages.length > 0;
  const isResized = height !== null;
  useEffect(() => {
    if (!isResized || collapsed) return;
    const reclamp = () => {
      const footer = footerRef.current;
      if (!footer) return;
      const { min, max } = measureHeightBounds(footer, messagesAreaRef.current, headerRef.current, hasMessages);
      setHeight((h) => (h === null ? h : clamp(h, min, max)));
    };
    reclamp();
    window.addEventListener("resize", reclamp);
    return () => window.removeEventListener("resize", reclamp);
  }, [isResized, collapsed, hasMessages, isRateLimited]);

  // The text-only message closes on its close button, Esc, a click outside, or
  // a second click on the info button.
  useEffect(() => {
    if (!isInfoOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (infoRef.current?.contains(target) || infoButtonRef.current?.contains(target)) return;
      setIsInfoOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isInfoOpen]);

  const closeInfo = () => {
    setIsInfoOpen(false);
    infoButtonRef.current?.focus();
  };

  const handleInfoKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && isInfoOpen) {
      // Only the message closes, not the History drawer or anything else.
      e.stopPropagation();
      closeInfo();
    }
  };

  const handleResizePointerDown = (e: PointerEvent) => {
    const footer = footerRef.current;
    if (!footer || e.button !== 0) return;
    e.preventDefault();
    // Capture keeps the drag going when the pointer leaves the handle.
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const { min, max } = measureHeightBounds(footer, messagesAreaRef.current, headerRef.current, hasMessages);
    dragRef.current = { pointerId: e.pointerId, startY: e.clientY, startHeight: footer.offsetHeight, min, max };
  };

  const handleResizePointerMove = (e: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    // Dragging up makes the chat taller.
    setHeight(clamp(drag.startHeight + (drag.startY - e.clientY), drag.min, drag.max));
  };

  const endResizeDrag = (e: PointerEvent) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const handleResizeKeyDown = (e: KeyboardEvent) => {
    const step = e.key === "ArrowUp" ? RESIZE_KEY_STEP_PX : e.key === "ArrowDown" ? -RESIZE_KEY_STEP_PX : 0;
    const footer = footerRef.current;
    if (!step || !footer) return;
    e.preventDefault();
    const { min, max } = measureHeightBounds(footer, messagesAreaRef.current, headerRef.current, hasMessages);
    setHeight(clamp(footer.offsetHeight + step, min, max));
  };

  // A resized height applies only while the thread is open; collapsed, the chat
  // shrinks to its header and input, and re-expanding brings the height back.
  const isSized = height !== null && !collapsed;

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
    <footer
      ref={footerRef}
      style={isSized ? { height: `${height}px` } : undefined}
      className="relative border-t border-hairline px-4 pt-3.5 pb-4 flex flex-col gap-2.5 animate-fade-in shrink-0 z-10"
    >
      {/* Resize handle on the top edge: drag, or Up/Down arrows when focused. */}
      {!collapsed && (
        <button
          type="button"
          aria-label="Resize chat. Drag, or use the up and down arrow keys"
          title="Drag to resize"
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={endResizeDrag}
          onPointerCancel={endResizeDrag}
          onLostPointerCapture={endResizeDrag}
          onKeyDown={handleResizeKeyDown}
          className="group absolute -top-[7px] inset-x-0 h-3.5 p-0 bg-transparent cursor-ns-resize touch-none flex items-center justify-center outline-none"
        >
          <span className="w-9 h-1 rounded-sm bg-ink/30 group-hover:bg-ink/50 group-focus-visible:bg-teal-2 transition-colors" />
        </button>
      )}

      {/* Section Header */}
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-11 tracking-wide uppercase text-teal-2">
          <Sparkles className="w-3 h-3" />
          Technical Follow-Up
          {/* Shown while collapsed too. */}
          {isTextOnly && (
            <button
              ref={infoButtonRef}
              type="button"
              aria-label="About this chat: text only"
              title="Text-only chat"
              aria-expanded={isInfoOpen}
              aria-controls="chat-text-only-message"
              onClick={() => setIsInfoOpen((open) => !open)}
              onKeyDown={handleInfoKeyDown}
              className={`w-6 h-6 rounded-[6px] flex items-center justify-center p-0 shrink-0 ${
                isInfoOpen ? "bg-teal/[0.16]" : "bg-transparent hover:bg-raised-2"
              }`}
            >
              <Info className={`w-[13px] h-[13px] ${isInfoOpen ? "text-teal-2" : "text-muted"}`} aria-hidden="true" />
            </button>
          )}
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

      {/* The text-only message floats over the chat without moving it. */}
      {isTextOnly && isInfoOpen && (
        <div
          ref={infoRef}
          id="chat-text-only-message"
          role="note"
          onKeyDown={handleInfoKeyDown}
          className="absolute z-20 top-11 inset-x-4 flex items-start gap-2.5 bg-raised-2 border border-ink/[0.18] rounded-row py-2.5 pr-1.5 pl-3 shadow-2xl animate-fade-in"
        >
          <span className="flex-1 font-sans text-12 leading-[1.55] text-ink/[0.75]">
            <span className="font-semibold text-ink">Text-only chat.</span> The chart image from this scan isn't
            saved, so Alpha answers from the saved analysis.
          </span>
          <button
            type="button"
            aria-label="Close message"
            title="Close"
            onClick={closeInfo}
            className="w-6 h-6 rounded-[6px] bg-transparent hover:bg-raised flex items-center justify-center p-0 shrink-0"
          >
            <X className="w-[13px] h-[13px] text-ink" aria-hidden="true" />
          </button>
        </div>
      )}

      {!collapsed && (
        <>

          {/* Messages Drawer. Once resized, it takes whatever height the chat
              has left over (shown even before the first message, so the space
              sits where messages will appear). */}
          {(messages.length > 0 || isSized) && (
            <div
              ref={messagesAreaRef}
              className={`${isSized ? "flex-1 min-h-0" : "max-h-48"} overflow-y-auto space-y-2.5 pr-1`}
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
