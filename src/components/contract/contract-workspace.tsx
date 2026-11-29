"use client";

import { useCallback, useEffect, useState } from "react";
import { RiskScorecardView } from "@/components/contract/risk-scorecard-view";
import { RenewalCalendarView } from "@/components/contract/renewal-calendar-view";
import { NegotiationBriefView } from "@/components/contract/negotiation-brief-view";
import type {
  ContractExtraction,
  NegotiationBrief,
  RenewalCalendar,
  RiskScorecard,
} from "@/lib/contract/types";

type ContractDetail = {
  id: string;
  title: string;
  sourceText: string;
  sourceKind: string;
  fileName: string | null;
  status: string;
  extraction: ContractExtraction | null;
  riskScorecard: RiskScorecard | null;
  renewalCalendar: RenewalCalendar | null;
  negotiationBrief: NegotiationBrief | null;
  createdAt: string;
  updatedAt: string;
};

type ContractSummary = {
  id: string;
  title: string;
  status: string;
  riskSeverity: string | null;
  createdAt: string;
};

type TabId = "intake" | "extraction" | "risk" | "renewal" | "brief";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "intake", label: "Intake" },
  { id: "extraction", label: "Extraction" },
  { id: "risk", label: "Risk" },
  { id: "renewal", label: "Renewal" },
  { id: "brief", label: "Brief" },
];

type Props = {
  onAskAgent?: (prompt: string) => void;
};

export function ContractWorkspace({ onAskAgent }: Props) {
  const [tab, setTab] = useState<TabId>("intake");
  const [title, setTitle] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<"paste" | "upload">("paste");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contracts, setContracts] = useState<ContractSummary[]>([]);
  const [active, setActive] = useState<ContractDetail | null>(null);
  const [persistence, setPersistence] = useState<"postgres" | "in-memory">(
    "in-memory",
  );

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/contracts");
    const data = await res.json();
    setPersistence(data.persistence === "postgres" ? "postgres" : "in-memory");
    setContracts(data.contracts ?? []);
  }, []);

  const loadContract = useCallback(async (id: string) => {
    const res = await fetch(`/api/contracts/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setActive(data.contract);
  }, []);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  async function handleIngest() {
    const text = sourceText.trim();
    if (!text) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          sourceText: text,
          sourceKind,
          fileName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ingest failed");
      setActive(data.contract);
      setSourceText("");
      setTitle("");
      setFileName(null);
      setSourceKind("paste");
      await refreshList();
      setTab("extraction");
      onAskAgent?.(
        `I ingested contract "${data.contract.title}" (id ${data.contract.id}). Extract structured terms with saveContractExtraction — never invent missing clauses — then summarize the risk scorecard, renewal calendar, and negotiation brief.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ingest failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleAnalyze() {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/contracts/${active.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analyze failed");
      setActive(data.contract);
      await refreshList();
      setTab("risk");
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
          <p className="eyebrow">Contract lifecycle</p>
          <h2>Document workspace</h2>
          <p className="muted">
            Paste or upload text → grounded extraction → risk, renewals, brief.
            High-stakes moves stay behind Approve / Modify / Reject.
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
                void handleIngest();
              }}
            >
              <label htmlFor="contract-title">Title (optional)</label>
              <input
                id="contract-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Acme MSA 2026"
              />

              <label htmlFor="contract-source">Contract text</label>
              <textarea
                id="contract-source"
                value={sourceText}
                onChange={(e) => {
                  setSourceText(e.target.value);
                  setSourceKind("paste");
                }}
                rows={12}
                placeholder="Paste MSA / SOW / amendment text…"
              />

              <div className="intake-actions">
                <label className="file-upload btn btn-secondary">
                  Upload .txt
                  <input
                    type="file"
                    accept=".txt,.md,.text,text/plain"
                    hidden
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      const text = await file.text();
                      setSourceText(text);
                      setFileName(file.name);
                      setSourceKind("upload");
                      if (!title.trim()) {
                        setTitle(file.name.replace(/\.[^.]+$/, ""));
                      }
                    }}
                  />
                </label>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !sourceText.trim()}
                >
                  {busy ? "Saving…" : "Ingest document"}
                </button>
              </div>
              {fileName ? (
                <p className="muted">Uploaded: {fileName}</p>
              ) : null}
            </form>

            <aside className="contract-list-panel">
              <p className="eyebrow">Recent contracts</p>
              {contracts.length === 0 ? (
                <p className="muted">No contracts ingested yet.</p>
              ) : (
                <ul className="contract-list">
                  {contracts.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className={`contract-list-item ${active?.id === row.id ? "is-active" : ""}`}
                        onClick={() => {
                          void loadContract(row.id);
                          setTab("extraction");
                        }}
                      >
                        <strong>{row.title}</strong>
                        <span>
                          {row.status}
                          {row.riskSeverity ? ` · ${row.riskSeverity}` : ""}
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
          <p className="muted">Ingest or select a contract first.</p>
        ) : null}

        {tab === "extraction" && active ? (
          <div className="contract-section">
            <div className="contract-section-head">
              <div>
                <p className="eyebrow">Structured extraction</p>
                <h3>{active.title}</h3>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void handleAnalyze()}
              >
                {busy ? "Extracting…" : "Extract with AI"}
              </button>
            </div>
            <p className="muted">
              Fields stay null when missing. Evidence quotes are required for
              stated values — Nexus will not invent terms.
            </p>
            {active.extraction ? (
              <ExtractionTable extraction={active.extraction} />
            ) : (
              <p className="muted">
                No extraction yet. Use “Extract with AI” or ask the agent to call
                saveContractExtraction.
              </p>
            )}
            <details className="source-preview">
              <summary>Source text preview</summary>
              <pre>{active.sourceText.slice(0, 4000)}</pre>
            </details>
          </div>
        ) : null}

        {tab === "risk" && active ? (
          <RiskScorecardView scorecard={active.riskScorecard} />
        ) : null}

        {tab === "renewal" && active ? (
          <RenewalCalendarView calendar={active.renewalCalendar} />
        ) : null}

        {tab === "brief" && active ? (
          <NegotiationBriefView brief={active.negotiationBrief} />
        ) : null}
      </div>
    </section>
  );
}

