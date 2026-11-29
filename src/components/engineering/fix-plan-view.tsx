"use client";

import type { FixPlan } from "@/lib/engineering/types";

type Props = {
  plan: FixPlan | null;
  onPropose?: (item: { title: string; summary: string }) => void;
};

export function FixPlanView({ plan, onPropose }: Props) {
  if (!plan) {
    return (
      <p className="muted">
        Step-by-step fix plans are generated from the grounded brief,
        architecture notes, and quality flags — never invented APIs.
      </p>
    );
  }

  const approvalSteps = plan.steps.filter((s) => s.requiresHumanApproval);

  return (
    <div className="contract-section">
      <div className="contract-section-head">
        <div>
          <p className="eyebrow">Fix plan</p>
          <h3>{plan.title}</h3>
        </div>
        <span className="persistence-pill">
          {plan.steps.length} steps
          {approvalSteps.length
            ? ` · ${approvalSteps.length} need approval`
            : ""}
        </span>
      </div>

      <ol className="fix-plan-list">
        {plan.steps.map((step) => (
          <li key={step.id} className="fix-plan-step">
            <div className="contract-section-head">
              <div>
                <strong>
                  {step.order}. {step.action}
                </strong>
                <div className="muted">
                  risk {step.risk}
                  {step.requiresHumanApproval ? " · needs approval" : ""}
                </div>
              </div>
            </div>
            <p>{step.rationale}</p>
            <p className="muted">Grounded in: {step.groundedIn}</p>
            {step.filesLikelyTouched.length > 0 ? (
              <p className="muted">
                Files: {step.filesLikelyTouched.join(", ")}
              </p>
            ) : null}
          </li>
        ))}
      </ol>

      {plan.verification.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Verification</p>
          <ul>
            {plan.verification.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {plan.rollback ? (
        <div className="assumption-box">
          <p className="eyebrow">Rollback</p>
          <p>{plan.rollback}</p>
        </div>
      ) : null}

      {plan.assumptions.length > 0 ? (
        <div className="assumption-box">
          <p className="eyebrow">Assumptions</p>
          <ul>
            {plan.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {onPropose && approvalSteps.length > 0 ? (
        <button
          type="button"
          className="btn btn-primary"
          style={{ marginTop: "0.75rem" }}
          onClick={() =>
            onPropose({
              title: `Engineering fix plan — ${plan.title}`,
              summary: `${approvalSteps.length} high-stakes step(s) require Approve / Modify / Reject. First: ${approvalSteps[0]?.action}`,
            })
          }
        >
          Send high-stakes steps to Approve / Modify / Reject
        </button>
      ) : null}
    </div>
  );
}
