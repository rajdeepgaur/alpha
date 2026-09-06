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
          className="bg-slate-900/95 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg shadow-xl text-xs font-medium animate-fade-in pointer-events-auto flex items-center gap-1.5"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
};

