/**
 * SignInGate Component
 * Full-panel gate shown until the user is authenticated — no guest mode, no BYOK.
 */
import type { FunctionalComponent } from "preact";
import { LogIn } from "lucide-preact";

export interface SignInGateProps {
  onSignIn: () => void;
}

export const SignInGate: FunctionalComponent<SignInGateProps> = ({ onSignIn }) => {
  return (
    <div className="flex-1 flex items-center justify-center px-4">
      <div className="w-full max-w-xs glass-panel rounded-2xl p-6 text-center animate-fade-in">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center shadow-accent-glow p-1 mx-auto mb-4">
          <span className="font-bold text-lg text-slate-950 font-mono tracking-tighter">α</span>
        </div>
        <h2 className="text-sm font-bold text-white">Sign in to Alpha</h2>
        <p className="mt-2 text-xs text-slate-400 leading-relaxed">
          You'll need to sign in to start scanning charts.
        </p>

        <button
          type="button"
          onClick={onSignIn}
          className="mt-5 w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-bullish-glow transition-all active:scale-98"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Sign In / Sign Up</span>
        </button>

        <p className="mt-4 text-[10px] text-slate-500">2 free scans every day. No credit card.</p>
      </div>
    </div>
  );
};
