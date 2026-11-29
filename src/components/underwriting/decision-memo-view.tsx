"use client";

import type { DecisionMemo } from "@/lib/underwriting/types";

type Props = {
  memo: DecisionMemo | null;
  onPropose?: (item: { title: string; summary: string }) => void;
};

export function DecisionMemoView({ memo, onPropose }: Props) {
  if (!memo) {
    return (
      <p className="muted">
        Decision memo (approve / decline / refer) is generated from grounded
        case data and red flags only — never invented numbers.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Decision memo</p>
          <h3>
            {memo.recommendation.toUpperCase()} · risk {memo.riskRating}
          </h3>
        </div>
        <span className="persistence-pill">
          confidence {memo.confidence}
          {memo.requiresHumanApproval ? " · needs approval" : ""}
        </span>
      </div>

      <p>{memo.executiveSummary}</p>
      <p>
        <strong>Rationale:</strong> {memo.rationale}
      </p>

      {memo.keyFindings.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Key findings</p>
          <ul>
            {memo.keyFindings.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {memo.redFlagsSummary.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Triggered red flags</p>
          <ul>
            {memo.redFlagsSummary.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {memo.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {memo.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {onPropose && memo.requiresHumanApproval ? (
        <button
          type="button"
          className="btn btn-primary"
          style={{ marginTop: "0.75rem" }}
          onClick={() =>
            onPropose({
              title: `Underwriting decision: ${memo.recommendation.toUpperCase()} — ${memo.title}`,
              summary: `${memo.executiveSummary} Confidence: ${memo.confidence}.`,
            })
          }
        >
          Send to Approve / Modify / Reject
        </button>
      ) : null}
    </div>
  );
}
