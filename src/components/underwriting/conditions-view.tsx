"use client";

import type { ConditionsList } from "@/lib/underwriting/types";

type Props = {
  conditions: ConditionsList | null;
  onPropose?: (item: { title: string; summary: string }) => void;
};

export function ConditionsView({ conditions, onPropose }: Props) {
  if (!conditions) {
    return (
      <p className="muted">
        Conditions are derived from triggered red flags and stated gaps — no
        invented covenants.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Conditions</p>
          <h3>{conditions.title}</h3>
        </div>
        <span className="persistence-pill">
          {conditions.items.length} item(s)
        </span>
      </div>

      {conditions.items.length === 0 ? (
        <p className="muted">No conditions generated.</p>
      ) : (
        <ul className="brief-list">
          {conditions.items.map((item) => (
            <li key={item.id} className="renewal-item">
              <div className="renewal-item-top">
                <strong>
                  {item.priority.toUpperCase()} · {item.text}
                </strong>
                <span className="renewal-kind">
                  {item.requiresHumanApproval ? "needs approval" : "info"}
                </span>
              </div>
              <p className="muted">Grounded in: {item.groundedIn}</p>
              {onPropose ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ marginTop: "0.5rem" }}
                  onClick={() =>
                    onPropose({
                      title: `Condition: ${item.text.slice(0, 80)}`,
                      summary: `${item.text} (${item.priority}; grounded in ${item.groundedIn})`,
                    })
                  }
                >
                  Send to Approve / Modify / Reject
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {conditions.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {conditions.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
