import type { LanguageModel } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { LLM_KEY_VARS, type LlmProviderId, env, isKeySet } from "../config/env.js";

// The one place providers and their default models are named.
// env.ts has already checked the keys, so at most one provider is chosen here.
const PROVIDERS: Record<
  LlmProviderId,
  {
    defaultModel: string;
    // Whether the default models take `temperature`. The OpenAI and Anthropic ones don't.
    acceptsTemperature: boolean;
    create: (apiKey: string, modelId: string) => LanguageModel;
  }
> = {
  gemini: {
    defaultModel: "gemini-3.5-flash-lite",
    acceptsTemperature: true,
    create: (apiKey, modelId) => createGoogleGenerativeAI({ apiKey })(modelId)
  },
  openai: {
    defaultModel: "gpt-6-luna",
    acceptsTemperature: false,
    create: (apiKey, modelId) => createOpenAI({ apiKey })(modelId)
  },
  anthropic: {
    defaultModel: "claude-haiku-5-5",
    acceptsTemperature: false,
    create: (apiKey, modelId) => createAnthropic({ apiKey })(modelId)
  }
};

export interface Llm {
  model: LanguageModel;
  // What a saved scan records as its model
  modelName: string;
  acceptsTemperature: boolean;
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
    acceptsTemperature: provider.acceptsTemperature
  };
}

/** The configured model, or null when no key is set (development only). */
export const llm = createLlm();
