import { z } from "zod";

export const confidenceSchema = z.enum(["low", "medium", "high"]);

export const frameworkIdSchema = z.enum([
  "soc2",
  "iso27001",
  "hipaa",
  "gdpr",
]);

export const evidenceKindSchema = z.enum([
  "policy",
  "procedure",
  "log",
  "screenshot",
  "config",
  "interview",
  "population",
  "other",
]);

export const operatingEffectivenessSchema = z
  .enum(["tested", "not_tested", "failed"])
  .nullable();

export const evidenceItemSchema = z.object({
  id: z
    .string()
    .min(1)
    .describe("Stable evidence id within this assessment (uuid or slug)"),
  title: z.string().min(1).describe("Short evidence title"),
  description: z
    .string()
    .nullable()
    .describe("Description only from provided materials — never invent"),
  kind: evidenceKindSchema,
  collectedAt: z
    .string()
    .nullable()
    .describe(
      "ISO date YYYY-MM-DD when collected; null if unknown — do not invent dates",
    ),
  populationComplete: z
    .boolean()
    .nullable()
    .describe(
      "True/false only when population testing is stated; otherwise null",
    ),
  operatingEffectiveness: operatingEffectivenessSchema.describe(
    "tested / not_tested / failed only with support; otherwise null",
  ),
  sourceNote: z
    .string()
    .nullable()
    .describe("Verbatim or near-verbatim support; null if none"),
  confidence: confidenceSchema.nullable(),
});

export const controlEvidenceMappingSchema = z.object({
  controlId: z
    .string()
    .describe("Control id from the selected framework catalog"),
  controlLabel: z.string().describe("Human-readable control label"),
  evidence: z
    .array(evidenceItemSchema)
    .describe("Evidence mapped to this control; empty if none provided"),
  designNotes: z
    .string()
    .nullable()
    .describe("Design notes grounded in provided materials only"),
  notes: z
    .array(z.string())
    .describe("Non-invented observations; label assumptions explicitly"),
  confidence: confidenceSchema,
});

export const complianceMappingSchema = z.object({
  framework: frameworkIdSchema,
  controls: z
    .array(controlEvidenceMappingSchema)
    .describe("Mapped controls with evidence — omit inventing evidence"),
  overallConfidence: confidenceSchema,
  gaps: z
    .array(z.string())
    .describe(
      "Material missing evidence, unmapped controls, or incomplete testing — never invent filler evidence",
    ),
  notes: z
    .array(z.string())
    .describe("Observations and labeled assumptions"),
});

export type ComplianceMappingInput = z.infer<typeof complianceMappingSchema>;
