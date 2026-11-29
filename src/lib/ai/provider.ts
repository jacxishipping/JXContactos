import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { maskApiKey } from "@/lib/ai/secrets";
import {
  getRuntimeApiKey,
  getRuntimeBaseUrl,
  getRuntimeModelId,
  getRuntimeAiSettingsSnapshot,
} from "@/lib/ai/settings-store";

export type AiProviderMode = "custom" | "gateway" | "openai" | "none";

export type AiProviderStatus = {
  configured: boolean;
  mode: AiProviderMode;
  source: "runtime" | "env" | "none";
  modelId: string;
  baseUrl: string | null;
  apiKeyConfigured: boolean;
  apiKeyHint: string | null;
  label: string;
  runtime: ReturnType<typeof getRuntimeAiSettingsSnapshot>;
};

type ResolvedProvider =
  | {
      mode: "custom";
      source: "runtime" | "env";
      baseUrl: string;
      apiKey: string;
      modelId: string;
    }
  | {
      mode: "gateway";
      source: "env";
      modelId: string;
      apiKey: string | null;
    }
  | {
      mode: "openai";
      source: "runtime" | "env";
      apiKey: string;
      modelId: string;
    }
  | { mode: "none"; source: "none"; modelId: string };

const DEFAULT_GATEWAY_MODEL = "openai/gpt-4o-mini";
const DEFAULT_COMPAT_MODEL = "gpt-4o-mini";

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * Resolution order:
 * 1. Runtime UI settings with a custom base URL + API key
 * 2. Env custom provider: AI_BASE_URL + AI_API_KEY (or CUSTOM_AI_API_KEY)
 * 3. Vercel AI Gateway (AI_GATEWAY_API_KEY / VERCEL_OIDC_TOKEN) — plain model string
 * 4. Direct OpenAI (OPENAI_API_KEY) or runtime key without custom base URL
 */
export function resolveProvider(): ResolvedProvider {
  const runtimeBaseUrl = getRuntimeBaseUrl();
  const runtimeApiKey = getRuntimeApiKey();
  const runtimeModelId = getRuntimeModelId();

  const envBaseUrl = env("AI_BASE_URL");
  const envCustomKey = env("AI_API_KEY") ?? env("CUSTOM_AI_API_KEY");
  const envModel = env("AI_MODEL");
  const gatewayKey = env("AI_GATEWAY_API_KEY");
  const openaiKey = env("OPENAI_API_KEY");
  const oidc = env("VERCEL_OIDC_TOKEN");

  const customKey =
    runtimeApiKey || envCustomKey || (runtimeBaseUrl || envBaseUrl ? openaiKey : null);
  const customBase = runtimeBaseUrl || (envBaseUrl ? stripTrailingSlash(envBaseUrl) : null);

  if (customBase && customKey) {
    const fromRuntime = Boolean(runtimeBaseUrl || runtimeApiKey);
    return {
      mode: "custom",
      source: fromRuntime ? "runtime" : "env",
      baseUrl: customBase,
      apiKey: customKey,
      modelId: runtimeModelId || envModel || DEFAULT_COMPAT_MODEL,
    };
  }

  if (gatewayKey || oidc) {
    return {
      mode: "gateway",
      source: "env",
      modelId: runtimeModelId || envModel || DEFAULT_GATEWAY_MODEL,
      apiKey: gatewayKey,
    };
  }

  if (runtimeApiKey) {
    return {
      mode: "openai",
      source: "runtime",
      apiKey: runtimeApiKey,
      modelId: runtimeModelId || envModel || DEFAULT_COMPAT_MODEL,
    };
  }

  if (openaiKey) {
    return {
      mode: "openai",
      source: "env",
      apiKey: openaiKey,
      modelId: runtimeModelId || envModel || DEFAULT_COMPAT_MODEL,
    };
  }

  return {
    mode: "none",
    source: "none",
    modelId: runtimeModelId || envModel || DEFAULT_GATEWAY_MODEL,
  };
}

/**
 * Language model for chat + domain AI extract.
 * Custom / direct OpenAI use Chat Completions (`.chat`) so OpenAI-compatible
 * base URLs work (Groq, Together, Ollama, Azure-compatible, etc.).
 */
export function getLanguageModel(): LanguageModel | string {
  const resolved = resolveProvider();

  if (resolved.mode === "custom") {
    const provider = createOpenAI({
      name: "custom",
      apiKey: resolved.apiKey,
      baseURL: resolved.baseUrl,
    });
    return provider.chat(resolved.modelId);
  }

  if (resolved.mode === "openai") {
    const provider = createOpenAI({
      apiKey: resolved.apiKey,
    });
    return provider.chat(resolved.modelId);
  }

  if (resolved.mode === "gateway") {
    return resolved.modelId;
  }

  throw new Error(
    "No AI provider configured. Set AI_GATEWAY_API_KEY, or AI_BASE_URL + AI_API_KEY, or OPENAI_API_KEY — or configure a provider in Settings.",
  );
}

export function hasAiProvider(): boolean {
  return resolveProvider().mode !== "none";
}

export function requireAiProvider(actionLabel: string): void {
  if (hasAiProvider()) return;
  throw new Error(
    `AI provider key required for ${actionLabel}. Set AI_GATEWAY_API_KEY, AI_BASE_URL + AI_API_KEY, or OPENAI_API_KEY (or use Settings).`,
  );
}

export function getAiProviderStatus(): AiProviderStatus {
  const resolved = resolveProvider();
  const runtime = getRuntimeAiSettingsSnapshot();

  if (resolved.mode === "custom") {
    return {
      configured: true,
      mode: "custom",
      source: resolved.source,
      modelId: resolved.modelId,
      baseUrl: resolved.baseUrl,
      apiKeyConfigured: true,
      apiKeyHint: maskApiKey(resolved.apiKey),
      label: `Custom · ${resolved.baseUrl}`,
      runtime,
    };
  }

  if (resolved.mode === "gateway") {
    return {
      configured: true,
      mode: "gateway",
      source: "env",
      modelId: resolved.modelId,
      baseUrl: null,
      apiKeyConfigured: Boolean(resolved.apiKey || env("VERCEL_OIDC_TOKEN")),
      apiKeyHint: resolved.apiKey ? maskApiKey(resolved.apiKey) : "OIDC",
      label: "Vercel AI Gateway",
      runtime,
    };
  }

  if (resolved.mode === "openai") {
    return {
      configured: true,
      mode: "openai",
      source: resolved.source,
      modelId: resolved.modelId,
      baseUrl: "https://api.openai.com/v1",
      apiKeyConfigured: true,
      apiKeyHint: maskApiKey(resolved.apiKey),
      label: "OpenAI",
      runtime,
    };
  }

  return {
    configured: false,
    mode: "none",
    source: "none",
    modelId: resolved.modelId,
    baseUrl: runtime.baseUrl,
    apiKeyConfigured: runtime.apiKeyConfigured,
    apiKeyHint: runtime.apiKeyHint,
    label: "Not configured",
    runtime,
  };
}
