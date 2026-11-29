import { z } from "zod";

export const confidenceSchema = z.enum(["low", "medium", "high"]);

export const stackFocusSchema = z.enum([
  "nextjs",
  "vercel",
  "react",
  "typescript",
  "ai_sdk",
  "database",
  "general",
]);

export const environmentFactSchema = z.object({
  id: z.string().min(1).describe("Stable id within this brief"),
  key: z
    .string()
    .min(1)
    .describe("Fact key e.g. next_version, runtime, node, deploy_target"),
  value: z
    .string()
    .nullable()
    .describe("Value only from intake; null when missing — never invent"),
  missing: z
    .boolean()
    .describe("True when the source does not provide this fact"),
  evidence: z
    .string()
    .nullable()
    .describe("Verbatim or near-verbatim support; null if none"),
  confidence: confidenceSchema.nullable(),
});

export const issueBriefSchema = z.object({
  stackFocus: stackFocusSchema,
  summary: z
    .string()
    .nullable()
    .describe("One-line issue summary if stated; else null"),
  symptoms: z
    .array(z.string())
    .describe("Observed symptoms from the intake only"),
  reproductionSteps: z
    .array(z.string())
    .describe("Repro steps only if provided; empty when unknown — never invent"),
  expectedBehavior: z
    .string()
    .nullable()
    .describe("Expected behavior if stated; else null"),
  actualBehavior: z
    .string()
    .nullable()
    .describe("Actual behavior if stated; else null"),
  environment: z
    .array(environmentFactSchema)
    .describe("Environment facts from intake only"),
  constraints: z
    .array(z.string())
    .describe("Constraints explicitly stated (deadlines, no breaking changes, etc.)"),
  relevantFiles: z
    .array(z.string())
    .describe(
      "File/module paths only if named in the intake — never invent repo layout",
    ),
  overallConfidence: confidenceSchema,
  gaps: z
    .array(z.string())
    .describe(
      "Material missing facts — never invent undocumented framework behavior",
    ),
  notes: z
    .array(z.string())
    .describe("Observations and labeled assumptions"),
});

export type IssueBriefInput = z.infer<typeof issueBriefSchema>;
