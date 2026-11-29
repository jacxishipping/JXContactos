"use client";

import type { RemediationRoadmap } from "@/lib/compliance/types";

type Props = {
  roadmap: RemediationRoadmap | null;
  onPropose?: (item: {
    title: string;
    summary: string;
  }) => void;
};

export function RemediationRoadmapView({ roadmap, onPropose }: Props) {
  if (!roadmap) {
    return (
      <p className="muted">
        Remediation roadmap is generated only from triggered gap flags — never
        invented evidence. Each item needs Approve / Modify / Reject.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Remediation roadmap</p>
          <h3>{roadmap.title}</h3>
        </div>
        <span className="persistence-pill">
          confidence {roadmap.confidence}
        </span>
      </div>

      <p>{roadmap.executiveSummary}</p>

      {roadmap.items.length === 0 ? (
        <p className="muted">No triggered gap flags requiring remediation.</p>
      ) : (
        <ul className="brief-list">
          {roadmap.items.map((item) => (
            <li key={item.id} className="renewal-item">
              <div className="renewal-item-top">
                <strong>
                  {item.priority.toUpperCase()} · {item.topic}
                </strong>
                <span className="renewal-kind">
                  {item.requiresHumanApproval ? "needs approval" : "info"}
                </span>
              </div>
              <p>{item.action}</p>
              <p className="muted">Grounded in: {item.groundedIn}</p>
              {onPropose ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ marginTop: "0.5rem" }}
                  onClick={() =>
                    onPropose({
                      title: `Remediate ${item.controlId}: ${item.topic}`,
                      summary: `${item.action} (priority ${item.priority}; confidence ${item.confidence})`,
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

      {roadmap.openGaps.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Open gaps</p>
          <ul>
            {roadmap.openGaps.slice(0, 12).map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
