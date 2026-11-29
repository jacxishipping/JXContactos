"use client";

import type { GapReport } from "@/lib/compliance/types";

type Props = {
  report: GapReport | null;
};

export function GapReportView({ report }: Props) {
  if (!report) {
    return (
      <p className="muted">
        Gap report appears after a grounded evidence mapping is saved.
      </p>
    );
  }

  const triggered = report.flags.filter((f) => f.triggered);

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Gap report</p>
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
            key={`${flag.controlId}-${flag.id}`}
            className={`risk-flag ${flag.triggered ? "is-triggered" : ""} severity-${flag.severity}`}
          >
            <div className="risk-flag-top">
              <strong>
                {flag.controlId} · {flag.label}
              </strong>
              <span>
                {flag.triggered ? "Flagged" : "Clear"} · {flag.severity}
              </span>
            </div>
            <p>{flag.rationale}</p>
            {flag.evidence ? (
              <blockquote className="evidence">“{flag.evidence}”</blockquote>
            ) : null}
            {flag.triggered ? (
              <p className="muted">Remediation: {flag.recommendation}</p>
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
