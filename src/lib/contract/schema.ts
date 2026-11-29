import { z } from "zod";

export const confidenceSchema = z.enum(["low", "medium", "high"]);

const stringFieldSchema = z.object({
  value: z.string().nullable(),
  evidence: z
    .string()
    .nullable()
    .describe("Verbatim quote or close paraphrase from the contract; null if missing"),
  confidence: confidenceSchema.nullable(),
  missing: z
    .boolean()
    .describe("True when the contract does not state this term — do not invent"),
  assumption: z.string().nullable().optional(),
});

const booleanOrStringFieldSchema = z.object({
  value: z.union([z.boolean(), z.string()]).nullable(),
  evidence: z.string().nullable(),
  confidence: confidenceSchema.nullable(),
  missing: z.boolean(),
  assumption: z.string().nullable().optional(),
});

const numberFieldSchema = z.object({
  value: z.number().nullable(),
  evidence: z.string().nullable(),
  confidence: confidenceSchema.nullable(),
  missing: z.boolean(),
  assumption: z.string().nullable().optional(),
});

export const contractExtractionSchema = z.object({
  parties: stringFieldSchema.describe("Contracting parties / legal names"),
  term: stringFieldSchema.describe("Initial term length or description"),
  effectiveDate: stringFieldSchema.describe("Effective / start date if stated"),
  endDate: stringFieldSchema.describe("Initial term end date if stated"),
  autoRenewal: booleanOrStringFieldSchema.describe(
    "Whether the contract auto-renews and on what cadence",
  ),
  noticePeriod: stringFieldSchema.describe(
    "Non-renewal / termination notice period as written",
  ),
  noticePeriodDays: numberFieldSchema.describe(
    "Notice period in days only when explicitly stated or clearly convertible; otherwise missing",
  ),
  pricing: stringFieldSchema.describe("Fees, rates, payment terms as written"),
  priceEscalators: stringFieldSchema.describe(
    "Any automatic price increases, CPI, uplift, or renewal price adjustments",
  ),
  liabilityCap: stringFieldSchema.describe(
    "Limitation of liability / caps; mark missing if uncapped or silent",
  ),
  indemnification: stringFieldSchema.describe("Indemnity obligations as written"),
  slas: stringFieldSchema.describe(
    "Service levels, uptime, credits, response times as written",
  ),
  terminationRights: stringFieldSchema.describe(
    "Termination for cause / convenience and related rights",
  ),
  terminationForConvenience: booleanOrStringFieldSchema.describe(
    "Whether termination for convenience (TFC) exists; missing if silent",
  ),
  dataTerms: stringFieldSchema.describe(
    "Data processing, privacy, security, ownership, or DPA terms",
  ),
  overallConfidence: confidenceSchema,
  gaps: z
    .array(z.string())
    .describe("List of commercially material terms not found in the source"),
  notes: z
    .array(z.string())
    .describe("Non-invented observations; label any assumptions explicitly"),
});

export type ContractExtractionInput = z.infer<typeof contractExtractionSchema>;

export function emptyField<T = string>(
  assumption?: string | null,
): {
  value: T | null;
  evidence: string | null;
  confidence: null;
  missing: true;
  assumption: string | null;
} {
  return {
    value: null,
    evidence: null,
    confidence: null,
    missing: true,
    assumption: assumption ?? null,
  };
}
