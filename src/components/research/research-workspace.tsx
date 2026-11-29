"use client";

import { useCallback, useEffect, useState } from "react";
import { CitationsView } from "@/components/research/citations-view";
import { ResearchQualityFlagsView } from "@/components/research/quality-flags-view";
import { SourcedNotesView } from "@/components/research/sourced-notes-view";
import { SynthesisView } from "@/components/research/synthesis-view";
import {
  TOPIC_FOCUS_IDS,
  TOPIC_FOCUS_LABELS,
} from "@/lib/research/topics";
import type {
  CitationStub,
  ResearchBrief,
  ResearchQualityReport,
  ResearchSynthesis,
  ResearchTopicFocus,
  SourcedNotesPack,
} from "@/lib/research/types";

type TopicHintLocal = {
  id: string;
  label: string;
  description: string;
  intakeKeys: string[];
};

type BriefDetail = {
  id: string;
  title: string;
  topicFocus: ResearchTopicFocus;
  notes: string | null;
  status: string;
  researchBrief: ResearchBrief | null;
  citations: CitationStub[] | null;
  sourcedNotes: SourcedNotesPack | null;
  synthesis: ResearchSynthesis | null;
  qualityReport: ResearchQualityReport | null;
  createdAt: string;
  updatedAt: string;
};

type BriefSummary = {
  id: string;
  title: string;
  topicFocus: string;
  status: string;
  qualitySeverity: string | null;
  citationCount: number | null;
  createdAt: string;
};

type TabId =
  | "intake"
  | "brief"
  | "notes"
  | "citations"
  | "synthesis"
  | "flags";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "intake", label: "Intake" },
  { id: "brief", label: "Research brief" },
  { id: "notes", label: "Sourced notes" },
  { id: "citations", label: "Citations" },
  { id: "synthesis", label: "Synthesis" },
  { id: "flags", label: "Quality flags" },
];

type Props = {
  onAskAgent?: (prompt: string) => void;
};

export function ResearchWorkspace({ onAskAgent }: Props) {
  const [tab, setTab] = useState<TabId>("intake");
  const [title, setTitle] = useState("");
  const [topicFocus, setTopicFocus] = useState<ResearchTopicFocus>("market");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [briefs, setBriefs] = useState<BriefSummary[]>([]);
  const [active, setActive] = useState<BriefDetail | null>(null);
  const [catalog, setCatalog] = useState<TopicHintLocal[]>([]);
  const [persistence, setPersistence] = useState<"postgres" | "in-memory">(
    "in-memory",
  );

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/research");
    const data = await res.json();
    setPersistence(data.persistence === "postgres" ? "postgres" : "in-memory");
    setBriefs(data.briefs ?? []);
  }, []);

  const loadBrief = useCallback(async (id: string) => {
    const res = await fetch(`/api/research/${id}`);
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
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          topicFocus,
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
        `I created ${TOPIC_FOCUS_LABELS[topicFocus]} research brief "${data.brief.title}" (id ${data.brief.id}). Structure the intake with saveResearchPacket — never invent sources, titles, URLs, DOIs, or publishers — then summarize sourced notes, citation stubs, synthesis (analysis vs recommendations clearly separated), and quality flags. Recommendations must use proposeAction for Approve / Modify / Reject.`,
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
      const res = await fetch(`/api/research/${active.id}/analyze`, {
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
      setTab("synthesis");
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
          <p className="eyebrow">General research & analysis</p>
          <h2>Research workspace</h2>
          <p className="muted">
            Intake → research brief → sourced notes → citation stubs → synthesis
            (analysis vs recommendation) → quality flags. Never invents
            sources; recommendations stay behind Approve / Modify / Reject.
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
              <label htmlFor="res-title">Title (optional)</label>
              <input
                id="res-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Warehouse robotics adoption — mid-market logistics"
              />

              <label htmlFor="res-topic">Topic focus</label>
              <select
                id="res-topic"
                value={topicFocus}
                onChange={(e) =>
                  setTopicFocus(e.target.value as ResearchTopicFocus)
                }
              >
                {TOPIC_FOCUS_IDS.map((id) => (
                  <option key={id} value={id}>
                    {TOPIC_FOCUS_LABELS[id]}
                  </option>
                ))}
              </select>

              <label htmlFor="res-notes">Research notes / sources</label>
              <textarea
                id="res-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={12}
                placeholder="Paste the research question, known facts, and any real sources (title + URL/DOI). Do not invent citations…"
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
                          {row.topicFocus} · {row.status}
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
                  Research brief · {TOPIC_FOCUS_LABELS[active.topicFocus]}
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
              Missing sources and facts stay missing. Citation titles, URLs,
              DOIs, and publishers are never invented.
            </p>

            {catalog.length > 0 ? (
              <div className="assumption-box">
                <p className="eyebrow">Topic hints</p>
                <ul>
                  {catalog.map((c) => (
                    <li key={c.id}>
                      <strong>{c.id}</strong> — {c.label}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {active.researchBrief ? (
              <ResearchBriefTables brief={active.researchBrief} />
            ) : (
              <p className="muted">
                No research brief yet. Use “Structure with AI”, apply a fixture
                via the API, or ask the agent to call saveResearchPacket.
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

        {tab === "notes" && active ? (
          <SourcedNotesView pack={active.sourcedNotes} />
        ) : null}

        {tab === "citations" && active ? (
          <CitationsView citations={active.citations} />
        ) : null}

        {tab === "synthesis" && active ? (
          <SynthesisView
            synthesis={active.synthesis}
            onPropose={(item) =>
              onAskAgent?.(
                `Propose research recommendations via proposeAction for human Approve / Modify / Reject: "${item.title}". Summary: ${item.summary}. Do not invent sources; keep analysis separate from recommendations; label confidence.`,
              )
            }
          />
        ) : null}

        {tab === "flags" && active ? (
          <ResearchQualityFlagsView report={active.qualityReport} />
        ) : null}
      </div>
    </section>
  );
}

function ResearchBriefTables({ brief }: { brief: ResearchBrief }) {
  return (
    <div className="extraction-table-wrap">
      <p className="muted">
        Overall confidence: <strong>{brief.overallConfidence}</strong>
        {brief.question ? ` · ${brief.question}` : ""}
      </p>

      {brief.scope.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Scope</p>
          <ul>
            {brief.scope.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {brief.knownFacts.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Known facts (from intake)</p>
          <ul>
            {brief.knownFacts.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p>
          <em className="missing">No known facts — not invented</em>
        </p>
      )}

      {brief.openQuestions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Open questions</p>
          <ul>
            {brief.openQuestions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {brief.constraints.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Constraints</p>
          <ul>
            {brief.constraints.map((item) => (
              <li key={item}>{item}</li>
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
