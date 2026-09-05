/**
 * ChatBox Component
 * Interactive follow-up conversational interface for asking Alpha technical questions
 * about the current chart scan.
 */
import { renderIcon } from "../../utils/icons";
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
    const cryptoPair = parts.find((p) => /^[A-Z0-9]{2,6}\/[A-Z0-9]{2,6}$/i.test(p.trim()));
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
    if (/^[A-Z0-9.]{1,7}$/.test(lastWord) && lastWord === lastWord.toUpperCase()) {
      return lastWord;
    }
    const firstWord = words[0];
    if (/^[A-Z0-9.]{1,7}$/.test(firstWord) && firstWord === firstWord.toUpperCase()) {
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
      "What is the TP1 vs TP2 strategy?",
    ];
  }

  const symbol = extractTickerSymbol(analysis.asset);
  const tf = analysis.timeframe || "4h";
  const entry = analysis.tradeSetup?.entryZone;
  const sl = analysis.tradeSetup?.stopLoss;

  if (analysis.verdict === "BUY") {
    return [
      entry ? `How to enter ${symbol} in ${entry}?` : `How to confirm entry on ${symbol}?`,
      sl ? `What invalidates ${sl} stop loss?` : "Where is the structural swing invalidation?",
      `Explain the ${tf} EMA & RSI confluence`,
      "How to manage partial profit at TP1?",
    ];
  }

  if (analysis.verdict === "SELL") {
    return [
      entry ? `How to short ${symbol} in ${entry}?` : `How to confirm short on ${symbol}?`,
      sl ? `What invalidates ${sl} stop loss?` : "Where is the structural swing invalidation?",
      `What breakdown volume triggers to watch on ${tf}?`,
      "Where should I trail stop loss after TP1?",
    ];
  }

  if (analysis.verdict === "AVOID") {
    return [
      `What breakout level on ${symbol} is needed to buy?`,
      `What breakdown level on ${symbol} is needed to short?`,
      "Why is there no clear swing edge right now?",
      "What key horizontal levels should I set alerts for?",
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
    "What is the TP1 vs TP2 strategy?",
  ];
}

export function createChatBox(props: ChatBoxProps): HTMLElement {
  const container = document.createElement("div");
  container.className =
    "bg-slate-900/95 backdrop-blur-md border-t border-slate-800 p-3 flex flex-col gap-2 shadow-2xl animate-fade-in";

  // Section Header: Scoped context indicator with symbol only
  const symbol = extractTickerSymbol(props.analysis?.asset);
  const header = document.createElement("div");
  header.className = "flex items-center justify-between text-[10px] font-mono text-slate-400 px-0.5";
  const assetTag = props.analysis?.asset
    ? `<span class="text-slate-400 font-semibold">${symbol}${props.analysis.timeframe ? ` • ${props.analysis.timeframe}` : ""}</span>`
    : "";
  header.innerHTML = `
    <span class="flex items-center gap-1.5 font-bold tracking-wider text-cyan-400 uppercase">
      ${renderIcon("sparkles", "w-3 h-3 text-cyan-400")}
      <span>TECHNICAL FOLLOW-UP</span>
    </span>
    ${assetTag}
  `;
  container.appendChild(header);

  // Quick Action Chips tailored to this fresh setup (using symbol only)
  const quickPrompts = getTailoredQuickPrompts(props.analysis);

  const chipsContainer = document.createElement("div");
  chipsContainer.className = "flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar";

  quickPrompts.forEach((promptText) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className =
      "px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap bg-slate-950/80 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 transition-colors shrink-0";
    chip.innerText = promptText;
    chip.onclick = () => {
      props.onSendMessage(promptText);
    };
    chipsContainer.appendChild(chip);
  });

  // Messages Drawer (Collapsible/Scrollable)
  const messagesArea = document.createElement("div");
  messagesArea.className =
    "max-h-48 overflow-y-auto space-y-2 pr-1 text-xs transition-all duration-200";

  if (props.messages.length > 0) {
    props.messages.forEach((msg) => {
      const bubble = document.createElement("div");
      const isUser = msg.role === "user";

      bubble.className = `flex flex-col ${isUser ? "items-end" : "items-start"}`;

      bubble.innerHTML = `
        <div class="max-w-[85%] rounded-xl px-3 py-2 ${
          isUser
            ? "bg-cyan-600 text-white rounded-br-none"
            : "bg-slate-800/90 text-slate-200 border border-slate-700/70 rounded-bl-none"
        }">
          <p class="leading-relaxed whitespace-pre-wrap">${msg.content}</p>
        </div>
        <span class="text-[9px] text-slate-500 mt-0.5 px-1 font-mono">${new Date(
          msg.timestamp
        ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
      `;
      messagesArea.appendChild(bubble);
    });

    // Auto-scroll to bottom of messages
    setTimeout(() => {
      messagesArea.scrollTop = messagesArea.scrollHeight;
    }, 50);
  }

  // Loading Indicator
  if (props.isLoading) {
    const loadingBubble = document.createElement("div");
    loadingBubble.className = "flex items-center gap-2 text-xs text-slate-400 p-2";
    loadingBubble.innerHTML = `
      <div class="flex items-center gap-1">
        <span class="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
        <span class="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse delay-150"></span>
        <span class="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse delay-300"></span>
      </div>
      <span class="text-[11px] font-mono text-cyan-300">Alpha is evaluating market structure...</span>
    `;
    messagesArea.appendChild(loadingBubble);
  }

  // Input Field & Send Button
  const inputForm = document.createElement("form");
  inputForm.className = "flex items-center gap-1.5";
  inputForm.onsubmit = (e) => {
    e.preventDefault();
    const input = inputForm.querySelector<HTMLInputElement>("input");
    if (input && input.value.trim().length > 0 && !props.isLoading) {
      const text = input.value.trim();
      input.value = "";
      props.onSendMessage(text);
    }
  };

  const inputEl = document.createElement("input");
  inputEl.type = "text";
  inputEl.placeholder = props.analysis?.asset
    ? `Ask Alpha about this ${symbol} setup...`
    : "Ask Alpha a follow-up question...";
  inputEl.disabled = props.isLoading;
  inputEl.className =
    "flex-1 bg-slate-950/90 border border-slate-800 focus:border-cyan-500/60 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none transition-colors";

  const sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.disabled = props.isLoading;
  sendBtn.className =
    "p-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm";
  sendBtn.innerHTML = renderIcon("send", "w-4 h-4 text-slate-950");

  inputForm.appendChild(inputEl);
  inputForm.appendChild(sendBtn);

  if (props.messages.length > 0 || props.isLoading) {
    container.appendChild(messagesArea);
  }
  container.appendChild(chipsContainer);
  container.appendChild(inputForm);

  return container;
}
