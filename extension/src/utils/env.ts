// Single source of truth for the "no .env file present" dev defaults —
// referenced by every requireEnv() call site (browser-bundled and
// manifest.config.ts's Node-side config) instead of each repeating the
// literal. Plain string constants only — safe to import from either context.
export const DEV_DEFAULTS = {
  webOrigin: "http://localhost:5510",
  apiOrigin: "http://localhost:3001",
} as const;

/**
 * Build-time env accessor: trusts a missing var in dev (falls back to the
 * local default so `npm run dev` works without a .env file), but fails loudly
 * in a production build instead of silently shipping a localhost URL.
 */
export function requireEnv(value: string | undefined, name: string, devFallback: string): string {
  if (value) return value;
  if (import.meta.env.PROD) {
    throw new Error(`${name} is required in production builds — set it in .env.production`);
  }
  return devFallback;
}
