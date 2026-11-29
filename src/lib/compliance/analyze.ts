import { generateObject } from "ai";
import { complianceMappingSchema } from "@/lib/compliance/schema";
import { listFrameworkControls, FRAMEWORK_LABELS } from "@/lib/compliance/frameworks";
import { computeGapReport } from "@/lib/compliance/gap";
import { buildControlStatusMatrix } from "@/lib/compliance/matrix";
import { buildEvidencePackageSummary } from "@/lib/compliance/package";
import { generateRemediationRoadmap } from "@/lib/compliance/roadmap";
import { getAssessment, updateAssessment } from "@/lib/compliance/store";
import type {
  ComplianceMapping,
  ComplianceRecord,
  FrameworkId,
} from "@/lib/compliance/types";
import { writeMemory } from "@/lib/db/memories";

const MODEL = process.env.AI_MODEL ?? "openai/gpt-4o-mini";

function mappingInstructions(framework: FrameworkId): string {
  const controls = listFrameworkControls(framework)
    .map((c) => `- ${c.id}: ${c.label}`)
    .join("\n");

  return `You map compliance evidence to ${FRAMEWORK_LABELS[framework]} controls for Nexus Compliance Evidence & Gap Analysis.

Rules (mandatory):
- Never invent evidence, collection dates, population completeness, or operating effectiveness results.
- Only map evidence explicitly described in the source notes. If none, use empty evidence[] and list the control in gaps[].
- collectedAt must be an ISO date from the source or null — never guess.
- operatingEffectiveness: tested/not_tested/failed only with support; otherwise null.
- populationComplete: true/false only when stated; otherwise null.
- Prefer overallConfidence=low when sparse.
- Use control ids from this catalog only:
${controls}`;
}

export async function mapEvidenceWithModel(
  framework: FrameworkId,
  sourceNotes: string,
): Promise<ComplianceMapping> {
  const result = await generateObject({
    model: MODEL,
    schema: complianceMappingSchema,
    system: mappingInstructions(framework),
    prompt: `Map the following evidence notes to ${FRAMEWORK_LABELS[framework]} controls. Do not invent evidence.\n\n---\n${sourceNotes.slice(0, 120_000)}\n---`,
  });

  return {
    ...result.object,
    framework,
  };
}

/**
 * Persist mapping and deterministically compute gap report, matrix, package, roadmap.
 */
export async function applyMapping(
  assessmentId: string,
  mapping: ComplianceMapping,
  asOf?: Date,
): Promise<ComplianceRecord | null> {
  const assessment = await getAssessment(assessmentId);
  if (!assessment) return null;

  const evalDate = asOf ?? new Date();
  const normalized: ComplianceMapping = {
    ...mapping,
    framework: assessment.framework,
  };

  const gapReport = computeGapReport(normalized, evalDate);
  const statusMatrix = buildControlStatusMatrix(normalized, gapReport);
  const evidencePackage = buildEvidencePackageSummary(
    normalized,
    assessment.title,
    evalDate,
  );
  const remediationRoadmap = generateRemediationRoadmap(
    normalized,
    gapReport,
    assessment.title,
  );

  const updated = await updateAssessment(assessmentId, {
    mapping: normalized,
    gapReport,
    statusMatrix,
    evidencePackage,
    remediationRoadmap,
    status: "analyzed",
  });

  if (updated) {
    const triggered = gapReport.flags.filter((f) => f.triggered).length;
    await writeMemory({
      domain: "compliance",
      kind: "entity",
      content: `Analyzed assessment "${updated.title}" (${updated.id}) framework=${updated.framework}: gaps ${gapReport.overallSeverity}/${gapReport.score}; triggeredFlags=${triggered}; matrix gap=${statusMatrix.summary.gap} unmapped=${statusMatrix.summary.unmapped}`,
      metadata: {
        assessmentId: updated.id,
        framework: updated.framework,
        gapSeverity: gapReport.overallSeverity,
        gapScore: gapReport.score,
        triggeredCount: triggered,
      },
    });
  }

  return updated;
}

export async function analyzeAssessment(
  assessmentId: string,
  sourceNotes: string,
): Promise<{ assessment: ComplianceRecord; usedModel: boolean }> {
  const assessment = await getAssessment(assessmentId);
  if (!assessment) {
    throw new Error("Assessment not found");
  }

  const hasKey = Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN,
  );

  if (!hasKey) {
    throw new Error(
      "AI provider key required for evidence mapping (set AI_GATEWAY_API_KEY). Gap/matrix/package/roadmap run only after a grounded mapping.",
    );
  }

  if (!sourceNotes.trim()) {
    throw new Error(
      "sourceNotes required for AI mapping — describe evidence without inventing details.",
    );
  }

  const mapping = await mapEvidenceWithModel(
    assessment.framework,
    sourceNotes,
  );
  const updated = await applyMapping(assessmentId, mapping);
  if (!updated) throw new Error("Failed to persist analysis");

  return { assessment: updated, usedModel: true };
}
