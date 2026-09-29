/**
 * SignInGate Component
 * Full-panel gate shown until the user is authenticated — no guest mode, no BYOK.
 * A ghosted, faded-out preview of a real result card fades into the sign-in prompt below it.
 */
import type { FunctionalComponent } from "preact";
import { LogIn } from "lucide-preact";

export interface SignInGateProps {
  onSignIn: () => void;
}

export const SignInGate: FunctionalComponent<SignInGateProps> = ({ onSignIn }) => {
  return (
    <div className="flex-1 flex flex-col overflow-hidden relative">
      {/* Ghosted preview, fading into the sign-in card below */}
      <div className="relative px-4 pt-5">
        <div className="opacity-30 saturate-[0.7] bg-raised border border-hairline rounded-card p-4">
          <div className="flex items-center gap-2.5 mb-2.5">
            <span className="font-sans font-bold text-11 text-ground bg-teal px-2.5 py-[5px] rounded-chip">
              BULLISH
            </span>
            <span className="font-sans font-semibold text-12 text-ink">Bullish Bias</span>
          </div>
          <div className="h-[7px] w-[88%] bg-hairline rounded-[3px] mb-1.5" />
          <div className="h-[7px] w-[64%] bg-hairline rounded-[3px]" />
        </div>
        <div
          className="absolute left-0 right-0 bottom-0 h-[120px]"
          style={{ background: "linear-gradient(to bottom, rgba(11,14,18,0) 0%, #0B0E12 92%)" }}
        />
      </div>

      <div className="flex-1 flex items-center justify-center px-8 pb-12">
        <div className="w-full bg-raised border border-hairline rounded-card p-7 text-center shadow-[0_20px_60px_-16px_rgba(0,0,0,0.5)]">
          <div className="w-11 h-11 rounded-card bg-teal flex items-center justify-center mx-auto mb-[18px]">
            <span className="font-display font-bold text-19 text-ground">α</span>
          </div>
          <h2 className="font-display font-semibold text-17 text-ink">Sign in to Alpha</h2>
          <p className="mt-2 font-sans text-13 leading-[1.6] text-muted">
            You'll need to sign in to start scanning charts.
          </p>

          <button
            type="button"
            onClick={onSignIn}
            className="mt-5 w-full py-3 rounded-[9px] bg-teal font-sans font-semibold text-14 text-ground flex items-center justify-center gap-2 transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In / Sign Up</span>
          </button>

          <p className="mt-3 font-mono text-11 text-muted">2 free scans every day · no card</p>
        </div>
      </div>
    </div>
  );
};
