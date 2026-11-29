"use client";

import { useCallback, useEffect, useState } from "react";
import { ArchitectureView } from "@/components/engineering/architecture-view";
import { FixPlanView } from "@/components/engineering/fix-plan-view";
import { PrDraftView } from "@/components/engineering/pr-draft-view";
import { QualityFlagsView } from "@/components/engineering/quality-flags-view";
import {
  STACK_FOCUS_IDS,
  STACK_FOCUS_LABELS,
} from "@/lib/engineering/stack";
import type {
  ArchitectureNotes,
  EngQualityReport,
  FixPlan,
  IssueBrief,
  PrDraft,
  StackFocus,
} from "@/lib/engineering/types";

type StackHintLocal = {
  id: string;
  label: string;
  description: string;
  environmentKeys: string[];
};

type BriefDetail = {
  id: string;
  title: string;
  stackFocus: StackFocus;
  notes: string | null;
  status: string;
  issueBrief: IssueBrief | null;
  architectureNotes: ArchitectureNotes | null;
  fixPlan: FixPlan | null;
  prDraft: PrDraft | null;
  qualityReport: EngQualityReport | null;
  createdAt: string;
  updatedAt: string;
};

type BriefSummary = {
  id: string;
  title: string;
  stackFocus: string;
  status: string;
  qualitySeverity: string | null;
  prTitle: string | null;
  createdAt: string;
};

type TabId =
  | "intake"
  | "brief"
  | "architecture"
  | "flags"
  | "plan"
  | "pr";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "intake", label: "Intake" },
  { id: "brief", label: "Issue brief" },
  { id: "architecture", label: "Architecture" },
  { id: "flags", label: "Quality flags" },
  { id: "plan", label: "Fix plan" },
  { id: "pr", label: "PR draft" },
];

type Props = {
  onAskAgent?: (prompt: string) => void;
};

