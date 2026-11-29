"use client";

import { useCallback, useEffect, useState } from "react";
import { RedFlagsView } from "@/components/underwriting/red-flags-view";
import { DecisionMemoView } from "@/components/underwriting/decision-memo-view";
import { ConditionsView } from "@/components/underwriting/conditions-view";
import { ComparativeView } from "@/components/underwriting/comparative-view";
import {
  PRODUCT_TYPE_IDS,
  PRODUCT_TYPE_LABELS,
} from "@/lib/underwriting/criteria";
import type {
  ComparativeAnalysis,
  ConditionsList,
  DecisionMemo,
  ProductType,
  RedFlagReport,
  UnderwritingCaseData,
} from "@/lib/underwriting/types";

type CriterionCatalogEntryLocal = {
  id: string;
  label: string;
  weight: number;
  maxScore: number;
  description: string;
  relatedKeys: string[];
};

type CaseDetail = {
  id: string;
  title: string;
  productType: ProductType;
  notes: string | null;
  status: string;
  caseData: UnderwritingCaseData | null;
  redFlags: RedFlagReport | null;
  decisionMemo: DecisionMemo | null;
  conditions: ConditionsList | null;
  comparativeAnalysis: ComparativeAnalysis | null;
  createdAt: string;
  updatedAt: string;
};

type CaseSummary = {
  id: string;
  title: string;
  productType: string;
  status: string;
  recommendation: string | null;
  riskRating: string | null;
  createdAt: string;
};

type TabId =
  | "intake"
  | "data"
  | "flags"
  | "memo"
  | "conditions"
  | "compare";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "intake", label: "Intake" },
  { id: "data", label: "Data & scoring" },
  { id: "flags", label: "Red flags" },
  { id: "memo", label: "Decision memo" },
  { id: "conditions", label: "Conditions" },
  { id: "compare", label: "Comparative" },
];

type Props = {
  onAskAgent?: (prompt: string) => void;
};

