import { decryptSecret, encryptSecret, maskApiKey } from "@/lib/ai/secrets";

export type RuntimeAiSettingsInput = {
  /** OpenAI-compatible base URL, e.g. https://api.groq.com/openai/v1 */
  baseUrl?: string | null;
  /** Provider model id (not necessarily gateway-prefixed) */
  modelId?: string | null;
  /**
   * API key. Omit or pass null/empty to keep the existing runtime key.
   * Pass a new non-empty string to replace. Use clearApiKey to remove.
   */
  apiKey?: string | null;
  clearApiKey?: boolean;
};

type RuntimeAiSettingsState = {
  baseUrl: string | null;
  modelId: string | null;
  /** AES-GCM ciphertext; never expose to clients */
  encryptedApiKey: string | null;
  updatedAt: string | null;
};

const state: RuntimeAiSettingsState = {
  baseUrl: null,
  modelId: null,
  encryptedApiKey: null,
  updatedAt: null,
};

function normalizeBaseUrl(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim().replace(/\/+$/, "");
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeModelId(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getRuntimeAiSettingsSnapshot(): {
  baseUrl: string | null;
  modelId: string | null;
  apiKeyConfigured: boolean;
  apiKeyHint: string | null;
  updatedAt: string | null;
} {
  let apiKeyHint: string | null = null;
  if (state.encryptedApiKey) {
    try {
      apiKeyHint = maskApiKey(decryptSecret(state.encryptedApiKey));
    } catch {
      apiKeyHint = "••••";
    }
  }

  return {
    baseUrl: state.baseUrl,
    modelId: state.modelId,
    apiKeyConfigured: Boolean(state.encryptedApiKey),
    apiKeyHint,
    updatedAt: state.updatedAt,
  };
}

/** Server-only: decrypt runtime API key for provider construction. */
export function getRuntimeApiKey(): string | null {
  if (!state.encryptedApiKey) return null;
  try {
    return decryptSecret(state.encryptedApiKey);
  } catch {
    return null;
  }
}

export function getRuntimeBaseUrl(): string | null {
  return state.baseUrl;
}

export function getRuntimeModelId(): string | null {
  return state.modelId;
}

export function setRuntimeAiSettings(
  input: RuntimeAiSettingsInput,
): ReturnType<typeof getRuntimeAiSettingsSnapshot> {
  if ("baseUrl" in input) {
    state.baseUrl = normalizeBaseUrl(input.baseUrl);
  }
  if ("modelId" in input) {
    state.modelId = normalizeModelId(input.modelId);
  }
  if (input.clearApiKey) {
    state.encryptedApiKey = null;
  } else if (typeof input.apiKey === "string" && input.apiKey.trim()) {
    state.encryptedApiKey = encryptSecret(input.apiKey.trim());
  }

  state.updatedAt = new Date().toISOString();
  return getRuntimeAiSettingsSnapshot();
}

export function clearRuntimeAiSettings(): ReturnType<
  typeof getRuntimeAiSettingsSnapshot
> {
  state.baseUrl = null;
  state.modelId = null;
  state.encryptedApiKey = null;
  state.updatedAt = new Date().toISOString();
  return getRuntimeAiSettingsSnapshot();
}
