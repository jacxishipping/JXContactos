"use client";

import type { RedFlagReport } from "@/lib/underwriting/types";

type Props = {
  report: RedFlagReport | null;
};

export function RedFlagsView({ report }: Props) {
  if (!report) {
    return (
      <p className="muted">
        Red flags appear after grounded case data is saved — incomplete data,
        outlier financials, concentration, policy exceptions.
      </p>
    );
  }

  const triggered = report.flags.filter((f) => f.triggered);

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Red flags</p>
          <h3>
            {report.overallSeverity} · {report.score}/100
          </h3>
        </div>
        <span className="persistence-pill">
          {triggered.length} flagged · {report.flags.length} checks
        </span>
      </div>

      <ul className="risk-flag-list">
        {report.flags.map((flag) => (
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
            {flag.triggered ? (
              <p className="muted">Next step: {flag.recommendation}</p>
            ) : null}
          </li>
        ))}
      </ul>

      {report.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {report.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
