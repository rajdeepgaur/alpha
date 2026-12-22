/**
 * /demo: five saved scans, shown with the extension's own result components.
 * Fully static: no sign-in and no server calls (Build Spec › Demo page (W)).
 */
import { render, type JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Info, Sparkles } from "lucide-preact";
import type { Verdict } from "@alpha/shared";
import { VerdictCard } from "../../../extension/src/sidepanel/components/VerdictCard";
import { TradeMatrix } from "../../../extension/src/sidepanel/components/TradeMatrix";
import { ConfluenceList } from "../../../extension/src/sidepanel/components/ConfluenceList";
import { loadDemoScans, type DemoScan } from "./demo-data";

const scans = loadDemoScans();

/** Picker pill colours, matching VerdictCard's badge for each verdict. */
const VERDICT_PILL: Partial<Record<Verdict, string>> = {
  BULLISH: "text-teal-2 bg-teal/[0.14]",
  BEARISH: "text-red bg-red/[0.14]",
  WATCH: "text-teal-2 border border-teal",
  NEUTRAL: "text-amber border border-amber",
};

/** "12 Dec 2026" */
function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

/** "12 Dec 2026, 09:40 GMT+5:30" in the viewer's time zone. */
function formatScanned(iso: string): string {
  return new Date(iso).toLocaleString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

/** The 0-based scan index from ?scan=<n> (1-based); the first scan when absent or out of range. */
function initialIndex(): number {
  const n = Number(new URLSearchParams(window.location.search).get("scan"));
  return Number.isInteger(n) && n >= 1 && n <= scans.length ? n - 1 : 0;
}

function Picker({ selected, onSelect }: { selected: number; onSelect: (i: number) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  // Phone: the picker scrolls sideways; keep the selected scan in view. Scrolls
  // the strip only (scrollIntoView would also scroll the page).
  useEffect(() => {
    const box = strip.current;
    const button = buttons.current[selected];
    if (!box || !button || box.scrollWidth <= box.clientWidth) return;
    const left = button.offsetLeft - box.offsetLeft;
    const right = left + button.offsetWidth;
    if (left < box.scrollLeft) box.scrollLeft = left - 20;
    else if (right > box.scrollLeft + box.clientWidth) box.scrollLeft = right - box.clientWidth + 20;
  }, [selected]);

  return (
    <div
      ref={strip}
      role="group"
      aria-label="Saved scans"
      className="no-scrollbar flex gap-2.5 sm:gap-3 overflow-x-auto -mx-5 px-5 sm:mx-0 sm:px-0 sm:overflow-visible"
    >
      {scans.map(({ shownAt, detail: { scan } }, i) => {
        const isSelected = i === selected;
        return (
          <button
            key={scan.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(i)}
            className={`flex-[0_0_168px] sm:flex-1 sm:min-w-0 flex flex-col gap-2 text-left rounded-[10px] px-3.5 py-3 border transition-colors ${
              isSelected ? "bg-teal/[0.08] border-teal-2/60" : "bg-raised border-hairline hover:border-ink/25"
            }`}
          >
            <span className="flex items-center gap-[7px] min-w-0">
              <span className="font-mono font-semibold text-13 text-ink truncate">{scan.asset ?? "Chart"}</span>
              {scan.timeframe && (
                <span className="font-mono text-11 text-muted bg-raised-2 px-1.5 py-0.5 rounded-[5px] shrink-0">
                  {scan.timeframe}
                </span>
              )}
            </span>
            <span className="flex items-center gap-2">
              <span
                className={`font-sans font-bold text-10 tracking-[0.04em] px-[7px] py-[3px] rounded-[5px] ${
                  VERDICT_PILL[scan.verdict] ?? "text-ink bg-raised-2"
                }`}
              >
                {scan.verdict}
              </span>
              <span className="font-mono text-11 text-muted whitespace-nowrap">{formatDay(shownAt)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Chart({ demo }: { demo: DemoScan }) {
  const { scan } = demo.detail;
  const label = [scan.asset, scan.timeframe].filter(Boolean).join(" · ");
  return (
    <figure className="m-0 flex flex-col gap-2">
      <img
        src={demo.chartUrl}
        alt={`Chart of ${label || "the scanned asset"}, as scanned on ${formatScanned(demo.shownAt)}`}
        className="block w-full aspect-[2/1] object-contain bg-raised border border-hairline rounded-card"
      />
      <figcaption className="flex justify-between items-center gap-x-2.5 gap-y-1 flex-wrap font-sans text-13 text-muted">
        <span>
          {label && `${label} · `}scanned {formatScanned(demo.shownAt)}
        </span>
        {demo.credit && <span className="text-13 text-ink/80">{demo.credit}</span>}
      </figcaption>
    </figure>
  );
}

function Analysis({ demo, onShowToast }: { demo: DemoScan; onShowToast: (msg: string) => void }) {
  const { scan } = demo.detail;
  const analysis = scan.analysis;
  return (
    <div aria-label="Analysis" role="region" className="flex flex-col gap-4 min-w-0">
      <VerdictCard
        verdict={analysis.verdict}
        summary={analysis.summary || analysis.message}
        timestamp={demo.shownAt}
        showDate
        asset={analysis.asset}
        timeframe={analysis.timeframe}
      />
      {(analysis.bullishScenario || analysis.bearishScenario) && (
        <TradeMatrix
          bullishScenario={analysis.bullishScenario}
          bearishScenario={analysis.bearishScenario}
          asset={analysis.asset}
          onShowToast={onShowToast}
        />
      )}
      {analysis.technicalConfluences && <ConfluenceList confluences={analysis.technicalConfluences} />}
    </div>
  );
}

/** `**bold**` spans as <strong>; everything else stays plain text. */
function renderInline(text: string): (string | JSX.Element)[] {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
}

/**
 * The small markdown subset the chat answers use: paragraphs split by blank
 * lines, "- " / "* " bullet lists, and **bold**. Built as elements, never as HTML.
 */
function ChatMarkdown({ text }: { text: string }) {
  const blocks: JSX.Element[] = [];
  let paragraph: string[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push(
        <p key={blocks.length} className="m-0">
          {paragraph.flatMap((line, i) => (i ? [<br key={`br${i}`} />, ...renderInline(line)] : renderInline(line)))}
        </p>,
      );
      paragraph = [];
    }
    if (bullets.length) {
      blocks.push(
        <ul key={blocks.length} className="m-0 pl-[18px] list-disc flex flex-col gap-1">
          {bullets.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (!line) flush();
    else if (bullet) {
      if (paragraph.length) flush();
      bullets.push(bullet[1]);
    } else {
      if (bullets.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return <div className="flex flex-col gap-2.5">{blocks}</div>;
}

function Transcript({ demo }: { demo: DemoScan }) {
  const { messages } = demo.detail;
  return (
    <section
      aria-labelledby="chat-heading"
      className="bg-raised border border-hairline rounded-card p-[18px] flex flex-col gap-3.5"
    >
      <div className="flex justify-between items-center gap-2.5 flex-wrap">
        <h2
          id="chat-heading"
          className="m-0 flex items-center gap-[7px] font-mono font-medium text-11 tracking-[0.06em] uppercase text-teal-2"
        >
          <Sparkles className="w-3 h-3" aria-hidden="true" />
          Follow-up chat
        </h2>
        <span className="font-mono text-11 text-muted">Recorded · read-only</span>
      </div>
      {messages.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`max-w-[85%] px-[13px] py-2.5 font-sans text-13 ${
                  isUser
                    ? "self-end bg-teal text-ground font-medium leading-[1.55] whitespace-pre-wrap rounded-[12px_12px_2px_12px]"
                    : "self-start bg-raised-2 border border-hairline text-ink leading-[1.6] rounded-[12px_12px_12px_2px]"
                }`}
              >
                <span className="sr-only">{isUser ? "Question: " : "Alpha: "}</span>
                {isUser ? msg.content : <ChatMarkdown text={msg.content} />}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="m-0 font-sans text-13 text-muted">No follow-up questions were asked about this scan.</p>
      )}
      <p className="m-0 pt-3 border-t border-hairline font-sans text-12 leading-normal text-muted">
        This conversation was saved with the scan. You can't send messages in the demo.
      </p>
    </section>
  );
}

function DemoPage() {
  const [selected, setSelected] = useState(initialIndex);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number>();

  const select = (i: number) => {
    setSelected(i);
    const url = new URL(window.location.href);
    url.searchParams.set("scan", String(i + 1));
    window.history.replaceState(null, "", url);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2500);
  };

  const demo = scans[selected];

  return (
    <>
      <div className="flex flex-col gap-3.5">
        <p className="m-0 font-mono text-12 tracking-[0.12em] uppercase text-teal-2">Demo</p>
        <h1 className="m-0 font-display font-semibold text-[30px] sm:text-[40px] leading-[1.12] text-ink">
          See what Alpha reads from a chart
        </h1>
        <p className="m-0 font-sans text-[15.5px] leading-relaxed text-muted max-w-[620px]">
          Five real scans, each with its saved analysis and the follow-up questions asked about it. No sign-in
          needed.
        </p>
        <div
          role="note"
          className="flex gap-2.5 items-start bg-amber/[0.07] border border-amber/35 rounded-[10px] px-3.5 py-3 max-w-[760px]"
        >
          <Info className="w-4 h-4 shrink-0 mt-px text-amber" aria-hidden="true" />
          <span className="font-sans text-13 leading-[1.55] text-ink">
            These are saved examples, shown as they were on their scan dates. They are not live analysis and not
            financial advice.
          </span>
        </div>
      </div>

      {demo ? (
        <>
          <Picker selected={selected} onSelect={select} />
          <div className="grid gap-6 lg:gap-7 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] items-start">
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
              <Chart demo={demo} />
            </div>
            <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
              <Analysis key={demo.folder} demo={demo} onShowToast={showToast} />
            </div>
            <div className="min-w-0 lg:col-start-1 lg:row-start-2">
              <Transcript demo={demo} />
            </div>
          </div>
        </>
      ) : (
        <p className="m-0 font-sans text-13 text-muted">The demo scans couldn't be loaded.</p>
      )}

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-row bg-raised-2 border border-hairline font-sans text-13 text-ink shadow-lg transition-opacity ${
          toast ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {toast}
      </div>
    </>
  );
}

render(<DemoPage />, document.getElementById("demo-root")!);
