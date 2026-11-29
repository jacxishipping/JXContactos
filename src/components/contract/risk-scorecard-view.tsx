"use client";

import type { RiskScorecard } from "@/lib/contract/types";

type Props = {
  scorecard: RiskScorecard | null;
};

export function RiskScorecardView({ scorecard }: Props) {
  if (!scorecard) {
    return (
      <p className="muted">
        Risk scorecard appears after a grounded extraction is saved.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Risk scorecard</p>
          <h3>
            {scorecard.overallSeverity} · {scorecard.score}/100
          </h3>
        </div>
      </div>

      <ul className="risk-flag-list">
        {scorecard.flags.map((flag) => (
          <li
            key={flag.id}
            className={`risk-flag ${flag.triggered ? "is-triggered" : ""} severity-${flag.severity}`}
          >
            <div className="risk-flag-top">
              <strong>{flag.label}</strong>
              <span>
                {flag.triggered ? "Flagged" : "Clear"} · {flag.severity}
              </span>
            </div>
            <p>{flag.rationale}</p>
            {flag.evidence ? (
              <blockquote className="evidence">“{flag.evidence}”</blockquote>
            ) : null}
          </li>
        ))}
      </ul>

      {scorecard.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {scorecard.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
