import { NextResponse } from "next/server";
import { getAiProviderStatus } from "@/lib/ai/provider";
import {
  clearRuntimeAiSettings,
  setRuntimeAiSettings,
} from "@/lib/ai/settings-store";

/** Public status only — never returns raw API keys. */
export async function GET() {
  return NextResponse.json({ provider: getAiProviderStatus() });
}

/**
 * Update runtime AI provider settings (process-local).
 * API keys are encrypted at rest with AI_SETTINGS_SECRET (or a derived key).
 * Omit `apiKey` or send empty string to keep the existing runtime key.
 */
export async function PUT(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Expected object body" }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const baseUrl =
    input.baseUrl === undefined
      ? undefined
      : input.baseUrl === null
        ? null
        : typeof input.baseUrl === "string"
          ? input.baseUrl
          : undefined;
  const modelId =
    input.modelId === undefined
      ? undefined
      : input.modelId === null
        ? null
        : typeof input.modelId === "string"
          ? input.modelId
          : undefined;
  const apiKey =
    typeof input.apiKey === "string" ? input.apiKey : undefined;
  const clearApiKey = input.clearApiKey === true;

  if (baseUrl !== undefined && baseUrl !== null) {
    try {
      // Allow empty to clear; otherwise require absolute http(s) URL
      if (baseUrl.trim()) {
        const parsed = new URL(baseUrl.trim());
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          return NextResponse.json(
            { error: "baseUrl must be an http(s) URL" },
            { status: 400 },
          );
        }
      }
    } catch {
      return NextResponse.json(
        { error: "baseUrl must be a valid URL" },
        { status: 400 },
      );
    }
  }

  setRuntimeAiSettings({
    ...(baseUrl !== undefined ? { baseUrl } : {}),
    ...(modelId !== undefined ? { modelId } : {}),
    ...(apiKey !== undefined ? { apiKey } : {}),
    clearApiKey,
  });

  return NextResponse.json({ provider: getAiProviderStatus() });
}

/** Clear runtime overrides; fall back to environment variables. */
export async function DELETE() {
  clearRuntimeAiSettings();
  return NextResponse.json({ provider: getAiProviderStatus() });
}
