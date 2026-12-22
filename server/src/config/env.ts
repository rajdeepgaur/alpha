import { config } from "dotenv";
import { z } from "zod";

// Load environment variables from .env file
config();

// One API key per LLM provider. The provider follows from the key that is set,
// or from LLM_PROVIDER when more than one is. services/llm-provider.ts builds the model.
export const LLM_KEY_VARS = {
  gemini: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY"
} as const;
export type LlmProviderId = keyof typeof LLM_KEY_VARS;
const LLM_PROVIDER_IDS = Object.keys(LLM_KEY_VARS) as [LlmProviderId, ...LlmProviderId[]];

// Placeholder values, like the one older .env files carry, count as no key at all.
const KEY_PLACEHOLDERS = new Set(["your_gemini_api_key_here", "your_openai_api_key_here", "your_anthropic_api_key_here"]);

/** Whether a key variable holds a real key: not empty, not a placeholder. */
export function isKeySet(value: string): boolean {
  const key = value.trim();
  return key !== "" && !KEY_PLACEHOLDERS.has(key);
}

// An empty value reads as unset, so `LLM_PROVIDER=""` in .env is fine.
const emptyAsUnset = (val: unknown) => (typeof val === "string" && val.trim() === "" ? undefined : val);

const EnvSchema = z.object({
  PORT: z
    .string()
    .default("3001")
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive()),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  GEMINI_API_KEY: z.string().default(""),
  OPENAI_API_KEY: z.string().default(""),
  ANTHROPIC_API_KEY: z.string().default(""),
  LLM_PROVIDER: z.preprocess(emptyAsUnset, z.enum(LLM_PROVIDER_IDS).optional()),
  // Replaces the provider's default model
  LLM_MODEL: z.preprocess(emptyAsUnset, z.string().trim().optional()),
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
  // Scans per user per UTC day.
  FREE_DAILY_SCAN_LIMIT: z.coerce.number().int().positive().default(10),
  // Chat messages each user may send per UTC day, across all their scans.
  CHAT_DAILY_LIMIT: z.coerce.number().int().positive().default(50)
}).superRefine((cfg, ctx) => {
  // Every message names variables only, never their values.
  const fail = (path: string, message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  const setKeyVars = LLM_PROVIDER_IDS.map((id) => LLM_KEY_VARS[id]).filter((name) => isKeySet(cfg[name]));
  const allKeyVars = LLM_PROVIDER_IDS.map((id) => LLM_KEY_VARS[id]).join(", ");

  if (cfg.LLM_PROVIDER) {
    const keyVar = LLM_KEY_VARS[cfg.LLM_PROVIDER];
    if (!isKeySet(cfg[keyVar])) fail("LLM_PROVIDER", `LLM_PROVIDER names a provider whose key is not set: set ${keyVar}`);
  } else if (setKeyVars.length > 1) {
    fail("LLM_PROVIDER", `More than one LLM key is set (${setKeyVars.join(", ")}): set LLM_PROVIDER to choose one`);
  }

  // Production must never serve the dev mock analysis, so it needs a real key.
  if (cfg.NODE_ENV === "production" && setKeyVars.length === 0) {
    fail("LLM_PROVIDER", `One of ${allKeyVars} must be set in production`);
  }
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables configuration:", JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof EnvSchema>;
