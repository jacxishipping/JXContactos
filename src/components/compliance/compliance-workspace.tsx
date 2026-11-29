"use client";

import { useCallback, useEffect, useState } from "react";
import { ControlStatusMatrixView } from "@/components/compliance/control-status-matrix-view";
import { GapReportView } from "@/components/compliance/gap-report-view";
import { EvidencePackageView } from "@/components/compliance/evidence-package-view";
import { RemediationRoadmapView } from "@/components/compliance/remediation-roadmap-view";
import {
  FRAMEWORK_IDS,
  FRAMEWORK_LABELS,
} from "@/lib/compliance/frameworks";
import type {
  ComplianceMapping,
  ControlStatusMatrix,
  EvidencePackageSummary,
  FrameworkControl,
  FrameworkId,
  GapReport,
  RemediationRoadmap,
} from "@/lib/compliance/types";

type AssessmentDetail = {
  id: string;
  title: string;
  framework: FrameworkId;
  notes: string | null;
  status: string;
  mapping: ComplianceMapping | null;
  gapReport: GapReport | null;
  statusMatrix: ControlStatusMatrix | null;
  evidencePackage: EvidencePackageSummary | null;
  remediationRoadmap: RemediationRoadmap | null;
  createdAt: string;
  updatedAt: string;
};

type AssessmentSummary = {
  id: string;
  title: string;
  framework: string;
  status: string;
  gapSeverity: string | null;
  createdAt: string;
};

type TabId = "intake" | "mapping" | "matrix" | "gaps" | "package" | "roadmap";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "intake", label: "Intake" },
  { id: "mapping", label: "Mapping" },
  { id: "matrix", label: "Matrix" },
  { id: "gaps", label: "Gaps" },
  { id: "package", label: "Package" },
  { id: "roadmap", label: "Roadmap" },
];

type Props = {
  onAskAgent?: (prompt: string) => void;
};

