import { config } from "dotenv";
import { z } from "zod";

// Load environment variables from .env file
config();

const EnvSchema = z.object({
  PORT: z
    .string()
    .default("3001")
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive()),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  GEMINI_API_KEY: z.string().default(""),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().min(1, "BETTER_AUTH_URL is required"),
  GOOGLE_CLIENT_ID: z.string().min(1, "GOOGLE_CLIENT_ID is required"),
  GOOGLE_CLIENT_SECRET: z.string().min(1, "GOOGLE_CLIENT_SECRET is required"),
  WEB_ORIGIN: z.string().min(1, "WEB_ORIGIN is required"),
  // Comma-separated emails allowed to create an account. Empty = open sign-up.
  ALLOWED_EMAILS: z
    .string()
    .default("")
    .transform((val) =>
      val
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean)
    ),
  // Scans per user per UTC day, unless a subscriptions row sets its own limit.
  FREE_DAILY_SCAN_LIMIT: z.coerce.number().int().positive().default(10)
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables configuration:", JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof EnvSchema>;
