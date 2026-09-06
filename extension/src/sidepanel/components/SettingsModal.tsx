/**
 * SettingsModal Component
 * Configures Google Account, Neon Auth state, backend endpoints, and BYOK Gemini API Key.
 */
import { useState } from "preact/hooks";
import type { FunctionalComponent } from "preact";
import { Icon } from "./Icon";
import type { UserProfile, UsageStatus } from "@alpha/shared";

export interface SettingsModalProps {
  user: UserProfile | null;
  usage: UsageStatus | null;
  backendUrl: string;
  byokApiKey: string;
  useByok: boolean;
  onSignInGoogle: () => void;
  onSignInGuest: () => void;
  onSignOut: () => void;
  onSaveSettings: (settings: {
    backendUrl: string;
    byokApiKey: string;
    useByok: boolean;
  }) => void;
  onClose: () => void;
}

export const SettingsModal: FunctionalComponent<SettingsModalProps> = ({
  user,
  usage,
  backendUrl: initialBackendUrl,
  byokApiKey: initialByokApiKey,
  useByok: initialUseByok,
  onSignInGoogle,
  onSignInGuest,
  onSignOut,
  onSaveSettings,
  onClose,
}) => {
  const [formBackendUrl, setFormBackendUrl] = useState(initialBackendUrl);
  const [formByokKey, setFormByokKey] = useState(initialByokApiKey);
  const [formUseByok, setFormUseByok] = useState(initialUseByok);

  const rem = usage?.scansRemaining ?? 2;
  const max = usage?.maxDailyScans ?? 2;

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    onSaveSettings({
      backendUrl: formBackendUrl.trim() || "http://localhost:3001",
      byokApiKey: formByokKey.trim(),
      useByok: formUseByok,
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
            <Icon name="settings" className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-200">
              Alpha Settings
            </h2>
          </div>
          <button
            type="button"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            onClick={onClose}
          >
            <Icon name="x" className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 space-y-4 text-xs overflow-y-auto max-h-[75vh]">
          {/* 1. Account & Plan Section */}
          <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 space-y-2.5">
            {user ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 uppercase">
                    Authenticated User
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                      user.plan === "PRO"
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {user.plan} PLAN
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-cyan-900/60 border border-cyan-500/40 flex items-center justify-center font-bold text-cyan-300">
                    {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                  </div>
                  <div className="truncate">
                    <p className="font-semibold text-slate-100 truncate">
                      {user.name || "Alpha Trader"}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700/80 text-rose-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Icon name="log-out" className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <h4 className="font-semibold text-slate-100">
                    Sign In to Alpha
                  </h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Sign in with Google to sync preferences and access your
                    daily free scans.
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    className="w-full py-2 px-3 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Sign in with Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={onSignInGuest}
                    className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Icon name="zap" className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Continue as Guest (2 Scans/Day)</span>
                  </button>
                </div>
              </>
            )}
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

          {/* 3. Backend & BYOK Settings Form */}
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

            <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="font-bold text-slate-200 text-xs">
                    Direct BYOK Mode
                  </h5>
                  <p className="text-[10px] text-slate-400">
                    Use your own Google Gemini 2.0 API Key
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={formUseByok}
                  onChange={(e) =>
                    setFormUseByok((e.target as HTMLInputElement).checked)
                  }
                  className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                />
              </div>
              <div className="space-y-1 pt-1">
                <label className="text-[10px] font-mono uppercase text-slate-400">
                  Gemini API Key
                </label>
                <input
                  type="password"
                  value={formByokKey}
                  placeholder="AIzaSy..."
                  onInput={(e) =>
                    setFormByokKey((e.target as HTMLInputElement).value)
                  }
                  className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none font-mono"
                />
              </div>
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

