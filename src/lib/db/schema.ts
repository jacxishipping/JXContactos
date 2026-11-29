import {
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type {
  ContractExtraction,
  NegotiationBrief,
  RenewalCalendar,
  RiskScorecard,
} from "@/lib/contract/types";
import type {
  ComplianceMapping,
  ControlStatusMatrix,
  EvidencePackageSummary,
  GapReport,
  RemediationRoadmap,
} from "@/lib/compliance/types";
import type {
  ComparativeAnalysis,
  ConditionsList,
  DecisionMemo,
  RedFlagReport,
  UnderwritingCaseData,
} from "@/lib/underwriting/types";
import type {
  ArchitectureNotes,
  EngQualityReport,
  FixPlan,
  IssueBrief,
  PrDraft,
} from "@/lib/engineering/types";
import type {
  CitationStub,
  ResearchBrief,
  ResearchQualityReport,
  ResearchSynthesis,
  SourcedNotesPack,
} from "@/lib/research/types";

export const memories = pgTable("memories", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 128 }).notNull().default("default"),
  domain: varchar("domain", { length: 64 }).notNull(),
  kind: varchar("kind", { length: 64 }).notNull().default("note"),
  content: text("content").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const contracts = pgTable("contracts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 128 }).notNull().default("default"),
  title: varchar("title", { length: 512 }).notNull(),
  sourceText: text("source_text").notNull(),
  sourceKind: varchar("source_kind", { length: 32 }).notNull().default("paste"),
  fileName: varchar("file_name", { length: 512 }),
  extraction: jsonb("extraction").$type<ContractExtraction | null>(),
  riskScorecard: jsonb("risk_scorecard").$type<RiskScorecard | null>(),
  renewalCalendar: jsonb("renewal_calendar").$type<RenewalCalendar | null>(),
  negotiationBrief: jsonb("negotiation_brief").$type<NegotiationBrief | null>(),
  status: varchar("status", { length: 32 }).notNull().default("ingested"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const complianceAssessments = pgTable("compliance_assessments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 128 }).notNull().default("default"),
  title: varchar("title", { length: 512 }).notNull(),
  framework: varchar("framework", { length: 32 }).notNull().default("soc2"),
  notes: text("notes"),
  mapping: jsonb("mapping").$type<ComplianceMapping | null>(),
  gapReport: jsonb("gap_report").$type<GapReport | null>(),
  statusMatrix: jsonb("status_matrix").$type<ControlStatusMatrix | null>(),
  evidencePackage: jsonb("evidence_package").$type<
    EvidencePackageSummary | null
  >(),
  remediationRoadmap: jsonb("remediation_roadmap").$type<
    RemediationRoadmap | null
  >(),
  status: varchar("status", { length: 32 }).notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const underwritingCases = pgTable("underwriting_cases", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 128 }).notNull().default("default"),
  title: varchar("title", { length: 512 }).notNull(),
  productType: varchar("product_type", { length: 64 })
    .notNull()
    .default("finance"),
  notes: text("notes"),
  caseData: jsonb("case_data").$type<UnderwritingCaseData | null>(),
  redFlags: jsonb("red_flags").$type<RedFlagReport | null>(),
  decisionMemo: jsonb("decision_memo").$type<DecisionMemo | null>(),
  conditions: jsonb("conditions").$type<ConditionsList | null>(),
  comparativeAnalysis: jsonb("comparative_analysis").$type<
    ComparativeAnalysis | null
  >(),
  status: varchar("status", { length: 32 }).notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Memory = typeof memories.$inferSelect;
export type NewMemory = typeof memories.$inferInsert;
export type ContractRow = typeof contracts.$inferSelect;
export type NewContract = typeof contracts.$inferInsert;
export type ComplianceAssessmentRow = typeof complianceAssessments.$inferSelect;
export type NewComplianceAssessment =
  typeof complianceAssessments.$inferInsert;
export type UnderwritingCaseRow = typeof underwritingCases.$inferSelect;
export type NewUnderwritingCase = typeof underwritingCases.$inferInsert;

export const engineeringBriefs = pgTable("engineering_briefs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 128 }).notNull().default("default"),
  title: varchar("title", { length: 512 }).notNull(),
  stackFocus: varchar("stack_focus", { length: 64 })
    .notNull()
    .default("general"),
  notes: text("notes"),
  issueBrief: jsonb("issue_brief").$type<IssueBrief | null>(),
  architectureNotes: jsonb("architecture_notes").$type<
    ArchitectureNotes | null
  >(),
  fixPlan: jsonb("fix_plan").$type<FixPlan | null>(),
  prDraft: jsonb("pr_draft").$type<PrDraft | null>(),
  qualityReport: jsonb("quality_report").$type<EngQualityReport | null>(),
  status: varchar("status", { length: 32 }).notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type EngineeringBriefRow = typeof engineeringBriefs.$inferSelect;
export type NewEngineeringBrief = typeof engineeringBriefs.$inferInsert;

export const researchBriefs = pgTable("research_briefs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 128 }).notNull().default("default"),
  title: varchar("title", { length: 512 }).notNull(),
  topicFocus: varchar("topic_focus", { length: 64 })
    .notNull()
    .default("general"),
  notes: text("notes"),
  researchBrief: jsonb("research_brief").$type<ResearchBrief | null>(),
  citations: jsonb("citations").$type<CitationStub[] | null>(),
  sourcedNotes: jsonb("sourced_notes").$type<SourcedNotesPack | null>(),
  synthesis: jsonb("synthesis").$type<ResearchSynthesis | null>(),
  qualityReport: jsonb("quality_report").$type<ResearchQualityReport | null>(),
  status: varchar("status", { length: 32 }).notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type ResearchBriefRow = typeof researchBriefs.$inferSelect;
export type NewResearchBrief = typeof researchBriefs.$inferInsert;
