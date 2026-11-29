import { generateObject } from "ai";
import { contractExtractionSchema } from "@/lib/contract/schema";
import { computeRiskScorecard } from "@/lib/contract/risk";
import { buildRenewalCalendar } from "@/lib/contract/renewal";
import { generateNegotiationBrief } from "@/lib/contract/brief";
import { getContract, updateContract } from "@/lib/contract/store";
import type { ContractExtraction, ContractRecord } from "@/lib/contract/types";
import { writeMemory } from "@/lib/db/memories";

const MODEL = process.env.AI_MODEL ?? "openai/gpt-4o-mini";

const EXTRACTION_INSTRUCTIONS = `You extract structured terms from vendor contracts for Nexus Contract Lifecycle.

Rules (mandatory):
- Never invent parties, dates, fees, caps, SLAs, or other terms.
- If a term is absent or unclear, set missing=true, value=null, evidence=null, confidence=null.
- evidence must be a verbatim or near-verbatim quote from the source when value is set.
- Label uncertainty in notes/assumptions; prefer overallConfidence=low when sparse.
- noticePeriodDays only when explicitly stated or clearly convertible (e.g. "90 days").
- terminationForConvenience: true/false only with evidence; otherwise missing=true.
- Populate gaps[] with commercially material missing terms.`;

export async function extractWithModel(
  sourceText: string,
): Promise<ContractExtraction> {
  const result = await generateObject({
    model: MODEL,
    schema: contractExtractionSchema,
    system: EXTRACTION_INSTRUCTIONS,
    prompt: `Extract contract terms from the following source. Do not invent.\n\n---\n${sourceText.slice(0, 120_000)}\n---`,
  });

  return result.object;
}

/**
 * Persist extraction and deterministically compute scorecard, calendar, and brief.
 */
export async function applyExtraction(
  contractId: string,
  extraction: ContractExtraction,
): Promise<ContractRecord | null> {
  const contract = await getContract(contractId);
  if (!contract) return null;

  const riskScorecard = computeRiskScorecard(extraction);
  const renewalCalendar = buildRenewalCalendar(extraction);
  const negotiationBrief = generateNegotiationBrief(
    extraction,
    riskScorecard,
    contract.title,
  );

  const updated = await updateContract(contractId, {
    extraction,
    riskScorecard,
    renewalCalendar,
    negotiationBrief,
    status: "briefed",
  });

  if (updated) {
    await writeMemory({
      domain: "contract",
      kind: "entity",
      content: `Extracted contract "${updated.title}" (${updated.id}): risk ${riskScorecard.overallSeverity}/${riskScorecard.score}; gaps=${extraction.gaps.length}`,
      metadata: {
        contractId: updated.id,
        riskSeverity: riskScorecard.overallSeverity,
        riskScore: riskScorecard.score,
        flagIds: riskScorecard.flags.filter((f) => f.triggered).map((f) => f.id),
      },
    });
  }

  return updated;
}

export async function analyzeContract(
  contractId: string,
): Promise<{ contract: ContractRecord; usedModel: boolean }> {
  const contract = await getContract(contractId);
  if (!contract) {
    throw new Error("Contract not found");
  }

  const hasKey = Boolean(
    process.env.AI_GATEWAY_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN,
  );

  if (!hasKey) {
    throw new Error(
      "AI provider key required for extraction (set AI_GATEWAY_API_KEY). Risk/calendar/brief run only after a grounded extraction.",
    );
  }

  const extraction = await extractWithModel(contract.sourceText);
  const updated = await applyExtraction(contractId, extraction);
  if (!updated) throw new Error("Failed to persist analysis");

  return { contract: updated, usedModel: true };
}
