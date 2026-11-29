import { z } from "zod";

export const confidenceSchema = z.enum(["low", "medium", "high"]);

export const topicFocusSchema = z.enum([
  "general",
  "market",
  "competitive",
  "technical",
  "policy",
  "academic",
]);

export const citationStubSchema = z.object({
  id: z.string().min(1).describe("Stable citation id within this brief"),
  title: z
    .string()
    .nullable()
    .describe("Source title only if provided; null when missing — never invent"),
  locator: z
    .string()
    .nullable()
    .describe("URL, DOI, path, or locator only if provided; null when missing"),
  publisher: z
    .string()
    .nullable()
    .describe("Publisher / outlet only if provided; null when missing"),
  publishedDate: z
    .string()
    .nullable()
    .describe("Publication date only if provided; null when missing"),
  accessedDate: z
    .string()
    .nullable()
    .describe("Access date only if provided; null when missing"),
  excerpt: z
    .string()
    .nullable()
    .describe("Verbatim excerpt supporting use of this source; null if none"),
  missing: z
    .boolean()
    .describe("True when the intake does not provide a usable source stub"),
  confidence: confidenceSchema.nullable(),
});

export const researchBriefSchema = z.object({
  topicFocus: topicFocusSchema,
  question: z
    .string()
    .nullable()
    .describe("Primary research question if stated; else null"),
  scope: z
    .array(z.string())
    .describe("In-scope topics from intake only"),
  constraints: z
    .array(z.string())
    .describe("Constraints explicitly stated (deadlines, geography, etc.)"),
  knownFacts: z
    .array(z.string())
    .describe("Facts explicitly present in the intake — never invent"),
  openQuestions: z
    .array(z.string())
    .describe("Open questions from intake; empty when none"),
  overallConfidence: confidenceSchema,
  gaps: z
    .array(z.string())
    .describe(
      "Material missing facts or sources — never invent citations to fill gaps",
    ),
  notes: z
    .array(z.string())
    .describe("Observations and labeled assumptions"),
});

export const sourcedNoteSchema = z.object({
  id: z.string().min(1),
  claim: z.string().min(1),
  citationIds: z
    .array(z.string())
    .describe("Ids of citation stubs that support this claim; empty if unsourced"),
  evidenceExcerpt: z.string().nullable(),
  confidence: confidenceSchema.nullable(),
  isAnalysis: z
    .boolean()
    .describe("True for interpretive analysis notes; false for raw fact notes"),
});

export const researchPacketSchema = z.object({
  researchBrief: researchBriefSchema,
  citations: z
    .array(citationStubSchema)
    .describe(
      "Citation stubs only from intake — never invent titles, URLs, publishers, or dates",
    ),
  notes: z
    .array(sourcedNoteSchema)
    .describe(
      "Sourced notes / claims from intake; leave citationIds empty when unsourced",
    ),
});

export type ResearchBriefInput = z.infer<typeof researchBriefSchema>;
export type CitationStubInput = z.infer<typeof citationStubSchema>;
export type ResearchPacketInput = z.infer<typeof researchPacketSchema>;
