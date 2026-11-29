import { formatCitationLabel } from "@/lib/research/citations";
import { TOPIC_FOCUS_LABELS } from "@/lib/research/topics";
import type {
  CitationStub,
  ResearchBrief,
  ResearchQualityReport,
  ResearchSynthesis,
  SourcedNotesPack,
  SynthesisFinding,
  SynthesisRecommendation,
} from "@/lib/research/types";

/**
 * Build synthesis with analysis and recommendations in separate sections.
 * Analysis findings never include recommendation language.
 * Recommendations always require human approval.
 */
export function buildSynthesis(
  brief: ResearchBrief,
  citations: CitationStub[],
  sourcedNotes: SourcedNotesPack,
  quality: ResearchQualityReport,
  title: string,
): ResearchSynthesis {
  const topicLabel = TOPIC_FOCUS_LABELS[brief.topicFocus];
  const findings: SynthesisFinding[] = [];

  // Prefer sourced analysis notes first.
  for (const note of sourcedNotes.notes.filter((n) => n.isAnalysis)) {
    findings.push({
      id: `finding-${note.id}`,
      text: note.claim,
      citationIds: note.citationIds,
      groundedIn:
        note.citationIds.length > 0
          ? note.citationIds
              .map((id) => {
                const c = citations.find((x) => x.id === id);
                return c ? formatCitationLabel(c) : id;
              })
              .join("; ")
          : "Unsourced analysis note — labeled, not invented",
    });
  }

  // Fact notes that are sourced become findings.
  for (const note of sourcedNotes.notes.filter(
    (n) => !n.isAnalysis && n.citationIds.length > 0,
  )) {
    findings.push({
      id: `finding-${note.id}`,
      text: note.claim,
      citationIds: note.citationIds,
      groundedIn: note.citationIds
        .map((id) => {
          const c = citations.find((x) => x.id === id);
          return c ? formatCitationLabel(c) : id;
        })
        .join("; "),
    });
  }

  // Known facts from brief (analysis only — not recommendations).
  for (const [index, fact] of brief.knownFacts.entries()) {
    const already = findings.some(
      (f) => f.text.toLowerCase() === fact.toLowerCase(),
    );
    if (already) continue;
    findings.push({
      id: `finding-fact-${index + 1}`,
      text: fact,
      citationIds: [],
      groundedIn: "Intake knownFacts — citation not attached",
    });
  }

  if (findings.length === 0) {
    findings.push({
      id: "finding-gap",
      text: "Insufficient grounded material to state findings — sources and facts are missing or unmarked.",
      citationIds: [],
      groundedIn: "quality flags / gaps",
    });
  }

  const recommendations: SynthesisRecommendation[] = [];

  // Recommendations derived only from open questions + triggered quality flags.
  // Never invent actions beyond "request sources" / "human review".
  const triggered = quality.flags.filter((f) => f.triggered);

  if (triggered.some((f) => f.id === "missing_sources")) {
    recommendations.push({
      id: "rec-request-sources",
      text: "Request real sources (title + locator) before treating research as decision-ready.",
      owner: "researcher",
      rationale: "Missing or unusable citation stubs limit confidence.",
      groundedIn: "quality flag: missing_sources",
      requiresHumanApproval: true,
    });
  }

  if (triggered.some((f) => f.id === "unsourced_claims")) {
    recommendations.push({
      id: "rec-label-unsourced",
      text: "Label unsourced claims as gaps or assumptions; do not invent citations to attach.",
      owner: "researcher",
      rationale: "Unsourced claims must stay labeled — never invent sources.",
      groundedIn: "quality flag: unsourced_claims",
      requiresHumanApproval: true,
    });
  }

  if (triggered.some((f) => f.id === "citation_stub_incomplete")) {
    recommendations.push({
      id: "rec-complete-stubs",
      text: "Complete citation stubs with missing title and/or locator from the user — do not invent them.",
      owner: "researcher",
      rationale: "Incomplete stubs are not citable.",
      groundedIn: "quality flag: citation_stub_incomplete",
      requiresHumanApproval: true,
    });
  }

  for (const [index, q] of brief.openQuestions.slice(0, 3).entries()) {
    recommendations.push({
      id: `rec-open-${index + 1}`,
      text: `Resolve open question: ${q}`,
      owner: "human",
      rationale: "Open question stated in intake — not answered by invented research.",
      groundedIn: "intake openQuestions",
      requiresHumanApproval: true,
    });
  }

  // Constraints mentioning high-stakes language → human gate reminder.
  if (
    brief.constraints.some((c) =>
      /high[- ]stakes|board|legal|commit|publish|irreversible/i.test(c),
    ) ||
    recommendations.length > 0
  ) {
    const already = recommendations.some((r) => r.id === "rec-human-gate");
    if (!already) {
      recommendations.push({
        id: "rec-human-gate",
        text: "Route any adoption of research recommendations through proposeAction for Approve / Modify / Reject.",
        owner: "human",
        rationale:
          "Research recommendations are decision support only and always require human gate.",
        groundedIn: "domain operating rules + constraints",
        requiresHumanApproval: true,
      });
    }
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: "rec-review",
      text: "Human review of analysis findings before any decision or external action.",
      owner: "human",
      rationale: "Default gate when no specific remedial recommendations triggered.",
      groundedIn: "domain operating rules",
      requiresHumanApproval: true,
    });
  }

  const gapList = [
    ...brief.gaps,
    ...sourcedNotes.orphanClaims.slice(0, 3).map((c) => `Unsourced: ${c}`),
  ];

  const executiveSummary = [
    `${topicLabel} brief "${title}"`,
    brief.question ? `Question: ${brief.question}` : "Question not stated",
    `Findings: ${findings.length}; Recommendations: ${recommendations.length} (all require human approval)`,
    `Citations: ${citations.length}; Quality: ${quality.overallSeverity}/${quality.score}`,
  ].join(" · ");

  return {
    title: `Research synthesis — ${title}`,
    executiveSummary,
    analysis: {
      findings,
      assumptions: [
        "Analysis section contains findings only — recommendations are listed separately.",
        "No sources were invented; missing citations stay missing.",
        ...quality.assumptions.slice(0, 2),
      ],
      gaps: gapList,
    },
    recommendations: {
      items: recommendations.map((r) => ({
        ...r,
        requiresHumanApproval: true,
      })),
      requiresHumanApproval: true,
    },
    generatedAt: new Date().toISOString(),
  };
}
