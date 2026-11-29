"use client";

import type { ComparativeAnalysis } from "@/lib/underwriting/types";

type Props = {
  analysis: ComparativeAnalysis | null;
};

export function ComparativeView({ analysis }: Props) {
  if (!analysis) {
    return (
      <p className="muted">
        Comparative analysis uses submitted values versus stated thresholds
        only — peer/market numbers are never invented.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Comparative analysis</p>
          <h3>{analysis.title}</h3>
        </div>
        <span className="persistence-pill">
          {analysis.items.length} comparison(s)
        </span>
      </div>

      {analysis.items.length === 0 ? (
        <p className="muted">No comparable data points in the submission.</p>
      ) : (
        <div className="extraction-table-wrap">
          <table className="extraction-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>Submitted</th>
                <th>Basis</th>
                <th>Assessment</th>
              </tr>
            </thead>
            <tbody>
              {analysis.items.map((item) => (
                <tr key={`${item.metric}-${item.submittedValue}`}>
                  <td>
                    <strong>{item.metric}</strong>
                    <div className="muted">{item.note}</div>
                  </td>
                  <td>{item.submittedValue}</td>
                  <td>{item.comparisonBasis}</td>
                  <td>
                    {item.assessment === "insufficient_data" ? (
                      <em className="missing">{item.assessment}</em>
                    ) : (
                      item.assessment
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {analysis.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {analysis.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
