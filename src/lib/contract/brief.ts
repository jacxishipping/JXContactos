import type {
  ContractExtraction,
  NegotiationBrief,
  RiskScorecard,
} from "@/lib/contract/types";

function fieldFinding(
  topic: string,
  field: {
    value: unknown;
    evidence: string | null;
    confidence: "low" | "medium" | "high" | null;
    missing: boolean;
  },
) {
  if (field.missing || field.value === null || field.value === "") {
    return {
      topic,
      finding: `Not found in source — do not assume a ${topic.toLowerCase()} position exists.`,
      evidence: null,
      confidence: null,
    };
  }

  return {
    topic,
    finding: String(field.value),
    evidence: field.evidence,
    confidence: field.confidence,
  };
}

/**
 * Negotiation brief grounded only in extraction + risk scorecard.
 * Positions cite triggered flags / extracted gaps — never invent clauses.
 */
export function generateNegotiationBrief(
  extraction: ContractExtraction,
  scorecard: RiskScorecard,
  contractTitle?: string,
): NegotiationBrief {
  const groundedFindings = [
    fieldFinding("Parties", extraction.parties),
    fieldFinding("Term", extraction.term),
    fieldFinding("Auto-renewal", extraction.autoRenewal),
    fieldFinding("Notice period", extraction.noticePeriod),
    fieldFinding("Pricing", extraction.pricing),
    fieldFinding("Liability cap", extraction.liabilityCap),
    fieldFinding("Indemnification", extraction.indemnification),
    fieldFinding("SLAs", extraction.slas),
    fieldFinding("Termination rights", extraction.terminationRights),
    fieldFinding("Data terms", extraction.dataTerms),
  ];

  const recommendedPositions = scorecard.flags
    .filter((flag) => flag.triggered)
    .map((flag) => ({
      topic: flag.label,
      position: flag.recommendation,
      groundedIn: flag.rationale,
      requiresHumanApproval: flag.severity === "high" || flag.severity === "critical",
    }));

  const openGaps = [
    ...extraction.gaps,
    ...groundedFindings
      .filter((f) => f.evidence === null && f.confidence === null)
      .map((f) => `${f.topic}: not stated in source`),
  ];

  // Dedupe gaps
  const uniqueGaps = [...new Set(openGaps)];

  const triggeredCount = scorecard.flags.filter((f) => f.triggered).length;
  const executiveSummary = [
    `Grounded review of ${contractTitle?.trim() || "the ingested contract"} based solely on extracted terms.`,
    `${triggeredCount} risk flag(s) triggered (overall ${scorecard.overallSeverity}, score ${scorecard.score}/100).`,
    uniqueGaps.length > 0
      ? `${uniqueGaps.length} material gap(s) remain unlabeled in the source and must not be filled by assumption.`
      : "No extraction gaps were recorded.",
    "High-stakes negotiation moves require human Approve / Modify / Reject before execution.",
  ].join(" ");

  const assumptions = [
    ...extraction.notes.filter((n) => /assum/i.test(n)),
    ...scorecard.assumptions,
    "Brief positions are commercially suggestive only — not legal advice or attestation.",
  ];

  return {
    title: `Negotiation brief — ${contractTitle?.trim() || "Contract"}`,
    executiveSummary,
    groundedFindings,
    recommendedPositions,
    openGaps: uniqueGaps,
    assumptions,
    confidence: extraction.overallConfidence,
    generatedAt: new Date().toISOString(),
  };
}
