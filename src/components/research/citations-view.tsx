"use client";

import type { CitationStub } from "@/lib/research/types";

type Props = {
  citations: CitationStub[] | null;
};

export function CitationsView({ citations }: Props) {
  if (!citations || citations.length === 0) {
    return (
      <p className="muted">
        Citation stubs appear only from intake — titles, URLs, DOIs, and
        publishers are never invented. Missing stubs stay missing.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Citation stubs</p>
          <h3>{citations.length} source stub(s)</h3>
        </div>
      </div>
      <p className="muted">
        Incomplete stubs (missing title or locator) are labeled — never filled
        with invented sources.
      </p>
      <table className="extraction-table">
        <thead>
          <tr>
            <th>Id</th>
            <th>Title / locator</th>
            <th>Publisher / dates</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {citations.map((c) => (
            <tr key={c.id}>
              <td>
                <strong>{c.id}</strong>
              </td>
              <td>
                {c.missing || (!c.title && !c.locator) ? (
                  <em className="missing">Missing — not invented</em>
                ) : (
                  <>
                    {c.title ?? (
                      <em className="missing">Untitled — not invented</em>
                    )}
                    <br />
                    {c.locator ? (
                      <code>{c.locator}</code>
                    ) : (
                      <em className="missing">No locator — not invented</em>
                    )}
                    {c.excerpt ? (
                      <blockquote className="evidence">
                        “{c.excerpt}”
                      </blockquote>
                    ) : null}
                  </>
                )}
              </td>
              <td>
                {c.publisher ?? "—"}
                <br />
                <span className="muted">
                  pub: {c.publishedDate ?? "—"} · accessed:{" "}
                  {c.accessedDate ?? "—"}
                </span>
              </td>
              <td>{c.confidence ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
