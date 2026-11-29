"use client";

import type { ResearchQualityReport } from "@/lib/research/types";

type Props = {
  report: ResearchQualityReport | null;
};

export function ResearchQualityFlagsView({ report }: Props) {
  if (!report) {
    return (
      <p className="muted">
        Quality flags cover missing sources, unsourced claims, incomplete
        citation stubs, and high-stakes recommendations — computed only from
        provided material.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Quality flags</p>
          <h3>
            {report.overallSeverity} · score {report.score}
          </h3>
        </div>
      </div>

      <table className="extraction-table">
        <thead>
          <tr>
            <th>Flag</th>
            <th>Severity</th>
            <th>Status</th>
            <th>Rationale</th>
          </tr>
        </thead>
        <tbody>
          {report.flags.map((f) => (
            <tr key={f.id}>
              <td>
                <strong>{f.label}</strong>
              </td>
              <td>{f.severity}</td>
              <td>{f.triggered ? "triggered" : "clear"}</td>
              <td>
                {f.rationale}
                {f.evidence ? (
                  <blockquote className="evidence">“{f.evidence}”</blockquote>
                ) : null}
                <br />
                <span className="muted">{f.recommendation}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {report.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {report.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
