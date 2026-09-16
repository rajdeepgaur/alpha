import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins/bearer";
import { db } from "../db/index.js";
import { env } from "../config/env.js";

// Fixed extension ID derived from extension/.secrets/extension-key.pem (see AGENTS.md).
export const ALPHA_EXTENSION_ID = "akbfcmllndjdgjddphoemchomhpjmflh";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg" }),
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET
    }
  },
  trustedOrigins: [env.WEB_ORIGIN, `chrome-extension://${ALPHA_EXTENSION_ID}`],
  plugins: [bearer()],
  advanced: { useSecureCookies: env.NODE_ENV === "production" }
});
