/**
 * Toast Notification Container
 * Renders non-intrusive floating feedback messages.
 */
import type { FunctionalComponent } from "preact";
import type { ToastItem } from "../hooks/useAlphaState";

export interface ToastProps {
  toasts: ToastItem[];
}

export const Toast: FunctionalComponent<ToastProps> = ({ toasts }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex flex-col gap-2 items-center">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="bg-raised border border-hairline text-ink px-3 py-1.5 rounded-chip shadow-xl font-sans text-12 font-medium animate-fade-in pointer-events-auto flex items-center gap-1.5"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-teal-2 shrink-0" />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
};

