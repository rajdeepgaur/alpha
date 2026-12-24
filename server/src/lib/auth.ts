import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { bearer } from "better-auth/plugins/bearer";
import { db } from "../db/index.js";
import { env } from "../config/env.js";

// Fixed extension ID: Chrome derives it from the public `key` in extension/manifest.config.ts.
export const ALPHA_EXTENSION_ID = "akbfcmllndjdgjddphoemchomhpjmflh";

/**
 * Cuts a failed query's parameters out of text bound for the log. Drizzle puts
 * them in the error message ("Failed query: … params: …"), and for a session
 * lookup they include the session token.
 */
export function cutQueryParams(text: string): string {
  const start = text.indexOf("params:");
  return start === -1 ? text : text.slice(0, start).trimEnd();
}

/**
 * An error's name and code, then those of whatever caused it, e.g.
 * "Error < NeonDbError 57P01". Nothing else in it is safe to log.
 */
function describeError(value: unknown): string | undefined {
  if (!(value instanceof Error)) return undefined;
  const { code } = value as { code?: unknown };
  const own = typeof code === "string" ? `${value.name} ${code}` : value.name;
  const cause = describeError(value.cause);
  return cause ? `${own} < ${cause}` : own;
}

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
  // Where an OAuth error goes when it carries no sign-in state (an expired state
  // cookie, or an error sent back by Google). errorCallbackURL still wins.
  onAPIError: { errorURL: `${env.WEB_ORIGIN}/login` },
  logger: {
    // Better Auth passes whole errors as extra arguments, and those can hold a
    // failed query with a session token in its parameters. Log names and codes only.
    log: (level, message, ...args) => {
      // Typed as a string, but Better Auth also calls logger.error(err).
      const first: unknown = message;
      const text = typeof first === "string" ? cutQueryParams(first) : "";
      const errors = [first, ...args].map(describeError).filter(Boolean);
      const line = [`[Better Auth] ${level}:`, text, errors.length > 0 ? `(${errors.join(", ")})` : ""]
        .filter(Boolean)
        .join(" ");

      if (level === "error") console.error(line);
      else if (level === "warn") console.warn(line);
      else console.log(line);
    }
  },
  // Only signed tokens work as a bearer credential, not the raw session token
  // that get-session and the database hold.
  plugins: [bearer({ requireSignature: true })],
  advanced: { useSecureCookies: env.NODE_ENV === "production" }
});
