"use client";

import type { ResearchSynthesis } from "@/lib/research/types";

type Props = {
  synthesis: ResearchSynthesis | null;
  onPropose?: (item: { title: string; summary: string }) => void;
};

export function SynthesisView({ synthesis, onPropose }: Props) {
  if (!synthesis) {
    return (
      <p className="muted">
        Synthesis separates analysis findings from recommendations. Sources are
        never invented; recommendations always need Approve / Modify / Reject.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Synthesis</p>
          <h3>{synthesis.title}</h3>
        </div>
        <span className="persistence-pill">
          {synthesis.recommendations.requiresHumanApproval
            ? "needs approval"
            : "draft"}
        </span>
      </div>

      <p>{synthesis.executiveSummary}</p>

      <div className="assumption-box">
        <p className="eyebrow">Analysis (findings only)</p>
        <ul>
          {synthesis.analysis.findings.map((f) => (
            <li key={f.id}>
              {f.text}
              <br />
              <span className="muted">Grounded in: {f.groundedIn}</span>
            </li>
          ))}
        </ul>
        {synthesis.analysis.assumptions.length > 0 ? (
          <>
            <p className="eyebrow" style={{ marginTop: "0.75rem" }}>
              Assumptions
            </p>
            <ul>
              {synthesis.analysis.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </>
        ) : null}
        {synthesis.analysis.gaps.length > 0 ? (
          <>
            <p className="eyebrow" style={{ marginTop: "0.75rem" }}>
              Gaps
            </p>
            <ul>
              {synthesis.analysis.gaps.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <div className="assumption-box" style={{ marginTop: "1rem" }}>
        <p className="eyebrow">Recommendations (separate from analysis)</p>
        <ul>
          {synthesis.recommendations.items.map((r) => (
            <li key={r.id}>
              {r.text}
              {r.owner ? ` · owner: ${r.owner}` : ""}
              <br />
              <span className="muted">
                {r.rationale} · {r.groundedIn}
                {r.requiresHumanApproval ? " · needs approval" : ""}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {onPropose && synthesis.recommendations.requiresHumanApproval ? (
        <button
          type="button"
          className="btn btn-primary"
          style={{ marginTop: "0.75rem" }}
          onClick={() =>
            onPropose({
              title: `Adopt research recommendations: ${synthesis.title}`,
              summary: `${synthesis.executiveSummary} Top recs: ${synthesis.recommendations.items
                .slice(0, 2)
                .map((r) => r.text)
                .join("; ")}`,
            })
          }
        >
          Send recommendations to Approve / Modify / Reject
        </button>
      ) : null}
    </div>
  );
}
