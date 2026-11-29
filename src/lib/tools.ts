import { tool, type ToolSet } from "ai";
import { z } from "zod";
import type { DomainId } from "@/lib/domains";
import { listMemories, writeMemory } from "@/lib/db/memories";

export function createNexusTools(domain: DomainId): ToolSet {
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
        "Propose a high-stakes action that requires human Approve / Modify / Reject before execution. Use for renewals, remediations, underwriting decisions, deployments, or irreversible steps.",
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
