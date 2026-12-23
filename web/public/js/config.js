// Build-time config — set VITE_API_ORIGIN in .env.production before `npm run build`
// for a deploy (see web/.env.example). Falls back to the local dev backend in
// dev builds, but fails loudly instead of silently shipping localhost if a
// production build is missing the var.
function requireEnv(value, name, devFallback) {
  if (value) return value;
  if (import.meta.env.PROD) {
    throw new Error(`${name} is required in production builds — set it in .env.production`);
  }
  return devFallback;
}

export const API_ORIGIN = requireEnv(import.meta.env.VITE_API_ORIGIN, "VITE_API_ORIGIN", "http://localhost:3001");

// Fixed extension ID: Chrome derives it from the public `key` in extension/manifest.config.ts.
export const ALPHA_EXTENSION_ID = "akbfcmllndjdgjddphoemchomhpjmflh";
