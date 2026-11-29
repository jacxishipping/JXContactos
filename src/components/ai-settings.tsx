"use client";

import {
  useEffect,
  useId,
  useState,
  useEffectEvent,
  type FormEvent,
} from "react";

type ProviderStatus = {
  configured: boolean;
  mode: "custom" | "gateway" | "openai" | "none";
  source: "runtime" | "env" | "none";
  modelId: string;
  baseUrl: string | null;
  apiKeyConfigured: boolean;
  apiKeyHint: string | null;
  label: string;
  runtime: {
    baseUrl: string | null;
    modelId: string | null;
    apiKeyConfigured: boolean;
    apiKeyHint: string | null;
    updatedAt: string | null;
  };
};

const emptyForm = {
  baseUrl: "",
  modelId: "",
  apiKey: "",
};

export function AiSettings() {
  const dialogId = useId();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [clearKey, setClearKey] = useState(false);

  const loadStatus = useEffectEvent(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/ai");
      if (!res.ok) throw new Error("Failed to load AI settings");
      const data = (await res.json()) as { provider: ProviderStatus };
      setStatus(data.provider);
      setForm({
        baseUrl: data.provider.runtime.baseUrl ?? data.provider.baseUrl ?? "",
        modelId: data.provider.runtime.modelId ?? data.provider.modelId ?? "",
        apiKey: "",
      });
      setClearKey(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  });

  useEffect(() => {
    if (open) void loadStatus();
  }, [open]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/ai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: form.baseUrl.trim() || null,
          modelId: form.modelId.trim() || null,
          ...(clearKey
            ? { clearApiKey: true }
            : form.apiKey.trim()
              ? { apiKey: form.apiKey.trim() }
              : {}),
        }),
      });
      const data = (await res.json()) as {
        provider?: ProviderStatus;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Save failed");
      if (data.provider) setStatus(data.provider);
      setForm((prev) => ({ ...prev, apiKey: "" }));
      setClearKey(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function resetRuntime() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/ai", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to clear runtime settings");
      const data = (await res.json()) as { provider: ProviderStatus };
      setStatus(data.provider);
      setForm({
        baseUrl: data.provider.baseUrl ?? "",
        modelId: data.provider.modelId ?? "",
        apiKey: "",
      });
      setClearKey(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="settings-trigger"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
      >
        AI provider
      </button>

      {open ? (
        <div
          className="settings-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            id={dialogId}
            className="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${dialogId}-title`}
          >
            <header className="settings-header">
              <div>
                <p className="eyebrow">Providers</p>
                <h2 id={`${dialogId}-title`}>AI provider</h2>
                <p className="muted">
                  Link any OpenAI-compatible endpoint (base URL + API key + model
                  id), or keep using Vercel AI Gateway / OpenAI via env.
                </p>
              </div>
              <button
                type="button"
                className="ghost-button"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </header>

            <div className="settings-body">
              {loading && !status ? (
                <p className="muted">Loading…</p>
              ) : (
                <div className="provider-status">
                  <span
                    className={
                      status?.configured
                        ? "persistence-pill"
                        : "persistence-pill status-error"
                    }
                  >
                    {status?.label ?? "Unknown"}
                  </span>
                  <p className="muted">
                    Mode <strong>{status?.mode}</strong>
                    {status?.source !== "none"
                      ? ` · source ${status?.source}`
                      : ""}
                    {status?.modelId ? ` · model ${status.modelId}` : ""}
                    {status?.apiKeyHint
                      ? ` · key ${status.apiKeyHint}`
                      : " · no key"}
                  </p>
                </div>
              )}

              <form className="settings-form" onSubmit={save}>
                <label className="field">
                  <span>Base URL</span>
                  <input
                    type="url"
                    name="baseUrl"
                    placeholder="https://api.example.com/v1"
                    value={form.baseUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, baseUrl: e.target.value }))
                    }
                    autoComplete="off"
                  />
                  <span className="field-hint">
                    OpenAI-compatible Chat Completions root (include /v1 when
                    required).
                  </span>
                </label>

                <label className="field">
                  <span>Model id</span>
                  <input
                    type="text"
                    name="modelId"
                    placeholder="gpt-4o-mini"
                    value={form.modelId}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, modelId: e.target.value }))
                    }
                    autoComplete="off"
                  />
                  <span className="field-hint">
                    Provider model id (for Gateway use openai/… style ids).
                  </span>
                </label>

                <label className="field">
                  <span>API key</span>
                  <input
                    type="password"
                    name="apiKey"
                    placeholder={
                      status?.runtime.apiKeyConfigured ||
                      status?.apiKeyConfigured
                        ? `Configured ${status.apiKeyHint ?? ""} — leave blank to keep`
                        : "sk-…"
                    }
                    value={form.apiKey}
                    onChange={(e) => {
                      setClearKey(false);
                      setForm((prev) => ({ ...prev, apiKey: e.target.value }));
                    }}
                    autoComplete="off"
                  />
                  <span className="field-hint">
                    Stored encrypted on the server; never returned to the
                    browser.
                  </span>
                </label>

                {(status?.runtime.apiKeyConfigured ||
                  status?.apiKeyConfigured) && (
                  <label className="check-field">
                    <input
                      type="checkbox"
                      checked={clearKey}
                      onChange={(e) => {
                        setClearKey(e.target.checked);
                        if (e.target.checked) {
                          setForm((prev) => ({ ...prev, apiKey: "" }));
                        }
                      }}
                    />
                    <span>Clear runtime API key</span>
                  </label>
                )}

                {error ? (
                  <p className="error-banner" role="alert">
                    {error}
                  </p>
                ) : null}

                <div className="settings-actions">
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save runtime settings"}
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    disabled={saving}
                    onClick={() => void resetRuntime()}
                  >
                    Reset to env
                  </button>
                </div>
              </form>

              <p className="muted settings-footnote">
                Prefer env vars in production (<code>AI_BASE_URL</code>,{" "}
                <code>AI_API_KEY</code>, <code>AI_MODEL</code>, or{" "}
                <code>AI_GATEWAY_API_KEY</code>). Set{" "}
                <code>AI_SETTINGS_SECRET</code> to encrypt runtime keys.
                Runtime overrides are process-local (lost on restart without
                durable storage).
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
