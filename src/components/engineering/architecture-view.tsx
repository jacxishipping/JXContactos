"use client";

import type { ArchitectureNotes } from "@/lib/engineering/types";

type Props = {
  notes: ArchitectureNotes | null;
};

export function ArchitectureView({ notes }: Props) {
  if (!notes) {
    return (
      <p className="muted">
        Architecture notes are derived only from the grounded issue brief —
        never invent components or undocumented framework behavior.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Architecture notes</p>
          <h3>{notes.title}</h3>
        </div>
      </div>

      <p>{notes.overview}</p>

      {notes.components.length > 0 ? (
        <div className="extraction-table-wrap">
          <table className="extraction-table">
            <thead>
              <tr>
                <th>Component</th>
                <th>Role</th>
                <th>Grounded in</th>
              </tr>
            </thead>
            <tbody>
              {notes.components.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                  </td>
                  <td>{c.role}</td>
                  <td className="muted">{c.groundedIn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {notes.dataFlow.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Observed flow</p>
          <ul>
            {notes.dataFlow.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {notes.risks.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Risks</p>
          <ul>
            {notes.risks.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {notes.undocumentedAreas.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Undocumented / missing</p>
          <ul>
            {notes.undocumentedAreas.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {notes.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {notes.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
