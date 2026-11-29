"use client";

import type { EngQualityReport } from "@/lib/engineering/types";

type Props = {
  report: EngQualityReport | null;
};

export function QualityFlagsView({ report }: Props) {
  if (!report) {
    return (
      <p className="muted">
        Quality flags (missing repro, undocumented assumptions, speculative
        APIs, high-stakes changes) are computed from the grounded brief and fix
        plan — never invented logs or framework behavior.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Quality & risk flags</p>
          <h3>
            {report.overallSeverity.toUpperCase()} · score {report.score}/100
          </h3>
        </div>
        <span className="persistence-pill">
          {report.flags.filter((f) => f.triggered).length} triggered
        </span>
      </div>

      <div className="extraction-table-wrap">
        <table className="extraction-table">
          <thead>
            <tr>
              <th>Flag</th>
              <th>Status</th>
              <th>Rationale</th>
            </tr>
          </thead>
          <tbody>
            {report.flags.map((flag) => (
              <tr key={flag.id}>
                <td>
                  <strong>{flag.label}</strong>
                  <div className="muted">
                    {flag.id} · {flag.severity}
                  </div>
                </td>
                <td>
                  {flag.triggered ? (
                    <em className="missing">Triggered</em>
                  ) : (
                    "Clear"
                  )}
                </td>
                <td>
                  {flag.rationale}
                  {flag.evidence ? (
                    <blockquote className="evidence">
                      “{flag.evidence}”
                    </blockquote>
                  ) : null}
                  <div className="muted">{flag.recommendation}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
