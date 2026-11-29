import { generateObject } from "ai";
import { underwritingCaseDataSchema } from "@/lib/underwriting/schema";
import {
  listScoringCriteria,
  PRODUCT_TYPE_LABELS,
} from "@/lib/underwriting/criteria";
import { computeRedFlags } from "@/lib/underwriting/redflags";
import { generateDecisionMemo } from "@/lib/underwriting/memo";
import { generateConditions } from "@/lib/underwriting/conditions";
import { buildComparativeAnalysis } from "@/lib/underwriting/comparative";
import { getCase, updateCase } from "@/lib/underwriting/store";
import type {
  ProductType,
  UnderwritingCaseData,
  UnderwritingRecord,
} from "@/lib/underwriting/types";
import { writeMemory } from "@/lib/db/memories";

const MODEL = process.env.AI_MODEL ?? "openai/gpt-4o-mini";

function intakeInstructions(productType: ProductType): string {
  const criteria = listScoringCriteria(productType)
    .map(
      (c) =>
        `- ${c.id}: ${c.label} (weight ${c.weight}, max ${c.maxScore}) — keys: ${c.relatedKeys.join(", ")}`,
    )
    .join("\n");

  return `You structure underwriting case data for Nexus Underwriting & Decision Support (${PRODUCT_TYPE_LABELS[productType]}).

Rules (mandatory):
- Never invent numbers, ratios, thresholds, peer benchmarks, or financials.
- Only extract data points explicitly present in the source. If absent, set missing=true, value=null.
- threshold only when the source states a policy/guideline number — otherwise null.
- policyException=true only when the source explicitly notes an exception.
- Score criteria only when grounded in submitted data points; otherwise score=null and explain in rationale.
- Prefer overallConfidence=low when sparse.
- Use criterion ids from this catalog:
${criteria}`;
}

export async function extractCaseDataWithModel(
  productType: ProductType,
  sourceNotes: string,
): Promise<UnderwritingCaseData> {
  const result = await generateObject({
    model: MODEL,
    schema: underwritingCaseDataSchema,
    system: intakeInstructions(productType),
    prompt: `Structure the following ${PRODUCT_TYPE_LABELS[productType]} underwriting submission. Do not invent numbers.\n\n---\n${sourceNotes.slice(0, 120_000)}\n---`,
  });

  return {
    ...result.object,
    productType,
  };
}

/**
 * Persist case data and deterministically compute red flags, memo, conditions, comparative analysis.
 */
export async function applyCaseData(
  caseId: string,
  caseData: UnderwritingCaseData,
): Promise<UnderwritingRecord | null> {
  const existing = await getCase(caseId);
  if (!existing) return null;

  const normalized: UnderwritingCaseData = {
    ...caseData,
    productType: existing.productType,
  };

  const redFlags = computeRedFlags(normalized);
  const decisionMemo = generateDecisionMemo(
    normalized,
    redFlags,
    existing.title,
  );
  const conditions = generateConditions(
    normalized,
    redFlags,
    decisionMemo,
    existing.title,
  );
  const comparativeAnalysis = buildComparativeAnalysis(
    normalized,
    existing.title,
  );

  const updated = await updateCase(caseId, {
    caseData: normalized,
    redFlags,
    decisionMemo,
    conditions,
    comparativeAnalysis,
    status: "pending_decision",
  });

  if (updated) {
    const triggered = redFlags.flags.filter((f) => f.triggered).length;
    await writeMemory({
      domain: "underwriting",
      kind: "entity",
      content: `Analyzed underwriting case "${updated.title}" (${updated.id}) product=${updated.productType}: recommend ${decisionMemo.recommendation}; risk ${redFlags.overallSeverity}/${redFlags.score}; triggeredFlags=${triggered}`,
      metadata: {
        caseId: updated.id,
        productType: updated.productType,
        recommendation: decisionMemo.recommendation,
        riskRating: redFlags.overallSeverity,
        redFlagScore: redFlags.score,
        triggeredCount: triggered,
      },
    });
  }

  return updated;
}

export async function analyzeCase(
  caseId: string,
  sourceNotes: string,
): Promise<{ record: UnderwritingRecord; usedModel: boolean }> {
  const existing = await getCase(caseId);
  if (!existing) {
    throw new Error("Case not found");
  }

  const hasKey = Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN,
  );

  if (!hasKey) {
    throw new Error(
      "AI provider key required for case structuring (set AI_GATEWAY_API_KEY). Red flags/memo/conditions/comparative run only after grounded case data.",
    );
  }

  if (!sourceNotes.trim()) {
    throw new Error(
      "sourceNotes required for AI intake — describe submitted facts without inventing numbers.",
    );
  }

  const caseData = await extractCaseDataWithModel(
    existing.productType,
    sourceNotes,
  );
  const updated = await applyCaseData(caseId, caseData);
  if (!updated) throw new Error("Failed to persist analysis");

  return { record: updated, usedModel: true };
}
