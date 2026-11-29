import { PRODUCT_TYPE_LABELS } from "@/lib/underwriting/criteria";
import type {
  Confidence,
  DecisionMemo,
  DecisionRecommendation,
  RedFlagReport,
  UnderwritingCaseData,
} from "@/lib/underwriting/types";

function weightedScore(caseData: UnderwritingCaseData): {
  ratio: number | null;
  scoredCount: number;
  totalCount: number;
} {
  const criteria = caseData.scoringCriteria;
  let weightSum = 0;
  let earned = 0;
  let scoredCount = 0;
  for (const c of criteria) {
    if (c.score === null) continue;
    scoredCount += 1;
    weightSum += c.weight;
    earned += (c.score / c.maxScore) * c.weight;
  }
  if (weightSum === 0) return { ratio: null, scoredCount, totalCount: criteria.length };
  return { ratio: earned / weightSum, scoredCount, totalCount: criteria.length };
}

/**
 * Decision memo grounded only in case data + triggered red flags.
 * Recommendation uses deterministic rules — never invents numbers.
 * Always requires human Approve / Modify / Reject.
 */
export function generateDecisionMemo(
  caseData: UnderwritingCaseData,
  redFlags: RedFlagReport,
  caseTitle: string,
): DecisionMemo {
  const productLabel = PRODUCT_TYPE_LABELS[caseData.productType];
  const triggered = redFlags.flags.filter((f) => f.triggered);
  const { ratio, scoredCount, totalCount } = weightedScore(caseData);

  const assumptions: string[] = [
    "Recommendation is decision support only — not a binding credit/insurance commitment.",
    "All underwriting recommendations require human Approve / Modify / Reject via proposeAction.",
    ...redFlags.assumptions.slice(0, 4),
  ];

  if (ratio === null) {
    assumptions.push(
      "No scored criteria with grounded data — recommendation defaults to refer.",
    );
  }

  let recommendation: DecisionRecommendation = "refer";
  let rationale: string;

  const hasCritical = triggered.some((f) => f.severity === "critical");
  const hasIncomplete = triggered.some((f) => f.id === "incomplete_data");
  const hasPolicy = triggered.some((f) => f.id === "policy_exception");
  const highCount = triggered.filter(
    (f) => f.severity === "high" || f.severity === "critical",
  ).length;

  if (ratio === null || hasIncomplete) {
    recommendation = "refer";
    rationale =
      "Insufficient or incomplete submitted data to support approve/decline — refer for human review and data completion.";
  } else if (hasCritical || (highCount >= 2 && (ratio ?? 0) < 0.55)) {
    recommendation = "decline";
    rationale = `Triggered high/critical red flags (${triggered.map((f) => f.id).join(", ")}) with weak grounded score (${Math.round((ratio ?? 0) * 100)}% of weighted max among scored criteria).`;
  } else if (hasPolicy || highCount >= 1 || (ratio ?? 0) < 0.65) {
    recommendation = "refer";
    rationale = `Material risk flags or mid-range grounded score (${Math.round((ratio ?? 0) * 100)}% weighted) — refer for underwriter judgment${hasPolicy ? " (policy exception present)" : ""}.`;
  } else if ((ratio ?? 0) >= 0.75 && triggered.length === 0) {
    recommendation = "approve";
    rationale = `Grounded score ${Math.round((ratio ?? 0) * 100)}% of weighted max across ${scoredCount}/${totalCount} criteria with no triggered red flags — still requires human approval before commitment.`;
  } else {
    recommendation = "refer";
    rationale = `Mixed signals (score ${Math.round((ratio ?? 0) * 100)}% weighted; ${triggered.length} flag(s)) — refer rather than auto-approve.`;
  }

  const keyFindings: string[] = [];
  if (caseData.applicantName) {
    keyFindings.push(`Applicant: ${caseData.applicantName}`);
  }
  if (caseData.requestedAmount !== null) {
    keyFindings.push(
      `Requested amount: ${caseData.currency ?? ""} ${caseData.requestedAmount}`.trim(),
    );
  }
  keyFindings.push(
    `Scoring: ${scoredCount}/${totalCount} criteria scored from submission` +
      (ratio !== null ? ` (weighted ${Math.round(ratio * 100)}%)` : " (none scored)"),
  );
  for (const c of caseData.scoringCriteria) {
    if (c.score === null) {
      keyFindings.push(`${c.label}: unscored — ${c.rationale}`);
    } else {
      keyFindings.push(
        `${c.label}: ${c.score}/${c.maxScore} (weight ${c.weight}) — ${c.rationale}`,
      );
    }
  }
  for (const gap of caseData.gaps.slice(0, 6)) {
    keyFindings.push(`Gap: ${gap}`);
  }

  const redFlagsSummary = triggered.map(
    (f) => `${f.label} (${f.severity}): ${f.rationale}`,
  );

  const confidence: Confidence =
    caseData.overallConfidence === "high" && triggered.length === 0
      ? "medium"
      : caseData.overallConfidence === "low" || ratio === null
        ? "low"
        : "medium";

  const executiveSummary =
    `${productLabel} case "${caseTitle}": recommend ${recommendation.toUpperCase()} ` +
    `(risk ${redFlags.overallSeverity}, red-flag score ${redFlags.score}/100). ` +
    `${rationale} Human Approve / Modify / Reject required — Nexus does not invent figures.`;

  return {
    title: `Decision memo — ${caseTitle}`,
    riskRating: redFlags.overallSeverity,
    recommendation,
    rationale,
    executiveSummary,
    keyFindings,
    redFlagsSummary,
    requiresHumanApproval: true,
    confidence,
    assumptions,
    generatedAt: new Date().toISOString(),
  };
}
