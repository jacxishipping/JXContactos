import { tool, type ToolSet } from "ai";
import { z } from "zod";
import type { DomainId } from "@/lib/domains";
import { listMemories, writeMemory } from "@/lib/db/memories";
import { contractExtractionSchema } from "@/lib/contract/schema";
import { computeRiskScorecard } from "@/lib/contract/risk";
import { buildRenewalCalendar } from "@/lib/contract/renewal";
import { generateNegotiationBrief } from "@/lib/contract/brief";
import {
  createContract,
  getContract,
  listContracts,
  updateContract,
} from "@/lib/contract/store";
import { applyExtraction } from "@/lib/contract/analyze";

function createSharedTools(domain: DomainId): ToolSet {
  return {
    saveMemory: tool({
      description:
        "Persist an important fact, preference, decision, deadline, or ongoing item for this domain.",
      inputSchema: z.object({
        content: z
          .string()
          .describe("Concise memory content to store for future sessions"),
        kind: z
          .enum(["preference", "decision", "deadline", "risk", "note", "entity"])
          .default("note")
          .describe("Memory category"),
      }),
      execute: async ({ content, kind }) => {
        const memory = await writeMemory({ domain, content, kind });
        return {
          ok: true,
          id: memory.id,
          domain: memory.domain,
          kind: memory.kind,
          content: memory.content,
        };
      },
    }),

    recallMemories: tool({
      description:
        "Recall recent stored memories for the active domain to ground analysis.",
      inputSchema: z.object({
        limit: z
          .number()
          .int()
          .min(1)
          .max(20)
          .default(8)
          .describe("How many recent memories to return"),
      }),
      execute: async ({ limit }) => {
        const rows = await listMemories(domain, "default", limit);
        return {
          domain,
          count: rows.length,
          memories: rows.map((row) => ({
            id: row.id,
            kind: row.kind,
            content: row.content,
            createdAt: row.createdAt.toISOString(),
          })),
        };
      },
    }),

    proposeAction: tool({
      description:
        "Propose a high-stakes action that requires human Approve / Modify / Reject before execution. Use for renewals, remediations, underwriting decisions, deployments, negotiation positions, or irreversible steps.",
      inputSchema: z.object({
        title: z.string().describe("Short action title"),
        summary: z
          .string()
          .describe("What will happen if this action is approved"),
        impact: z
          .string()
          .describe("Business, legal, or operational impact if executed"),
        confidence: z
          .enum(["low", "medium", "high"])
          .describe("Confidence in the recommendation"),
      }),
      execute: async (input) => {
        return {
          status: "queued",
          executedAt: new Date().toISOString(),
          message: `Action "${input.title}" recorded for execution after human approval.`,
          action: input,
        };
      },
    }),

    createDeadlineAlert: tool({
      description:
        "Create a deadline or renewal alert entry in domain memory for proactive follow-up.",
      inputSchema: z.object({
        label: z.string().describe("What the deadline is for"),
        dueDate: z
          .string()
          .describe("ISO date or human-readable due date"),
        notes: z.string().optional().describe("Optional context"),
      }),
      execute: async ({ label, dueDate, notes }) => {
        const content = `Deadline: ${label} due ${dueDate}${notes ? ` — ${notes}` : ""}`;
        const memory = await writeMemory({
          domain,
          content,
          kind: "deadline",
          metadata: { label, dueDate, notes: notes ?? null },
        });
        return { ok: true, id: memory.id, content: memory.content };
      },
    }),
  };
}

