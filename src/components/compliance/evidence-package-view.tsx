"use client";

import type { EvidencePackageSummary } from "@/lib/compliance/types";

type Props = {
  summary: EvidencePackageSummary | null;
};

export function EvidencePackageView({ summary }: Props) {
  if (!summary) {
    return (
      <p className="muted">
        Evidence package summary lists mapped items and readiness — undated or
        untested evidence stays blocked.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Evidence package</p>
          <h3>{summary.title}</h3>
        </div>
        <span className="persistence-pill">
          ready {summary.readyCount} · blocked {summary.blockedCount} · stale{" "}
          {summary.staleCount}
        </span>
      </div>

      {summary.items.length === 0 ? (
        <p className="muted">No evidence items mapped yet.</p>
      ) : (
        <ul className="renewal-list">
          {summary.items.map((item) => (
            <li key={`${item.controlId}-${item.evidenceId}`} className="renewal-item">
              <div className="renewal-item-top">
                <strong>
                  {item.controlId} · {item.title}
                </strong>
                <span className="renewal-kind">
                  {item.readyForPackage ? "ready" : "blocked"} · {item.kind}
                </span>
              </div>
              <p className="renewal-date">
                {item.collectedAt
                  ? `Collected ${item.collectedAt} · ${item.freshness}`
                  : "Collection date unknown — not invented"}
              </p>
              <p className="muted">
                OE: {item.operatingEffectiveness ?? "not assessed"}
                {item.blockers.length > 0
                  ? ` · Blockers: ${item.blockers.join("; ")}`
                  : ""}
              </p>
            </li>
          ))}
        </ul>
      )}

      {summary.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {summary.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