export function ComplianceWorkspace({ onAskAgent }: Props) {
  const [tab, setTab] = useState<TabId>("intake");
  const [title, setTitle] = useState("");
  const [framework, setFramework] = useState<FrameworkId>("soc2");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [active, setActive] = useState<AssessmentDetail | null>(null);
  const [catalog, setCatalog] = useState<FrameworkControl[]>([]);
  const [persistence, setPersistence] = useState<"postgres" | "in-memory">(
    "in-memory",
  );

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/compliance");
    const data = await res.json();
    setPersistence(data.persistence === "postgres" ? "postgres" : "in-memory");
    setAssessments(data.assessments ?? []);
  }, []);

  const loadAssessment = useCallback(async (id: string) => {
    const res = await fetch(`/api/compliance/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setActive(data.assessment);
    setCatalog(data.catalog ?? []);
  }, []);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  async function handleCreate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          framework,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Create failed");
      setActive(data.assessment);
      setTitle("");
      await refreshList();
      await loadAssessment(data.assessment.id);
      setTab("mapping");
      onAskAgent?.(
        `I created ${FRAMEWORK_LABELS[framework as FrameworkId]} assessment "${data.assessment.title}" (id ${data.assessment.id}). Map evidence with saveComplianceMapping — never invent evidence, dates, or OE results — then summarize the control status matrix, gap report, evidence package, and remediation roadmap. Remediations must use proposeAction for Approve / Modify / Reject.`,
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
      const res = await fetch(`/api/compliance/${active.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceNotes: notes.trim() || active.notes || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analyze failed");
      setActive(data.assessment);
      await refreshList();
      setTab("gaps");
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
          <p className="eyebrow">Compliance evidence</p>
          <h2>Control & evidence workspace</h2>
          <p className="muted">
            Framework assessment → map evidence → freshness & sufficiency gaps →
            matrix, package, remediation. Never invents evidence; remediations
            stay behind Approve / Modify / Reject.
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
              <label htmlFor="compliance-title">Title (optional)</label>
              <input
                id="compliance-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Q4 SOC 2 readiness"
              />

              <label htmlFor="compliance-framework">Framework</label>
              <select
                id="compliance-framework"
                value={framework}
                onChange={(e) =>
                  setFramework(e.target.value as FrameworkId)
                }
              >
                {FRAMEWORK_IDS.map((id) => (
                  <option key={id} value={id}>
                    {FRAMEWORK_LABELS[id]}
                    {id === "soc2" ? " (starter catalog)" : " (extensible)"}
                  </option>
                ))}
              </select>

              <label htmlFor="compliance-notes">Evidence notes</label>
              <textarea
                id="compliance-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={12}
                placeholder="Describe real evidence only (titles, kinds, collection dates, OE status). Do not invent…"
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
                  {busy ? "Saving…" : "Create assessment"}
                </button>
              </div>
            </form>

            <aside className="contract-list-panel">
              <p className="eyebrow">Recent assessments</p>
              {assessments.length === 0 ? (
                <p className="muted">No assessments yet.</p>
              ) : (
                <ul className="contract-list">
                  {assessments.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className={`contract-list-item ${active?.id === row.id ? "is-active" : ""}`}
                        onClick={() => {
                          void loadAssessment(row.id);
                          setTab("mapping");
                        }}
                      >
                        <strong>{row.title}</strong>
                        <span>
                          {row.framework} · {row.status}
                          {row.gapSeverity ? ` · ${row.gapSeverity}` : ""}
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
          <p className="muted">Create or select an assessment first.</p>
        ) : null}

        {tab === "mapping" && active ? (
          <div className="contract-section">
            <div className="contract-section-head">
              <div>
                <p className="eyebrow">
                  Evidence mapping · {FRAMEWORK_LABELS[active.framework]}
                </p>
                <h3>{active.title}</h3>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void handleAnalyze()}
              >
                {busy ? "Mapping…" : "Map with AI"}
              </button>
            </div>
            <p className="muted">
              Evidence stays empty when not provided. Collection dates and OE
              are never invented — gaps and confidence are labeled explicitly.
            </p>

            {catalog.length > 0 ? (
              <div className="assumption-box">
                <p className="eyebrow">Control catalog</p>
                <ul>
                  {catalog.map((c) => (
                    <li key={c.id}>
                      <strong>{c.id}</strong> — {c.label}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {active.mapping ? (
              <MappingTable mapping={active.mapping} />
            ) : (
              <p className="muted">
                No mapping yet. Use “Map with AI”, apply a fixture via the API,
                or ask the agent to call saveComplianceMapping.
              </p>
            )}

            {(active.notes || notes) && (
              <details className="source-preview">
                <summary>Evidence notes preview</summary>
                <pre>{(notes || active.notes || "").slice(0, 4000)}</pre>
              </details>
            )}
          </div>
        ) : null}

        {tab === "matrix" && active ? (
          <ControlStatusMatrixView matrix={active.statusMatrix} />
        ) : null}

        {tab === "gaps" && active ? (
          <GapReportView report={active.gapReport} />
        ) : null}

        {tab === "package" && active ? (
          <EvidencePackageView summary={active.evidencePackage} />
        ) : null}

        {tab === "roadmap" && active ? (
          <RemediationRoadmapView
            roadmap={active.remediationRoadmap}
            onPropose={(item) =>
              onAskAgent?.(
                `Propose remediation via proposeAction for human Approve / Modify / Reject: "${item.title}". Summary: ${item.summary}. Do not invent evidence; label confidence.`,
              )
            }
          />
        ) : null}
      </div>
    </section>
  );
}

function MappingTable({ mapping }: { mapping: ComplianceMapping }) {
  return (
    <div className="extraction-table-wrap">
      <p className="muted">
        Overall confidence: <strong>{mapping.overallConfidence}</strong>
      </p>
      <table className="extraction-table">
        <thead>
          <tr>
            <th>Control</th>
            <th>Evidence</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {mapping.controls.map((control) => (
            <tr key={control.controlId}>
              <td>
                <strong>{control.controlId}</strong>
                <div className="muted">{control.controlLabel}</div>
              </td>
              <td>
                {control.evidence.length === 0 ? (
                  <em className="missing">No evidence — not invented</em>
                ) : (
                  <ul className="mapping-evidence-list">
                    {control.evidence.map((ev) => (
                      <li key={ev.id}>
                        <strong>{ev.title}</strong> ({ev.kind})
                        <div className="muted">
                          collected:{" "}
                          {ev.collectedAt ?? "unknown — not invented"}
                          {" · "}
                          OE: {ev.operatingEffectiveness ?? "not assessed"}
                          {ev.populationComplete === false
                            ? " · population incomplete"
                            : ""}
                        </div>
                        {ev.sourceNote ? (
                          <blockquote className="evidence">
                            “{ev.sourceNote}”
                          </blockquote>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </td>
              <td>{control.confidence}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {mapping.gaps.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Gaps</p>
          <ul>
            {mapping.gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