function createContractTools(): ToolSet {
  return {
    ingestContractDocument: tool({
      description:
        "Ingest a vendor contract from pasted or uploaded text. Stores source only — does not invent terms.",
      inputSchema: z.object({
        title: z.string().optional().describe("Optional contract title"),
        sourceText: z.string().min(1).describe("Full contract text"),
        sourceKind: z.enum(["paste", "upload"]).default("paste"),
        fileName: z.string().optional(),
      }),
      execute: async ({ title, sourceText, sourceKind, fileName }) => {
        const contract = await createContract({
          title: title?.trim() || sourceText.slice(0, 80),
          sourceText,
          sourceKind,
          fileName: fileName ?? null,
        });
        await writeMemory({
          domain: "contract",
          kind: "entity",
          content: `Ingested contract "${contract.title}" (${contract.id}), ${sourceText.length} chars`,
          metadata: { contractId: contract.id },
        });
        return {
          ok: true,
          contractId: contract.id,
          title: contract.title,
          status: contract.status,
          charCount: sourceText.length,
        };
      },
    }),

    listIngestedContracts: tool({
      description: "List recently ingested contracts and analysis status.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ limit }) => {
        const rows = await listContracts("default", limit);
        return {
          count: rows.length,
          contracts: rows.map((row) => ({
            id: row.id,
            title: row.title,
            status: row.status,
            riskSeverity: row.riskScorecard?.overallSeverity ?? null,
            createdAt: row.createdAt.toISOString(),
          })),
        };
      },
    }),

    saveContractExtraction: tool({
      description:
        "Persist a grounded structured extraction for a contract. Only include terms with evidence from the source; mark missing fields — never invent clauses. Then deterministically computes risk scorecard, renewal calendar, and negotiation brief.",
      inputSchema: z.object({
        contractId: z.string().uuid(),
        extraction: contractExtractionSchema,
      }),
      execute: async ({ contractId, extraction }) => {
        const updated = await applyExtraction(contractId, extraction);
        if (!updated) {
          return { ok: false, error: "Contract not found" };
        }
        return {
          ok: true,
          contractId: updated.id,
          status: updated.status,
          overallConfidence: updated.extraction?.overallConfidence,
          riskSeverity: updated.riskScorecard?.overallSeverity,
          riskScore: updated.riskScorecard?.score,
          triggeredFlags: updated.riskScorecard?.flags
            .filter((f) => f.triggered)
            .map((f) => f.id),
          renewalEvents: updated.renewalCalendar?.events.length ?? 0,
          gaps: updated.extraction?.gaps ?? [],
        };
      },
    }),

    getContractAnalysis: tool({
      description:
        "Retrieve stored extraction, risk scorecard, renewal calendar, and negotiation brief for a contract.",
      inputSchema: z.object({
        contractId: z.string().uuid(),
      }),
      execute: async ({ contractId }) => {
        const contract = await getContract(contractId);
        if (!contract) return { ok: false, error: "Contract not found" };
        return {
          ok: true,
          id: contract.id,
          title: contract.title,
          status: contract.status,
          extraction: contract.extraction,
          riskScorecard: contract.riskScorecard,
          renewalCalendar: contract.renewalCalendar,
          negotiationBrief: contract.negotiationBrief,
        };
      },
    }),

    recomputeContractArtifacts: tool({
      description:
        "Recompute risk scorecard, renewal calendar, and negotiation brief from the stored extraction (deterministic; no invention).",
      inputSchema: z.object({
        contractId: z.string().uuid(),
      }),
      execute: async ({ contractId }) => {
        const contract = await getContract(contractId);
        if (!contract) return { ok: false, error: "Contract not found" };
        if (!contract.extraction) {
          return {
            ok: false,
            error: "No extraction stored — run saveContractExtraction first",
          };
        }

        const riskScorecard = computeRiskScorecard(contract.extraction);
        const renewalCalendar = buildRenewalCalendar(contract.extraction);
        const negotiationBrief = generateNegotiationBrief(
          contract.extraction,
          riskScorecard,
          contract.title,
        );

        const updated = await updateContract(contractId, {
          riskScorecard,
          renewalCalendar,
          negotiationBrief,
          status: "briefed",
        });

        return {
          ok: true,
          contractId,
          riskSeverity: updated?.riskScorecard?.overallSeverity,
          renewalEvents: updated?.renewalCalendar?.events ?? [],
          briefTitle: updated?.negotiationBrief?.title,
        };
      },
    }),
  };
}

export function createNexusTools(domain: DomainId): ToolSet {
  const shared = createSharedTools(domain);
  if (domain === "contract") {
    return { ...shared, ...createContractTools() };
  }
  return shared;
}
