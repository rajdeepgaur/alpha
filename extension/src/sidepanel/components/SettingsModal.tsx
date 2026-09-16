/**
 * SettingsModal Component
 * Shows the authenticated Google account, plan/usage, sign out, and backend endpoint.
 */
import { useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { Settings, X, LogOut } from "lucide-preact";
import type { UserProfile, UsageStatus } from "@alpha/shared";

export interface SettingsModalProps {
  user: UserProfile | null;
  usage: UsageStatus | null;
  backendUrl: string;
  onSignOut: () => void;
  onSaveSettings: (settings: { backendUrl: string }) => void;
  onClose: () => void;
}

export const SettingsModal: FunctionalComponent<SettingsModalProps> = ({
  user,
  usage,
  backendUrl: initialBackendUrl,
  onSignOut,
  onSaveSettings,
  onClose,
}) => {
  const [formBackendUrl, setFormBackendUrl] = useState(initialBackendUrl);

  const rem = usage?.scansRemaining ?? 2;
  const max = usage?.maxDailyScans ?? 2;

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    onSaveSettings({
      backendUrl: formBackendUrl.trim() || "http://localhost:3001",
    });
  };

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 z-50 animate-fade-in"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-200">
              Alpha Settings
            </h2>
          </div>
          <button
            type="button"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 space-y-4 text-xs overflow-y-auto max-h-[75vh]">
          {/* 1. Account & Plan Section */}
          <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-slate-400 uppercase">
                Authenticated User
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                  user?.plan === "PRO"
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                {user?.plan ?? "FREE"} PLAN
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-cyan-900/60 border border-cyan-500/40 flex items-center justify-center font-bold text-cyan-300">
                {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="truncate">
                <p className="font-semibold text-slate-100 truncate">
                  {user?.name || "Alpha Trader"}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {user?.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700/80 text-rose-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* 2. Daily Quota Info */}
          <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-slate-400 uppercase">
                Daily Usage Quota
              </span>
              <span
                className={`text-xs font-mono font-bold ${
                  rem > 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {rem} / {max} Available
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-500 rounded-full"
                style={{ width: `${(rem / max) * 100}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500">Resets daily at 00:00 UTC</p>
          </div>

          {/* 3. Backend Settings Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase text-slate-400">
                Backend API URL
              </label>
              <input
                type="text"
                value={formBackendUrl}
                onInput={(e) =>
                  setFormBackendUrl((e.target as HTMLInputElement).value)
                }
                className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none font-mono"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-colors shadow-accent-glow"
            >
              Save Settings
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