export function UnderwritingWorkspace({ onAskAgent }: Props) {
  const [tab, setTab] = useState<TabId>("intake");
  const [title, setTitle] = useState("");
  const [productType, setProductType] = useState<ProductType>("finance");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [active, setActive] = useState<CaseDetail | null>(null);
  const [catalog, setCatalog] = useState<CriterionCatalogEntryLocal[]>([]);
  const [persistence, setPersistence] = useState<"postgres" | "in-memory">(
    "in-memory",
  );

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/underwriting");
    const data = await res.json();
    setPersistence(data.persistence === "postgres" ? "postgres" : "in-memory");
    setCases(data.cases ?? []);
  }, []);

  const loadCase = useCallback(async (id: string) => {
    const res = await fetch(`/api/underwriting/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setActive(data.case);
    setCatalog(data.catalog ?? []);
  }, []);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  async function handleCreate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/underwriting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          productType,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Create failed");
      setActive(data.case);
      setTitle("");
      await refreshList();
      await loadCase(data.case.id);
      setTab("data");
      onAskAgent?.(
        `I created ${PRODUCT_TYPE_LABELS[productType]} underwriting case "${data.case.title}" (id ${data.case.id}). Structure data points with saveUnderwritingCaseData — never invent numbers, thresholds, or peer benchmarks — then summarize red flags, decision memo (approve/decline/refer), conditions, and comparative analysis. The decision must use proposeAction for Approve / Modify / Reject.`,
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
      const res = await fetch(`/api/underwriting/${active.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceNotes: notes.trim() || active.notes || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analyze failed");
      setActive(data.case);
      await refreshList();
      setTab("memo");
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
          <p className="eyebrow">Underwriting & decision support</p>
          <h2>Case & decision workspace</h2>
          <p className="muted">
            Intake → structured data points & scoring → red flags → decision
            memo (approve / decline / refer) → conditions & comparative
            analysis. Never invents numbers; decisions stay behind Approve /
            Modify / Reject.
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
              <label htmlFor="uw-title">Title (optional)</label>
              <input
                id="uw-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Acme equipment facility — Q4"
              />

              <label htmlFor="uw-product">Product type</label>
              <select
                id="uw-product"
                value={productType}
                onChange={(e) =>
                  setProductType(e.target.value as ProductType)
                }
              >
                {PRODUCT_TYPE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {PRODUCT_TYPE_LABELS[id]}
                  </option>
                ))}
              </select>

              <label htmlFor="uw-notes">Submission notes</label>
              <textarea
                id="uw-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={12}
                placeholder="Paste real submission facts only (amounts, ratios, stated policy thresholds). Do not invent…"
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
                  {busy ? "Saving…" : "Create case"}
                </button>
              </div>
            </form>

            <aside className="contract-list-panel">
              <p className="eyebrow">Recent cases</p>
              {cases.length === 0 ? (
                <p className="muted">No cases yet.</p>
              ) : (
                <ul className="contract-list">
                  {cases.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className={`contract-list-item ${active?.id === row.id ? "is-active" : ""}`}
                        onClick={() => {
                          void loadCase(row.id);
                          setTab("data");
                        }}
                      >
                        <strong>{row.title}</strong>
                        <span>
                          {row.productType} · {row.status}
                          {row.recommendation
                            ? ` · ${row.recommendation}`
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
          <p className="muted">Create or select a case first.</p>
        ) : null}

        {tab === "data" && active ? (
          <div className="contract-section">
            <div className="contract-section-head">
              <div>
                <p className="eyebrow">
                  Data points & scoring ·{" "}
                  {PRODUCT_TYPE_LABELS[active.productType]}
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
              Missing fields stay missing. Thresholds and scores are never
              invented — gaps and confidence are labeled explicitly.
            </p>

            {catalog.length > 0 ? (
              <div className="assumption-box">
                <p className="eyebrow">Scoring catalog</p>
                <ul>
                  {catalog.map((c) => (
                    <li key={c.id}>
                      <strong>{c.id}</strong> — {c.label} (weight {c.weight})
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {active.caseData ? (
              <CaseDataTables caseData={active.caseData} />
            ) : (
              <p className="muted">
                No case data yet. Use “Structure with AI”, apply a fixture via
                the API, or ask the agent to call saveUnderwritingCaseData.
              </p>
            )}

            {(active.notes || notes) && (
              <details className="source-preview">
                <summary>Submission notes preview</summary>
                <pre>{(notes || active.notes || "").slice(0, 4000)}</pre>
              </details>
            )}
          </div>
        ) : null}

        {tab === "flags" && active ? (
          <RedFlagsView report={active.redFlags} />
        ) : null}

        {tab === "memo" && active ? (
          <DecisionMemoView
            memo={active.decisionMemo}
            onPropose={(item) =>
              onAskAgent?.(
                `Propose underwriting decision via proposeAction for human Approve / Modify / Reject: "${item.title}". Summary: ${item.summary}. Do not invent numbers; label confidence.`,
              )
            }
          />
        ) : null}

        {tab === "conditions" && active ? (
          <ConditionsView
            conditions={active.conditions}
            onPropose={(item) =>
              onAskAgent?.(
                `Propose condition via proposeAction for human Approve / Modify / Reject: "${item.title}". Summary: ${item.summary}. Do not invent covenants.`,
              )
            }
          />
        ) : null}

        {tab === "compare" && active ? (
          <ComparativeView analysis={active.comparativeAnalysis} />
        ) : null}
      </div>
    </section>
  );
}

function CaseDataTables({ caseData }: { caseData: UnderwritingCaseData }) {
  return (
    <div className="extraction-table-wrap">
      <p className="muted">
        Overall confidence: <strong>{caseData.overallConfidence}</strong>
        {caseData.applicantName
          ? ` · Applicant: ${caseData.applicantName}`
          : ""}
        {caseData.requestedAmount !== null
          ? ` · Requested: ${caseData.currency ?? ""} ${caseData.requestedAmount}`
          : ""}
      </p>

      <p className="eyebrow" style={{ marginTop: "1rem" }}>
        Data points
      </p>
      <table className="extraction-table">
        <thead>
          <tr>
            <th>Field</th>
            <th>Value</th>
            <th>Threshold</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {caseData.dataPoints.map((p) => (
            <tr key={p.id}>
              <td>
                <strong>{p.label}</strong>
                <div className="muted">
                  {p.key}
                  {p.policyException ? " · policy exception" : ""}
                </div>
              </td>
              <td>
                {p.missing || p.value === null ? (
                  <em className="missing">Missing — not invented</em>
                ) : (
                  <>
                    {String(p.value)}
                    {p.unit ? ` ${p.unit}` : ""}
                    {p.evidence ? (
                      <blockquote className="evidence">
                        “{p.evidence}”
                      </blockquote>
                    ) : null}
                  </>
                )}
              </td>
              <td>
                {p.threshold !== null && p.threshold !== undefined
                  ? String(p.threshold)
                  : "—"}
              </td>
              <td>{p.confidence ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="eyebrow" style={{ marginTop: "1rem" }}>
        Scoring criteria
      </p>
      <table className="extraction-table">
        <thead>
          <tr>
            <th>Criterion</th>
            <th>Score</th>
            <th>Rationale</th>
          </tr>
        </thead>
        <tbody>
          {caseData.scoringCriteria.map((c) => (
            <tr key={c.id}>
              <td>
                <strong>{c.label}</strong>
                <div className="muted">
                  weight {c.weight} · max {c.maxScore}
                </div>
              </td>
              <td>
                {c.score === null ? (
                  <em className="missing">Unscored — not invented</em>
                ) : (
                  `${c.score}/${c.maxScore}`
                )}
              </td>
              <td>
                {c.rationale}
                {c.groundedIn.length > 0 ? (
                  <div className="muted">
                    Grounded in: {c.groundedIn.join(", ")}
                  </div>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {caseData.gaps.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Gaps</p>
          <ul>
            {caseData.gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
