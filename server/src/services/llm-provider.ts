import type { LanguageModel, generateText } from "ai";
import { createGoogleGenerativeAI, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { LLM_KEY_VARS, type LlmProviderId, env, isKeySet } from "../config/env.js";

type ProviderOptions = NonNullable<Parameters<typeof generateText>[0]["providerOptions"]>;

// Gemini's safety filters on the four harm categories. BLOCK_MEDIUM_AND_ABOVE passed the
// demo charts and blunt trading questions with no false blocks (Spike, 2026-12-23).
const GEMINI_SAFETY_SETTINGS: GoogleLanguageModelOptions["safetySettings"] = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" }
];

// The one place providers and their default models are named.
// env.ts has already checked the keys, so at most one provider is chosen here.
const PROVIDERS: Record<
  LlmProviderId,
  {
    defaultModel: string;
    // Whether the default models take `temperature`. The OpenAI and Anthropic ones don't.
    acceptsTemperature: boolean;
    // Whether the provider has a JSON response mode. Anthropic's doesn't: the SDK warns and ignores it.
    hasJsonMode: boolean;
    // Sent with every call. OpenAI and Anthropic keep their built-in policies and need nothing extra.
    providerOptions?: ProviderOptions;
    create: (apiKey: string, modelId: string) => LanguageModel;
  }
> = {
  gemini: {
    defaultModel: "gemini-3.5-flash-lite",
    acceptsTemperature: true,
    hasJsonMode: true,
    providerOptions: {
      google: { safetySettings: GEMINI_SAFETY_SETTINGS } satisfies GoogleLanguageModelOptions
    },
    create: (apiKey, modelId) => createGoogleGenerativeAI({ apiKey })(modelId)
  },
  openai: {
    defaultModel: "gpt-6-luna",
    acceptsTemperature: false,
    hasJsonMode: true,
    create: (apiKey, modelId) => createOpenAI({ apiKey })(modelId)
  },
  anthropic: {
    defaultModel: "claude-haiku-5-5",
    acceptsTemperature: false,
    hasJsonMode: false,
    create: (apiKey, modelId) => createAnthropic({ apiKey })(modelId)
  }
};

export interface Llm {
  model: LanguageModel;
  // What a saved scan records as its model
  modelName: string;
  acceptsTemperature: boolean;
  hasJsonMode: boolean;
  providerOptions?: ProviderOptions;
}

function chooseProvider(): LlmProviderId | null {
  if (env.LLM_PROVIDER) return env.LLM_PROVIDER;
  const withKey = (Object.keys(LLM_KEY_VARS) as LlmProviderId[]).filter((id) => isKeySet(env[LLM_KEY_VARS[id]]));
  return withKey[0] ?? null;
}

function createLlm(): Llm | null {
  const id = chooseProvider();
  if (!id) return null; // no key: the dev mock answers (env.ts forbids this in production)

  const provider = PROVIDERS[id];
  const modelName = env.LLM_MODEL ?? provider.defaultModel;
  // A client that can't be created throws here, at startup, rather than serving mock answers.
  return {
    model: provider.create(env[LLM_KEY_VARS[id]].trim(), modelName),
    modelName,
    acceptsTemperature: provider.acceptsTemperature,
    hasJsonMode: provider.hasJsonMode,
    providerOptions: provider.providerOptions
  };
}

/** The configured model, or null when no key is set (development only). */
export const llm = createLlm();
