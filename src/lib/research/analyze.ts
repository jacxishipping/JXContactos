import { generateObject } from "ai";
import { researchPacketSchema } from "@/lib/research/schema";
import { listTopicHints, TOPIC_FOCUS_LABELS } from "@/lib/research/topics";
import { normalizeCitationStubs } from "@/lib/research/citations";
import { buildSourcedNotesPack } from "@/lib/research/notes";
import { computeQualityReport } from "@/lib/research/quality";
import { buildSynthesis } from "@/lib/research/synthesis";
import {
  getResearchBrief,
  updateResearchBrief,
} from "@/lib/research/store";
import type {
  CitationStub,
  ResearchBrief,
  ResearchRecord,
  ResearchTopicFocus,
  SourcedNote,
} from "@/lib/research/types";
import { writeMemory } from "@/lib/db/memories";

const MODEL = process.env.AI_MODEL ?? "openai/gpt-4o-mini";

function intakeInstructions(topicFocus: ResearchTopicFocus): string {
  const hints = listTopicHints(topicFocus)
    .map(
      (h) =>
        `- ${h.id}: ${h.label} — ${h.description} (keys: ${h.intakeKeys.join(", ")})`,
    )
    .join("\n");

  return `You structure research briefs for Nexus General Research & Analysis (${TOPIC_FOCUS_LABELS[topicFocus]}).

Rules (mandatory):
- Never invent sources, citations, titles, URLs, DOIs, publishers, dates, or quotes.
- Only extract facts and sources explicitly present in the intake. If absent, mark missing / leave arrays empty / set null.
- Citation stubs: title and locator only if provided — never invent a URL or paper title.
- Clearly separate factual notes from analysis notes (isAnalysis).
- Prefer overallConfidence=low when sparse or unsourced.
- Suggested intake keys for this topic:
${hints}`;
}

export async function extractResearchPacketWithModel(
  topicFocus: ResearchTopicFocus,
  sourceNotes: string,
): Promise<{
  researchBrief: ResearchBrief;
  citations: CitationStub[];
  notes: SourcedNote[];
}> {
  const result = await generateObject({
    model: MODEL,
    schema: researchPacketSchema,
    system: intakeInstructions(topicFocus),
    prompt: `Structure the following ${TOPIC_FOCUS_LABELS[topicFocus]} research intake. Do not invent sources or citations.\n\n---\n${sourceNotes.slice(0, 120_000)}\n---`,
  });

  return {
    researchBrief: {
      ...result.object.researchBrief,
      topicFocus,
    },
    citations: result.object.citations,
    notes: result.object.notes,
  };
}

/**
 * Persist research packet and deterministically compute sourced notes,
 * quality flags, and synthesis (analysis vs recommendations separated).
 */
export async function applyResearchPacket(
  briefId: string,
  packet: {
    researchBrief: ResearchBrief;
    citations: CitationStub[];
    notes: SourcedNote[];
  },
): Promise<ResearchRecord | null> {
  const existing = await getResearchBrief(briefId);
  if (!existing) return null;

  const researchBrief: ResearchBrief = {
    ...packet.researchBrief,
    topicFocus: existing.topicFocus,
  };
  const citations = normalizeCitationStubs(packet.citations);
  const sourcedNotes = buildSourcedNotesPack(
    packet.notes,
    citations,
    researchBrief,
  );
  // Seed quality without synthesis, then rebuild with synthesis for high-stakes.
  const qualitySeed = computeQualityReport(
    researchBrief,
    citations,
    sourcedNotes,
    null,
  );
  const synthesis = buildSynthesis(
    researchBrief,
    citations,
    sourcedNotes,
    qualitySeed,
    existing.title,
  );
  const qualityReport = computeQualityReport(
    researchBrief,
    citations,
    sourcedNotes,
    synthesis,
  );

  const updated = await updateResearchBrief(briefId, {
    researchBrief,
    citations,
    sourcedNotes,
    synthesis,
    qualityReport,
    status: "pending_approval",
  });

  if (updated) {
    const triggered = qualityReport.flags.filter((f) => f.triggered).length;
    await writeMemory({
      domain: "research",
      kind: "entity",
      content: `Analyzed research brief "${updated.title}" (${updated.id}) topic=${updated.topicFocus}: quality ${qualityReport.overallSeverity}/${qualityReport.score}; citations=${citations.length}; findings=${synthesis.analysis.findings.length}; recs=${synthesis.recommendations.items.length}; triggeredFlags=${triggered}`,
      metadata: {
        briefId: updated.id,
        topicFocus: updated.topicFocus,
        qualitySeverity: qualityReport.overallSeverity,
        qualityScore: qualityReport.score,
        citationCount: citations.length,
        triggeredCount: triggered,
        findingCount: synthesis.analysis.findings.length,
        recommendationCount: synthesis.recommendations.items.length,
      },
    });
  }

  return updated;
}

export async function analyzeResearchBrief(
  briefId: string,
  sourceNotes: string,
): Promise<{ record: ResearchRecord; usedModel: boolean }> {
  const existing = await getResearchBrief(briefId);
  if (!existing) {
    throw new Error("Brief not found");
  }

  const hasKey = Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN,
  );

  if (!hasKey) {
    throw new Error(
      "AI provider key required for research structuring (set AI_GATEWAY_API_KEY). Synthesis runs only after grounded brief + citations.",
    );
  }

  if (!sourceNotes.trim()) {
    throw new Error(
      "sourceNotes required for AI intake — provide research question, notes, and any real sources without inventing citations.",
    );
  }

  const packet = await extractResearchPacketWithModel(
    existing.topicFocus,
    sourceNotes,
  );
  const updated = await applyResearchPacket(briefId, packet);
  if (!updated) throw new Error("Failed to persist analysis");

  return { record: updated, usedModel: true };
}
