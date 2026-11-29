"use client";

import type { ControlStatusMatrix } from "@/lib/compliance/types";

type Props = {
  matrix: ControlStatusMatrix | null;
};

export function ControlStatusMatrixView({ matrix }: Props) {
  if (!matrix) {
    return (
      <p className="muted">
        Control status matrix is derived from the framework catalog and mapped
        evidence — unmapped controls stay unmapped (never invented).
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Control status matrix</p>
          <h3>
            {matrix.summary.satisfied} satisfied · {matrix.summary.partial}{" "}
            partial · {matrix.summary.gap} gap · {matrix.summary.unmapped}{" "}
            unmapped
          </h3>
        </div>
      </div>

      <div className="extraction-table-wrap">
        <table className="extraction-table">
          <thead>
            <tr>
              <th>Control</th>
              <th>Category</th>
              <th>Status</th>
              <th>Evidence</th>
              <th>Flags</th>
            </tr>
          </thead>
          <tbody>
            {matrix.rows.map((row) => (
              <tr key={row.controlId}>
                <td>
                  <strong>{row.controlId}</strong>
                  <div className="muted">{row.label}</div>
                </td>
                <td>{row.category}</td>
                <td>
                  <span className={`status-pill status-${row.status}`}>
                    {row.status}
                  </span>
                </td>
                <td>{row.evidenceCount}</td>
                <td>
                  {row.triggeredFlagIds.length > 0
                    ? row.triggeredFlagIds
                        .map((id) => id.replaceAll("_", " "))
                        .join(", ")
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