export function EngineeringWorkspace({ onAskAgent }: Props) {
  const [tab, setTab] = useState<TabId>("intake");
  const [title, setTitle] = useState("");
  const [stackFocus, setStackFocus] = useState<StackFocus>("nextjs");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [briefs, setBriefs] = useState<BriefSummary[]>([]);
  const [active, setActive] = useState<BriefDetail | null>(null);
  const [catalog, setCatalog] = useState<StackHintLocal[]>([]);
  const [persistence, setPersistence] = useState<"postgres" | "in-memory">(
    "in-memory",
  );

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/engineering");
    const data = await res.json();
    setPersistence(data.persistence === "postgres" ? "postgres" : "in-memory");
    setBriefs(data.briefs ?? []);
  }, []);

  const loadBrief = useCallback(async (id: string) => {
    const res = await fetch(`/api/engineering/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setActive(data.brief);
    setCatalog(data.catalog ?? []);
  }, []);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  async function handleCreate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/engineering", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          stackFocus,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Create failed");
      setActive(data.brief);
      setTitle("");
      await refreshList();
      await loadBrief(data.brief.id);
      setTab("brief");
      onAskAgent?.(
        `I created ${STACK_FOCUS_LABELS[stackFocus]} engineering brief "${data.brief.title}" (id ${data.brief.id}). Structure an issue/debug brief with saveEngineeringIssueBrief — never invent undocumented Next.js/Vercel/React/AI SDK behavior, file paths, or versions — then summarize architecture notes, quality flags, step-by-step fix plan, and PR draft. High-stakes merge/deploy steps must use proposeAction for Approve / Modify / Reject.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleAnalyze() {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/engineering/${active.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceNotes: notes.trim() || active.notes || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analyze failed");
      setActive(data.brief);
      await refreshList();
      setTab("plan");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analyze failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="contract-workspace">
      <header className="contract-header">
        <div>
          <p className="eyebrow">Specialized engineering</p>
          <h2>Issue & fix workspace</h2>
          <p className="muted">
            Intake → issue/debug brief → architecture notes → quality flags →
            step-by-step fix plan → PR description draft. Never invents
            undocumented framework behavior; high-stakes changes stay behind
            Approve / Modify / Reject.
          </p>
        </div>
        <span className="persistence-pill">{persistence === "postgres" ? "postgres" : "in\u00a0memory"}</span>
      </header>

      <div className="contract-tabs" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`contract-tab ${tab === item.id ? "is-active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="contract-body">
        {error ? (
          <div className="error-banner" role="alert">
            {error}
          </div>
        ) : null}

        {tab === "intake" ? (
          <div className="intake-layout">
            <form
              className="intake-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleCreate();
              }}
            >
              <label htmlFor="eng-title">Title (optional)</label>
              <input
                id="eng-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Hydration mismatch on dashboard — Next.js"
              />

              <label htmlFor="eng-stack">Stack focus</label>
              <select
                id="eng-stack"
                value={stackFocus}
                onChange={(e) =>
                  setStackFocus(e.target.value as StackFocus)
                }
              >
                {STACK_FOCUS_IDS.map((id) => (
                  <option key={id} value={id}>
                    {STACK_FOCUS_LABELS[id]}
                  </option>
                ))}
              </select>

              <label htmlFor="eng-notes">Issue / debug notes</label>
              <textarea
                id="eng-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={12}
                placeholder="Paste real symptoms, repro steps, error text, named files, and stated versions only. Do not invent framework behavior…"
              />

              <div className="intake-actions">
                <label className="file-upload btn btn-secondary">
                  Upload .txt notes
                  <input
                    type="file"
                    accept=".txt,.md,.text,text/plain"
                    hidden
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      const text = await file.text();
                      setNotes(text);
                      if (!title.trim()) {
                        setTitle(file.name.replace(/\.[^.]+$/, ""));
                      }
                    }}
                  />
                </label>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy}
                >
                  {busy ? "Saving…" : "Create brief"}
                </button>
              </div>
            </form>

            <aside className="contract-list-panel">
              <p className="eyebrow">Recent briefs</p>
              {briefs.length === 0 ? (
                <p className="muted">No briefs yet.</p>
              ) : (
                <ul className="contract-list">
                  {briefs.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className={`contract-list-item ${active?.id === row.id ? "is-active" : ""}`}
                        onClick={() => {
                          void loadBrief(row.id);
                          setTab("brief");
                        }}
                      >
                        <strong>{row.title}</strong>
                        <span>
                          {row.stackFocus} · {row.status}
                          {row.qualitySeverity
                            ? ` · ${row.qualitySeverity}`
                            : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        ) : null}

        {tab !== "intake" && !active ? (
          <p className="muted">Create or select a brief first.</p>
        ) : null}

        {tab === "brief" && active ? (
          <div className="contract-section">
            <div className="contract-section-head">
              <div>
                <p className="eyebrow">
                  Issue / debug brief ·{" "}
                  {STACK_FOCUS_LABELS[active.stackFocus]}
                </p>
                <h3>{active.title}</h3>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void handleAnalyze()}
              >
                {busy ? "Structuring…" : "Structure with AI"}
              </button>
            </div>
            <p className="muted">
              Missing repro, versions, and files stay missing. Undocumented
              Next.js / Vercel / React / AI SDK behavior is never invented.
            </p>

            {catalog.length > 0 ? (
              <div className="assumption-box">
                <p className="eyebrow">Stack hints</p>
                <ul>
                  {catalog.map((c) => (
                    <li key={c.id}>
                      <strong>{c.id}</strong> — {c.label}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {active.issueBrief ? (
              <IssueBriefTables brief={active.issueBrief} />
            ) : (
              <p className="muted">
                No issue brief yet. Use “Structure with AI”, apply a fixture via
                the API, or ask the agent to call saveEngineeringIssueBrief.
              </p>
            )}

            {(active.notes || notes) && (
              <details className="source-preview">
                <summary>Intake notes preview</summary>
                <pre>{(notes || active.notes || "").slice(0, 4000)}</pre>
              </details>
            )}
          </div>
        ) : null}

        {tab === "architecture" && active ? (
          <ArchitectureView notes={active.architectureNotes} />
        ) : null}

        {tab === "flags" && active ? (
          <QualityFlagsView report={active.qualityReport} />
        ) : null}

        {tab === "plan" && active ? (
          <FixPlanView
            plan={active.fixPlan}
            onPropose={(item) =>
              onAskAgent?.(
                `Propose engineering fix via proposeAction for human Approve / Modify / Reject: "${item.title}". Summary: ${item.summary}. Do not invent undocumented framework behavior; label confidence.`,
              )
            }
          />
        ) : null}

        {tab === "pr" && active ? (
          <PrDraftView
            draft={active.prDraft}
            onPropose={(item) =>
              onAskAgent?.(
                `Propose PR via proposeAction for human Approve / Modify / Reject: "${item.title}". Summary: ${item.summary}. Do not invent diffs or CI results.`,
              )
            }
          />
        ) : null}
      </div>
    </section>
  );
}

function IssueBriefTables({ brief }: { brief: IssueBrief }) {
  return (
    <div className="extraction-table-wrap">
      <p className="muted">
        Overall confidence: <strong>{brief.overallConfidence}</strong>
        {brief.summary ? ` · ${brief.summary}` : ""}
      </p>

      {brief.symptoms.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Symptoms</p>
          <ul>
            {brief.symptoms.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="eyebrow" style={{ marginTop: "1rem" }}>
        Reproduction
      </p>
      {brief.reproductionSteps.length === 0 ? (
        <p>
          <em className="missing">Missing — not invented</em>
        </p>
      ) : (
        <ol>
          {brief.reproductionSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}

      <p className="muted">
        Expected: {brief.expectedBehavior ?? "(not stated)"}
        <br />
        Actual: {brief.actualBehavior ?? "(not stated)"}
      </p>

      <p className="eyebrow" style={{ marginTop: "1rem" }}>
        Environment
      </p>
      <table className="extraction-table">
        <thead>
          <tr>
            <th>Fact</th>
            <th>Value</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {brief.environment.length === 0 ? (
            <tr>
              <td colSpan={3}>
                <em className="missing">No environment facts — not invented</em>
              </td>
            </tr>
          ) : (
            brief.environment.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.key}</strong>
                </td>
                <td>
                  {p.missing || p.value === null ? (
                    <em className="missing">Missing — not invented</em>
                  ) : (
                    <>
                      {p.value}
                      {p.evidence ? (
                        <blockquote className="evidence">
                          “{p.evidence}”
                        </blockquote>
                      ) : null}
                    </>
                  )}
                </td>
                <td>{p.confidence ?? "—"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {brief.relevantFiles.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Named files</p>
          <ul>
            {brief.relevantFiles.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {brief.gaps.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Gaps</p>
          <ul>
            {brief.gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
