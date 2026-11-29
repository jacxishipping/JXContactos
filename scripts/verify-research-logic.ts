import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeCitationStubs } from "../src/lib/research/citations";
import { buildSourcedNotesPack } from "../src/lib/research/notes";
import { computeQualityReport } from "../src/lib/research/quality";
import { buildSynthesis } from "../src/lib/research/synthesis";
import type {
  CitationStub,
  ResearchBrief,
  SourcedNote,
} from "../src/lib/research/types";

const packet = JSON.parse(
  readFileSync(
    join(process.cwd(), "fixtures/sample-research-packet.json"),
    "utf8",
  ),
) as {
  researchBrief: ResearchBrief;
  citations: CitationStub[];
  notes: SourcedNote[];
};

const title = "Warehouse robotics adoption for mid-market US logistics";
const citations = normalizeCitationStubs(packet.citations);
const sourcedNotes = buildSourcedNotesPack(
  packet.notes,
  citations,
  packet.researchBrief,
);
const qualitySeed = computeQualityReport(
  packet.researchBrief,
  citations,
  sourcedNotes,
  null,
);
const synthesis = buildSynthesis(
  packet.researchBrief,
  citations,
  sourcedNotes,
  qualitySeed,
  title,
);
const quality = computeQualityReport(
  packet.researchBrief,
  citations,
  sourcedNotes,
  synthesis,
);

const triggeredIds = quality.flags
  .filter((f) => f.triggered)
  .map((f) => f.id)
  .sort();

const expectedFlagIds = [
  "citation_stub_incomplete",
  "high_stakes_recommendation",
  "missing_sources",
  "unsourced_claims",
];

for (const id of expectedFlagIds) {
  if (!triggeredIds.includes(id)) {
    throw new Error(
      `Expected quality flag ${id} to trigger, got: ${triggeredIds.join(",")}`,
    );
  }
}

if (packet.notes.some((n) => n.citationIds.length === 0) === false) {
  throw new Error("Sample packet must include at least one unsourced note");
}

if (!citations.some((c) => c.missing || !c.locator)) {
  throw new Error("Sample must include incomplete citation stubs");
}

if (synthesis.analysis.findings.length < 1) {
  throw new Error("Expected analysis findings");
}

if (!synthesis.recommendations.requiresHumanApproval) {
  throw new Error("Recommendations must require human approval");
}

if (
  !synthesis.recommendations.items.every((r) => r.requiresHumanApproval)
) {
  throw new Error("Every recommendation item must require human approval");
}

// Analysis findings must not be recommendation-shaped action verbs as sole content
const analysisTexts = synthesis.analysis.findings.map((f) => f.text);
const recTexts = synthesis.recommendations.items.map((r) => r.text);
for (const rec of recTexts) {
  if (analysisTexts.includes(rec)) {
    throw new Error(
      "Recommendation leaked into analysis findings — keep sections separate",
    );
  }
}

if (
  !synthesis.analysis.assumptions.some((a) =>
    /analysis section|recommendations are listed separately/i.test(a),
  )
) {
  throw new Error("Synthesis must state analysis/recommendation separation");
}

if (sourcedNotes.unsourcedCount < 1) {
  throw new Error("Expected unsourced notes count >= 1");
}

console.log(
  JSON.stringify(
    {
      ok: true,
      triggeredFlags: triggeredIds,
      qualitySeverity: quality.overallSeverity,
      qualityScore: quality.score,
      citationCount: citations.length,
      completeCitations: citations.filter((c) => c.title && c.locator).length,
      unsourcedNotes: sourcedNotes.unsourcedCount,
      findings: synthesis.analysis.findings.length,
      recommendations: synthesis.recommendations.items.length,
      recommendationsRequireApproval:
        synthesis.recommendations.requiresHumanApproval,
    },
    null,
    2,
  ),
);
