import { FRAMEWORK_LABELS } from "@/lib/compliance/frameworks";
import type {
  ComplianceMapping,
  Confidence,
  GapFlag,
  GapReport,
  RemediationItem,
  RemediationPriority,
  RemediationRoadmap,
} from "@/lib/compliance/types";

function priorityForFlag(flag: GapFlag): RemediationPriority {
  if (flag.severity === "critical") return "p0";
  if (flag.severity === "high") return "p1";
  if (flag.severity === "medium") return "p2";
  return "p3";
}

function priorityRank(p: RemediationPriority): number {
  return { p0: 0, p1: 1, p2: 2, p3: 3 }[p];
}

/**
 * Remediation roadmap grounded only in triggered gap flags + mapping gaps.
 * Every item requires human Approve / Modify / Reject before execution.
 */
export function generateRemediationRoadmap(
  mapping: ComplianceMapping,
  gapReport: GapReport,
  assessmentTitle: string,
): RemediationRoadmap {
  const assumptions: string[] = [
    "Remediation actions are recommendations only — not audit attestation.",
    "Each item requires human Approve / Modify / Reject via proposeAction before execution.",
    ...gapReport.assumptions.slice(0, 4),
  ];

  const triggered = gapReport.flags.filter((f) => f.triggered);
  const items: RemediationItem[] = triggered.map((flag, index) => ({
    id: `${flag.controlId}-${flag.id}-${index}`,
    controlId: flag.controlId,
    topic: `${flag.controlId}: ${flag.label}`,
    action: flag.recommendation,
    groundedIn: flag.rationale,
    priority: priorityForFlag(flag),
    requiresHumanApproval: true,
    confidence: (flag.evidence ? "medium" : "low") as Confidence,
  }));

  items.sort(
    (a, b) =>
      priorityRank(a.priority) - priorityRank(b.priority) ||
      a.controlId.localeCompare(b.controlId),
  );

  const openGaps = [
    ...mapping.gaps,
    ...triggered.map((f) => `${f.controlId}: ${f.label} — ${f.rationale}`),
  ];

  const frameworkLabel = FRAMEWORK_LABELS[mapping.framework];
  const confidence: Confidence =
    mapping.overallConfidence === "high" && triggered.length <= 2
      ? "medium"
      : mapping.overallConfidence === "low"
        ? "low"
        : "medium";

  const executiveSummary =
    items.length === 0
      ? `No triggered gap flags for ${assessmentTitle} (${frameworkLabel}). Continue monitoring freshness and OE — do not invent evidence for unmapped controls.`
      : `${items.length} remediation action(s) derived from triggered gap flags for ${assessmentTitle} (${frameworkLabel}). Prioritize P0/P1 first. All actions require human approval — Nexus does not invent evidence or claim attestation.`;

  return {
    title: `Remediation roadmap — ${assessmentTitle}`,
    executiveSummary,
    items,
    openGaps,
    assumptions,
    confidence,
    generatedAt: new Date().toISOString(),
  };
}