function ExtractionTable({ extraction }: { extraction: ContractExtraction }) {
  const rows: Array<{ label: string; field: { value: unknown; evidence: string | null; confidence: string | null; missing: boolean } }> = [
    { label: "Parties", field: extraction.parties },
    { label: "Term", field: extraction.term },
    { label: "Effective date", field: extraction.effectiveDate },
    { label: "End date", field: extraction.endDate },
    { label: "Auto-renewal", field: extraction.autoRenewal },
    { label: "Notice period", field: extraction.noticePeriod },
    { label: "Notice (days)", field: extraction.noticePeriodDays },
    { label: "Pricing", field: extraction.pricing },
    { label: "Price escalators", field: extraction.priceEscalators },
    { label: "Liability cap", field: extraction.liabilityCap },
    { label: "Indemnification", field: extraction.indemnification },
    { label: "SLAs", field: extraction.slas },
    { label: "Termination rights", field: extraction.terminationRights },
    { label: "Termination for convenience", field: extraction.terminationForConvenience },
    { label: "Data terms", field: extraction.dataTerms },
  ];

  return (
    <div className="extraction-table-wrap">
      <p className="muted">
        Overall confidence: <strong>{extraction.overallConfidence}</strong>
      </p>
      <table className="extraction-table">
        <thead>
          <tr>
            <th>Field</th>
            <th>Value</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <td>{row.label}</td>
              <td>
                {row.field.missing || row.field.value === null ? (
                  <em className="missing">Missing — not invented</em>
                ) : (
                  <>
                    <div>{String(row.field.value)}</div>
                    {row.field.evidence ? (
                      <blockquote className="evidence">
                        “{row.field.evidence}”
                      </blockquote>
                    ) : null}
                  </>
                )}
              </td>
              <td>{row.field.confidence ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {extraction.gaps.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Gaps</p>
          <ul>
            {extraction.gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
