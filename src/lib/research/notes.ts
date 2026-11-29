import { formatCitationLabel } from "@/lib/research/citations";
import type {
  CitationStub,
  ResearchBrief,
  SourcedNote,
  SourcedNotesPack,
} from "@/lib/research/types";

/**
 * Build sourced notes pack from structured notes + citations.
 * Orphan claims = notes with empty citationIds or unknown citation ids.
 * Never invents sources to attach.
 */
export function buildSourcedNotesPack(
  notes: SourcedNote[],
  citations: CitationStub[],
  brief: ResearchBrief,
): SourcedNotesPack {
  const citationIds = new Set(citations.map((c) => c.id));
  const orphanClaims: string[] = [];

  const normalized = notes.map((n) => {
    const validIds = n.citationIds.filter((id) => citationIds.has(id));
    const dropped = n.citationIds.filter((id) => !citationIds.has(id));
    if (validIds.length === 0) {
      orphanClaims.push(n.claim);
    } else if (dropped.length > 0) {
      orphanClaims.push(
        `${n.claim} (unknown citation id(s): ${dropped.join(", ")})`,
      );
    }
    return {
      ...n,
      citationIds: validIds,
    };
  });

  // Surface knownFacts from brief that are not already covered as notes.
  for (const fact of brief.knownFacts) {
    const already = normalized.some(
      (n) => n.claim.toLowerCase() === fact.toLowerCase(),
    );
    if (!already) {
      orphanClaims.push(fact);
    }
  }

  return {
    notes: normalized,
    orphanClaims,
    citationCount: citations.length,
    unsourcedCount: normalized.filter((n) => n.citationIds.length === 0).length,
    generatedAt: new Date().toISOString(),
  };
}

export function describeNoteCitations(
  note: SourcedNote,
  citations: CitationStub[],
): string {
  if (note.citationIds.length === 0) return "Unsourced — not invented";
  const labels = note.citationIds.map((id) => {
    const c = citations.find((x) => x.id === id);
    return c ? formatCitationLabel(c) : `${id} (missing stub)`;
  });
  return labels.join("; ");
}
