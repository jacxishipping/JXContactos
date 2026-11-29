"use client";

import type { NegotiationBrief } from "@/lib/contract/types";

type Props = {
  brief: NegotiationBrief | null;
};

export function NegotiationBriefView({ brief }: Props) {
  if (!brief) {
    return (
      <p className="muted">
        Negotiation brief is generated only from extracted terms and triggered
        risk flags — never invented clauses.
      </p>
    );
  }

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Negotiation brief</p>
          <h3>{brief.title}</h3>
        </div>
        <span className="persistence-pill">confidence {brief.confidence}</span>
      </div>

      <p>{brief.executiveSummary}</p>

      <div className="brief-grid">
        <section>
          <h4>Grounded findings</h4>
          <ul className="brief-list">
            {brief.groundedFindings.map((finding) => (
              <li key={finding.topic}>
                <strong>{finding.topic}</strong>
                <p>{finding.finding}</p>
                {finding.evidence ? (
                  <blockquote className="evidence">
                    “{finding.evidence}”
                  </blockquote>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h4>Recommended positions</h4>
          {brief.recommendedPositions.length === 0 ? (
            <p className="muted">No triggered risk flags to negotiate.</p>
          ) : (
            <ul className="brief-list">
              {brief.recommendedPositions.map((pos) => (
                <li key={pos.topic}>
                  <strong>
                    {pos.topic}
                    {pos.requiresHumanApproval ? " · needs approval" : ""}
                  </strong>
                  <p>{pos.position}</p>
                  <p className="muted">Grounded in: {pos.groundedIn}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {brief.openGaps.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Open gaps</p>
          <ul>
            {brief.openGaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
