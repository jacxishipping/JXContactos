import { isCitationIncomplete } from "@/lib/research/citations";
import type {
  CitationStub,
  ResearchBrief,
  ResearchQualityFlag,
  ResearchQualityReport,
  ResearchSynthesis,
  RiskSeverity,
  SourcedNotesPack,
} from "@/lib/research/types";

const SEVERITY_SCORE: Record<RiskSeverity, number> = {
  low: 10,
  medium: 25,
  high: 40,
  critical: 55,
};

function maxSeverity(flags: ResearchQualityFlag[]): RiskSeverity {
  const order: RiskSeverity[] = ["low", "medium", "high", "critical"];
  let best: RiskSeverity = "low";
  for (const flag of flags) {
    if (!flag.triggered) continue;
    if (order.indexOf(flag.severity) > order.indexOf(best)) {
      best = flag.severity;
    }
  }
  return best;
}

/**
 * Deterministic quality flags from brief + citations + notes + optional synthesis.
 * Never invents missing sources.
 */
export function computeQualityReport(
  brief: ResearchBrief,
  citations: CitationStub[],
  sourcedNotes: SourcedNotesPack | null,
  synthesis: ResearchSynthesis | null = null,
): ResearchQualityReport {
  const flags: ResearchQualityFlag[] = [];

  const completeCitations = citations.filter(
    (c) => !c.missing && Boolean(c.title) && Boolean(c.locator),
  );
  const gapMentionsMissingSource = brief.gaps.some((g) =>
    /missing|incomplete|unsourced|no .*source|no .*citation|no .*url|not attached/i.test(
      g,
    ),
  );
  const missingSources =
    completeCitations.length === 0 || gapMentionsMissingSource;
  flags.push({
    id: "missing_sources",
    label: "Missing sources",
    severity: "high",
    triggered: missingSources,
    rationale: missingSources
      ? "Intake is missing usable sources or explicitly flags source gaps — synthesis confidence is limited."
      : "Usable citation stubs are present without source-gap flags.",
    evidence: missingSources
      ? brief.gaps.slice(0, 2).join("; ") ||
        (completeCitations.length === 0 ? "completeCitations=0" : null)
      : completeCitations
          .slice(0, 2)
          .map((c) => c.title ?? c.locator ?? c.id)
          .join("; "),
    recommendation: missingSources
      ? "Ask the user for real sources (title + locator) before high-stakes recommendations."
      : "Keep citation stubs attached to findings and recommendations.",
  });

  const unsourced =
    (sourcedNotes?.unsourcedCount ?? 0) > 0 ||
    (sourcedNotes?.orphanClaims.length ?? 0) > 0 ||
    (brief.knownFacts.length > 0 && citations.length === 0);
  flags.push({
    id: "unsourced_claims",
    label: "Unsourced claims",
    severity: unsourced ? "high" : "low",
    triggered: unsourced,
    rationale: unsourced
      ? "One or more claims lack citation stub ids — do not invent sources to attach."
      : "Claims are linked to citation stubs.",
    evidence:
      sourcedNotes?.orphanClaims.slice(0, 2).join("; ") ??
      (unsourced ? "knownFacts without citations" : null),
    recommendation:
      "Mark unsourced claims as gaps; request sources or demote to labeled assumptions.",
  });

  const incomplete = citations.filter(isCitationIncomplete);
  const incompleteTriggered = incomplete.length > 0;
  flags.push({
    id: "citation_stub_incomplete",
    label: "Incomplete citation stubs",
    severity: incompleteTriggered ? "medium" : "low",
    triggered: incompleteTriggered,
    rationale: incompleteTriggered
      ? "Citation stubs are missing title and/or locator — never invent them."
      : "Citation stubs include title and locator where required.",
    evidence: incompleteTriggered
      ? incomplete
          .slice(0, 3)
          .map((c) => `${c.id}: title=${c.title ?? "null"} locator=${c.locator ?? "null"}`)
          .join("; ")
      : null,
    recommendation:
      "Request missing title/URL/DOI before treating stubs as citable sources.",
  });

  const recItems = synthesis?.recommendations.items ?? [];
  const highStakesLanguage = [
    ...recItems.map((r) => r.text),
    ...brief.constraints,
    ...brief.notes,
  ].some((t) =>
    /commit|execute|sign|publish|announce|irreversible|high[- ]stakes|board|legal|spend|budget|acquire|terminate/i.test(
      t,
    ),
  );
  const highStakes =
    (synthesis?.recommendations.requiresHumanApproval ?? false) &&
    (recItems.length > 0 || highStakesLanguage);
  flags.push({
    id: "high_stakes_recommendation",
    label: "High-stakes recommendation",
    severity: highStakes ? "high" : "low",
    triggered: highStakes,
    rationale: highStakes
      ? "Recommendations require human Approve / Modify / Reject via proposeAction."
      : "No high-stakes recommendation package yet.",
    evidence: highStakes
      ? recItems
          .slice(0, 2)
          .map((r) => r.text)
          .join("; ") || "requiresHumanApproval=true"
      : null,
    recommendation:
      "Route recommendations through proposeAction; never auto-execute research advice.",
  });

  const triggered = flags.filter((f) => f.triggered);
  const overallSeverity = maxSeverity(flags);
  const score = triggered.reduce(
    (sum, f) => sum + SEVERITY_SCORE[f.severity],
    0,
  );

  const assumptions = [
    "Quality flags are computed only from provided brief, citations, notes, and synthesis — sources are never invented.",
    ...brief.gaps.slice(0, 3).map((g) => `Gap: ${g}`),
  ];

  return {
    overallSeverity,
    score,
    flags,
    assumptions,
    computedAt: new Date().toISOString(),
  };
}
