import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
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
  databaseHooks: {
    user: {
      create: {
        // Invite-only sign-up. Runs only when a new user row is about to be
        // written, so existing users who aren't on the list still sign in.
        before: async (user) => {
          const allowed = env.ALLOWED_EMAILS;
          if (allowed.length > 0 && !allowed.includes(user.email.trim().toLowerCase())) {
            // `code` is required: without it the OAuth callback answers with
            // raw JSON instead of redirecting with ?error=signup_disabled.
            throw new APIError("FORBIDDEN", {
              code: "signup_disabled",
              message: "Sign-up is invite-only"
            });
          }
        }
      }
    }
  },
  trustedOrigins: [env.WEB_ORIGIN, `chrome-extension://${ALPHA_EXTENSION_ID}`],
  plugins: [bearer()],
  advanced: { useSecureCookies: env.NODE_ENV === "production" }
});
