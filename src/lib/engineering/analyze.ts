import { generateObject } from "ai";
import { issueBriefSchema } from "@/lib/engineering/schema";
import {
  listStackHints,
  STACK_FOCUS_LABELS,
} from "@/lib/engineering/stack";
import { computeQualityReport } from "@/lib/engineering/quality";
import { buildArchitectureNotes } from "@/lib/engineering/architecture";
import { generateFixPlan } from "@/lib/engineering/fixplan";
import { generatePrDraft } from "@/lib/engineering/prdraft";
import { getBrief, updateBrief } from "@/lib/engineering/store";
import type {
  IssueBrief,
  StackFocus,
  EngineeringRecord,
} from "@/lib/engineering/types";
import { writeMemory } from "@/lib/db/memories";

const MODEL = process.env.AI_MODEL ?? "openai/gpt-4o-mini";

function intakeInstructions(stackFocus: StackFocus): string {
  const hints = listStackHints(stackFocus)
    .map(
      (h) =>
        `- ${h.id}: ${h.label} — ${h.description} (keys: ${h.environmentKeys.join(", ")})`,
    )
    .join("\n");

  return `You structure engineering issue/debug briefs for Nexus Specialized Engineering (${STACK_FOCUS_LABELS[stackFocus]}).

Rules (mandatory):
- Never invent framework behavior, APIs, file paths, versions, or error messages.
- Only extract facts explicitly present in the source. If absent, mark missing / leave arrays empty / set null.
- relevantFiles only if paths are named in the intake — never invent repo layout.
- Prefer overallConfidence=low when sparse.
- Never assume undocumented Next.js, Vercel, React, TypeScript, or AI SDK behavior.
- Suggested environment keys for this stack:
${hints}`;
}

export async function extractIssueBriefWithModel(
  stackFocus: StackFocus,
  sourceNotes: string,
): Promise<IssueBrief> {
  const result = await generateObject({
    model: MODEL,
    schema: issueBriefSchema,
    system: intakeInstructions(stackFocus),
    prompt: `Structure the following ${STACK_FOCUS_LABELS[stackFocus]} engineering issue/debug brief. Do not invent framework behavior.\n\n---\n${sourceNotes.slice(0, 120_000)}\n---`,
  });

  return {
    ...result.object,
    stackFocus,
  };
}

/**
 * Persist issue brief and deterministically compute architecture, quality,
 * fix plan, and PR draft.
 */
export async function applyIssueBrief(
  briefId: string,
  issueBrief: IssueBrief,
): Promise<EngineeringRecord | null> {
  const existing = await getBrief(briefId);
  if (!existing) return null;

  const normalized: IssueBrief = {
    ...issueBrief,
    stackFocus: existing.stackFocus,
  };

  const architectureNotes = buildArchitectureNotes(
    normalized,
    existing.title,
  );
  // First pass quality without fix plan, then recompute with plan for high-stakes.
  const qualitySeed = computeQualityReport(normalized, null);
  const fixPlan = generateFixPlan(
    normalized,
    architectureNotes,
    qualitySeed,
    existing.title,
  );
  const qualityReport = computeQualityReport(normalized, fixPlan);
  const prDraft = generatePrDraft(
    normalized,
    architectureNotes,
    fixPlan,
    existing.title,
  );

  const updated = await updateBrief(briefId, {
    issueBrief: normalized,
    architectureNotes,
    fixPlan,
    prDraft,
    qualityReport,
    status: "pending_approval",
  });

  if (updated) {
    const triggered = qualityReport.flags.filter((f) => f.triggered).length;
    await writeMemory({
      domain: "engineering",
      kind: "entity",
      content: `Analyzed engineering brief "${updated.title}" (${updated.id}) stack=${updated.stackFocus}: quality ${qualityReport.overallSeverity}/${qualityReport.score}; fixSteps=${fixPlan.steps.length}; triggeredFlags=${triggered}`,
      metadata: {
        briefId: updated.id,
        stackFocus: updated.stackFocus,
        qualitySeverity: qualityReport.overallSeverity,
        qualityScore: qualityReport.score,
        triggeredCount: triggered,
        fixSteps: fixPlan.steps.length,
      },
    });
  }

  return updated;
}

export async function analyzeBrief(
  briefId: string,
  sourceNotes: string,
): Promise<{ record: EngineeringRecord; usedModel: boolean }> {
  const existing = await getBrief(briefId);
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
      "AI provider key required for brief structuring (set AI_GATEWAY_API_KEY). Architecture/fix plan/PR draft run only after grounded issue brief.",
    );
  }

  if (!sourceNotes.trim()) {
    throw new Error(
      "sourceNotes required for AI intake — describe symptoms, repro, and stack facts without inventing framework behavior.",
    );
  }

  const issueBrief = await extractIssueBriefWithModel(
    existing.stackFocus,
    sourceNotes,
  );
  const updated = await applyIssueBrief(briefId, issueBrief);
  if (!updated) throw new Error("Failed to persist analysis");

  return { record: updated, usedModel: true };
}
