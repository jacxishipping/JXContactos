"use client";

import type { SourcedNotesPack } from "@/lib/research/types";

type Props = {
  pack: SourcedNotesPack | null;
};

export function SourcedNotesView({ pack }: Props) {
  if (!pack) {
    return (
      <p className="muted">
        Sourced notes link claims to citation stub ids. Unsourced claims stay
        labeled — sources are never invented to fill gaps.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Sourced notes</p>
          <h3>
            {pack.notes.length} note(s) · {pack.citationCount} citation(s) ·{" "}
            {pack.unsourcedCount} unsourced
          </h3>
        </div>
      </div>

      <table className="extraction-table">
        <thead>
          <tr>
            <th>Claim</th>
            <th>Citations</th>
            <th>Kind</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {pack.notes.length === 0 ? (
            <tr>
              <td colSpan={4}>
                <em className="missing">No notes — not invented</em>
              </td>
            </tr>
          ) : (
            pack.notes.map((n) => (
              <tr key={n.id}>
                <td>
                  {n.claim}
                  {n.evidenceExcerpt ? (
                    <blockquote className="evidence">
                      “{n.evidenceExcerpt}”
                    </blockquote>
                  ) : null}
                </td>
                <td>
                  {n.citationIds.length === 0 ? (
                    <em className="missing">Unsourced — not invented</em>
                  ) : (
                    n.citationIds.join(", ")
                  )}
                </td>
                <td>{n.isAnalysis ? "analysis" : "fact"}</td>
                <td>{n.confidence ?? "—"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {pack.orphanClaims.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Orphan / unsourced claims</p>
          <ul>
            {pack.orphanClaims.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
