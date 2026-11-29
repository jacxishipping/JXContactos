import type {
  ConditionsList,
  ConditionItem,
  DecisionMemo,
  RedFlagReport,
  UnderwritingCaseData,
} from "@/lib/underwriting/types";

/**
 * Conditions grounded only in triggered red flags + case gaps.
 * Never invents numeric covenants not supported by the submission.
 */
export function generateConditions(
  caseData: UnderwritingCaseData,
  redFlags: RedFlagReport,
  memo: DecisionMemo,
  caseTitle: string,
): ConditionsList {
  const assumptions: string[] = [
    "Conditions are recommendations only — not executed until human Approve / Modify / Reject.",
    "No numeric covenant is invented; thresholds come from submitted data or qualitative remediation only.",
    ...redFlags.assumptions.slice(0, 3),
  ];

  const items: ConditionItem[] = [];
  const triggered = redFlags.flags.filter((f) => f.triggered);

  for (const flag of triggered) {
    items.push({
      id: `cond-${flag.id}`,
      text: flag.recommendation,
      groundedIn: `${flag.id}: ${flag.rationale}`,
      priority: flag.severity === "critical" || flag.severity === "high"
        ? "required"
        : "preferred",
      requiresHumanApproval: true,
    });
  }

  for (const gap of caseData.gaps.slice(0, 8)) {
    const id = `cond-gap-${items.length + 1}`;
    items.push({
      id,
      text: `Obtain missing information before final decision: ${gap}`,
      groundedIn: `case gap: ${gap}`,
      priority: "required",
      requiresHumanApproval: true,
    });
  }

  const missingPoints = caseData.dataPoints.filter(
    (p) => p.missing || p.value === null,
  );
  for (const p of missingPoints.slice(0, 6)) {
    if (items.some((i) => i.groundedIn.includes(p.key))) continue;
    items.push({
      id: `cond-missing-${p.key}`,
      text: `Provide ${p.label} (${p.key}) with source evidence — do not estimate.`,
      groundedIn: `missing data point ${p.key}`,
      priority: "required",
      requiresHumanApproval: true,
    });
  }

  if (memo.recommendation === "approve" && items.length === 0) {
    items.push({
      id: "cond-standard-review",
      text: "Complete standard human sign-off of the decision memo before commitment.",
      groundedIn: "universal human-gate requirement",
      priority: "required",
      requiresHumanApproval: true,
    });
  }

  if (memo.recommendation === "decline") {
    items.push({
      id: "cond-decline-notice",
      text: "If decline is confirmed, document adverse findings from triggered flags only — do not invent additional reasons.",
      groundedIn: `memo recommendation=${memo.recommendation}`,
      priority: "preferred",
      requiresHumanApproval: true,
    });
  }

  return {
    title: `Conditions — ${caseTitle}`,
    items,
    assumptions,
    generatedAt: new Date().toISOString(),
  };
}
