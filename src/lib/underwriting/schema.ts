import { z } from "zod";

export const confidenceSchema = z.enum(["low", "medium", "high"]);

export const productTypeSchema = z.enum([
  "finance",
  "insurance",
  "credit",
  "equipment_finance",
]);

export const dataPointSchema = z.object({
  id: z
    .string()
    .min(1)
    .describe("Stable data-point id within this case (uuid or slug)"),
  key: z
    .string()
    .min(1)
    .describe(
      "Metric key e.g. revenue, dscr, ltv, concentration_pct, loss_ratio",
    ),
  label: z.string().min(1).describe("Human-readable label"),
  value: z
    .union([z.string(), z.number()])
    .nullable()
    .describe(
      "Value only from submitted materials; null when missing — never invent",
    ),
  unit: z
    .string()
    .nullable()
    .describe("Unit if stated (USD, %, months); otherwise null"),
  missing: z
    .boolean()
    .describe("True when the source does not provide this point"),
  evidence: z
    .string()
    .nullable()
    .describe("Verbatim or near-verbatim support; null if none"),
  confidence: confidenceSchema.nullable(),
  threshold: z
    .union([z.string(), z.number()])
    .nullable()
    .describe(
      "Policy/guideline threshold only if stated in the source; otherwise null — never invent market norms",
    ),
  policyException: z
    .boolean()
    .describe(
      "True only when the submission explicitly notes a policy exception",
    ),
});

export const scoringCriterionSchema = z.object({
  id: z.string().min(1).describe("Criterion id from the product catalog"),
  label: z.string().min(1),
  weight: z.number().min(0).describe("Relative weight; use catalog defaults"),
  score: z
    .number()
    .nullable()
    .describe(
      "0–maxScore only when grounded in submitted data points; null if insufficient — never invent",
    ),
  maxScore: z.number().positive().describe("Usually 10"),
  rationale: z
    .string()
    .describe("Why this score (or why unscored); cite submitted facts only"),
  groundedIn: z
    .array(z.string())
    .describe("Data-point keys used; empty when unscored"),
});

export const underwritingCaseDataSchema = z.object({
  productType: productTypeSchema,
  applicantName: z
    .string()
    .nullable()
    .describe("Applicant / insured / borrower name if stated; else null"),
  requestedAmount: z
    .number()
    .nullable()
    .describe("Requested amount if stated; else null — never invent"),
  currency: z
    .string()
    .nullable()
    .describe("Currency code if stated (e.g. USD); else null"),
  dataPoints: z
    .array(dataPointSchema)
    .describe("Structured data points from the submission only"),
  scoringCriteria: z
    .array(scoringCriterionSchema)
    .describe(
      "Scores only when grounded; leave score=null for missing inputs",
    ),
  overallConfidence: confidenceSchema,
  gaps: z
    .array(z.string())
    .describe(
      "Material missing points or unscored criteria — never invent filler numbers",
    ),
  notes: z
    .array(z.string())
    .describe("Observations and labeled assumptions"),
});

export type UnderwritingCaseDataInput = z.infer<
  typeof underwritingCaseDataSchema
>;
