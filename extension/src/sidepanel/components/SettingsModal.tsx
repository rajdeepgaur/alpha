/**
 * SettingsModal Component
 * Account card, daily usage quota, and an upgrade nudge (visual only — no upgrade flow
 * exists yet, per the Settings board).
 */
import type { FunctionalComponent } from "preact";
import { Settings, X, ArrowRight } from "lucide-preact";
import type { UserProfile, UsageStatus } from "@alpha/shared";

export interface SettingsModalProps {
  user: UserProfile | null;
  usage: UsageStatus | null;
  onSignOut: () => void;
  onClose: () => void;
}

export const SettingsModal: FunctionalComponent<SettingsModalProps> = ({
  user,
  usage,
  onSignOut,
  onClose,
}) => {
  const rem = usage?.scansRemaining ?? 2;
  const max = usage?.maxDailyScans ?? 2;
  const pct = max > 0 ? Math.max(0, Math.min(100, (rem / max) * 100)) : 0;

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 bg-ground/80 backdrop-blur-sm flex items-center justify-center p-3 z-50 animate-fade-in"
    >
      <div className="bg-ground border border-hairline rounded-card w-full max-w-sm overflow-hidden shadow-2xl flex flex-col">
        {/* Modal Header */}
        <div className="px-4 py-4 border-b border-hairline flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-[15px] h-[15px] text-muted" />
            <h2 className="font-mono font-semibold text-12 uppercase tracking-wide text-ink">
              Alpha Settings
            </h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-0 bg-transparent">
            <X className="w-4 h-4 text-muted" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 flex flex-col gap-4 overflow-y-auto max-h-[75vh]">
          {/* Account & Plan */}
          <div className="bg-raised border border-hairline rounded-card p-[18px]">
            <div className="flex items-center justify-between mb-3.5">
              <span className="font-mono text-10 tracking-wide uppercase text-muted">Authenticated User</span>
              <span className="font-mono text-10 text-teal-2 bg-teal/10 border border-teal/30 px-2 py-[3px] rounded-[5px]">
                {user?.plan === "PRO" ? "Pro Plan" : "Free Plan"}
              </span>
            </div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-[38px] h-[38px] rounded-full bg-teal flex items-center justify-center font-display font-semibold text-15 text-ground shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="min-w-0">
                <div className="font-sans font-semibold text-14 text-ink truncate">
                  {user?.name || "Alpha Trader"}
                </div>
                <div className="font-sans text-12 text-muted truncate">{user?.email}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full py-2.5 rounded-chip bg-raised-2 border border-hairline text-red font-sans font-semibold text-13 transition-colors hover:border-red/40"
            >
              Sign Out
            </button>
          </div>

          {/* Daily Usage Quota */}
          <div className="bg-raised border border-hairline rounded-card p-[18px]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-mono text-10 tracking-wide uppercase text-muted">Daily Usage Quota</span>
              <span className="font-mono text-12 font-semibold text-ink">
                {rem} / {max} Available
              </span>
            </div>
            <div className="h-[5px] bg-raised-2 rounded-[3px] overflow-hidden mb-2.5">
              <div className="h-full bg-teal" style={{ width: `${pct}%` }} />
            </div>
            <div className="font-sans text-11 text-muted">Resets daily at 00:00 UTC.</div>
          </div>

          {/* Upgrade nudge */}
          <div className="bg-teal/5 border border-teal/25 rounded-card p-4">
            <div className="font-sans font-semibold text-13 text-ink mb-[5px]">Need more scans?</div>
            <div className="font-sans text-12 leading-[1.55] text-muted mb-3">
              Upgrade for unlimited daily scans and priority analysis.
            </div>
            <button
              type="button"
              className="inline-flex items-center gap-[5px] bg-transparent p-0 font-sans font-semibold text-12 text-teal-2"
            >
              Upgrade plan
              <ArrowRight className="w-[11px] h-[11px]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
