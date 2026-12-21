/**
 * Toast Notification Container
 * Renders non-intrusive floating feedback messages, above the History drawer too.
 * A teal dot for news, a red one for a scan that failed or saved nothing.
 */
import type { FunctionalComponent } from "preact";
import type { ToastItem } from "../hooks/useAlphaState";

export interface ToastProps {
  toasts: ToastItem[];
}

export const Toast: FunctionalComponent<ToastProps> = ({ toasts }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[60] pointer-events-none flex flex-col gap-2 items-center w-max max-w-[calc(100%-32px)]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="bg-raised border border-hairline text-ink px-3 py-2 rounded-chip shadow-xl font-sans text-12 font-medium animate-fade-in pointer-events-auto flex items-center gap-[7px]"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${toast.tone === "red" ? "bg-red" : "bg-teal-2"}`}
            aria-hidden="true"
          />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
};
