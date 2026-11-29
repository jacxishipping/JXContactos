"use client";

import { useState } from "react";

type ReviewGateProps = {
  title: string;
  summary: string;
  impact: string;
  confidence: string;
  requestReason?: string;
  onApprove: () => void;
  onReject: (reason?: string) => void;
  onModify: (modification: string) => void;
};

export function ReviewGate({
  title,
  summary,
  impact,
  confidence,
  requestReason,
  onApprove,
  onReject,
  onModify,
}: ReviewGateProps) {
  const [mode, setMode] = useState<"idle" | "modify" | "reject">("idle");
  const [notes, setNotes] = useState("");

  return (
    <div className="review-gate" role="region" aria-label="Human review gate">
      <div className="review-gate-header">
        <p className="review-eyebrow">Human review gate</p>
        <h3>{title}</h3>
      </div>
      <p className="review-summary">{summary}</p>
      <dl className="review-meta">
        <div>
          <dt>Impact</dt>
          <dd>{impact}</dd>
        </div>
        <div>
          <dt>Confidence</dt>
          <dd>{confidence}</dd>
        </div>
      </dl>
      {requestReason ? (
        <p className="review-reason">
          <strong>Why review: </strong>
          {requestReason}
        </p>
      ) : null}

      {mode === "idle" ? (
        <div className="review-actions">
          <button type="button" className="btn btn-approve" onClick={onApprove}>
            Approve
          </button>
          <button
            type="button"
            className="btn btn-modify"
            onClick={() => setMode("modify")}
          >
            Modify
          </button>
          <button
            type="button"
            className="btn btn-reject"
            onClick={() => setMode("reject")}
          >
            Reject
          </button>
        </div>
      ) : (
        <div className="review-edit">
          <label htmlFor="review-notes">
            {mode === "modify"
              ? "Describe the modification"
              : "Rejection reason (optional)"}
          </label>
          <textarea
            id="review-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder={
              mode === "modify"
                ? "e.g. Cap liability at 12 months fees and extend notice to 90 days"
                : "e.g. Missing counterparty sign-off"
            }
          />
          <div className="review-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setMode("idle");
                setNotes("");
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className={mode === "modify" ? "btn btn-modify" : "btn btn-reject"}
              onClick={() => {
                if (mode === "modify") {
                  if (!notes.trim()) return;
                  onModify(notes.trim());
                } else {
                  onReject(notes.trim() || undefined);
                }
              }}
              disabled={mode === "modify" && !notes.trim()}
            >
              {mode === "modify" ? "Submit modification" : "Confirm reject"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
