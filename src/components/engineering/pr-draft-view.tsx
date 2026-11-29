"use client";

import type { PrDraft } from "@/lib/engineering/types";

type Props = {
  draft: PrDraft | null;
  onPropose?: (item: { title: string; summary: string }) => void;
};

export function PrDraftView({ draft, onPropose }: Props) {
  if (!draft) {
    return (
      <p className="muted">
        PR description drafts are grounded in the brief, architecture notes, and
        fix plan only — never invent diffs, CI results, or undocumented APIs.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">PR description draft</p>
          <h3>{draft.title}</h3>
        </div>
        <span className="persistence-pill">
          {draft.requiresHumanApproval ? "needs approval" : "draft"}
        </span>
      </div>

      <p>{draft.summary}</p>

      {draft.changes.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Proposed changes</p>
          <ul>
            {draft.changes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {draft.testPlan.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Test plan</p>
          <ul>
            {draft.testPlan.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {draft.risks.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Risks</p>
          <ul>
            {draft.risks.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {draft.groundedIn.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Grounded in</p>
          <ul>
            {draft.groundedIn.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {draft.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {draft.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {onPropose && draft.requiresHumanApproval ? (
        <button
          type="button"
          className="btn btn-primary"
          style={{ marginTop: "0.75rem" }}
          onClick={() =>
            onPropose({
              title: `Open / merge PR draft: ${draft.title}`,
              summary: `${draft.summary} Risks: ${draft.risks.slice(0, 2).join("; ")}`,
            })
          }
        >
          Send PR proposal to Approve / Modify / Reject
        </button>
      ) : null}
    </div>
  );
}
