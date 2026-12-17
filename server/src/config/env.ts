import { config } from "dotenv";
import { z } from "zod";

// Load environment variables from .env file
config();

// The value .env.example ships with; treated as no key at all.
export const GEMINI_API_KEY_PLACEHOLDER = "your_gemini_api_key_here";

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
  FREE_DAILY_SCAN_LIMIT: z.coerce.number().int().positive().default(10),
  // Chat messages each user may send per UTC day, across all their scans.
  CHAT_DAILY_LIMIT: z.coerce.number().int().positive().default(50)
}).superRefine((cfg, ctx) => {
  // Production must never serve the dev mock analysis, so it needs a real key.
  // The message names the variable only, never its value.
  const key = cfg.GEMINI_API_KEY.trim();
  if (cfg.NODE_ENV === "production" && (key === "" || key === GEMINI_API_KEY_PLACEHOLDER)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["GEMINI_API_KEY"],
      message: "GEMINI_API_KEY must be set in production"
    });
  }
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables configuration:", JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof EnvSchema>;
