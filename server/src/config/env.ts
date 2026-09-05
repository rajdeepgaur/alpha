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
  DATABASE_URL: z.string().optional(),
  NEON_AUTH_URL: z.string().optional(),
  JWT_SECRET: z.string().optional(),
  ALLOW_ANONYMOUS_DEV: z
    .string()
    .default("true")
    .transform((val) => val === "true" || val === "1")
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables configuration:", JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof EnvSchema>;
