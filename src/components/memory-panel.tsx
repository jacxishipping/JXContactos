"use client";

import { useCallback, useEffect, useState } from "react";
import type { DomainId } from "@/lib/domains";

type MemoryRow = {
  id: string;
  kind: string;
  content: string;
  createdAt: string;
};

type MemoryPanelProps = {
  domain: DomainId;
};

export function MemoryPanel({ domain }: MemoryPanelProps) {
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [persistence, setPersistence] = useState<"postgres" | "in-memory">(
    "in-memory",
  );
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/memories?domain=${domain}`);
      const data = await res.json();
      setMemories(
        (data.memories ?? []).map(
          (row: {
            id: string;
            kind: string;
            content: string;
            createdAt: string | Date;
          }) => ({
            id: row.id,
            kind: row.kind,
            content: row.content,
            createdAt:
              typeof row.createdAt === "string"
                ? row.createdAt
                : new Date(row.createdAt).toISOString(),
          }),
        ),
      );
      setPersistence(data.persistence === "postgres" ? "postgres" : "in-memory");
    } finally {
      setLoading(false);
    }
  }, [domain]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <aside className="memory-panel">
      <header className="memory-header">
        <div>
          <p className="eyebrow">Domain memory</p>
          <h3>Context store</h3>
        </div>
        <span className="persistence-pill">{persistence === "postgres" ? "postgres" : "in\u00a0memory"}</span>
      </header>

      <p className="muted memory-copy">
        Scoped to this domain and injected as User Context on every chat turn.
      </p>

      <form
        className="memory-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!draft.trim()) return;
          await fetch("/api/memories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ domain, content: draft.trim(), kind: "note" }),
          });
          setDraft("");
          await refresh();
        }}
      >
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add a preference, decision, or ongoing item…"
          rows={3}
        />
        <button type="submit" className="btn btn-secondary" disabled={!draft.trim()}>
          Save memory
        </button>
      </form>

      <div className="memory-list">
        {loading && memories.length === 0 ? (
          <p className="muted">Loading…</p>
        ) : null}
        {!loading && memories.length === 0 ? (
          <p className="muted">No memories in this domain yet.</p>
        ) : null}
        {memories.map((memory) => (
          <article key={memory.id} className="memory-item">
            <div className="memory-item-meta">
              <span>{memory.kind}</span>
              <time dateTime={memory.createdAt}>
                {new Date(memory.createdAt).toLocaleString()}
              </time>
            </div>
            <p>{memory.content}</p>
          </article>
        ))}
      </div>
    </aside>
  );
}
