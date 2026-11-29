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

export type Memory = typeof memories.$inferSelect;
export type NewMemory = typeof memories.$inferInsert;
export type ContractRow = typeof contracts.$inferSelect;
export type NewContract = typeof contracts.$inferInsert;
export type ComplianceAssessmentRow = typeof complianceAssessments.$inferSelect;
export type NewComplianceAssessment =
  typeof complianceAssessments.$inferInsert;
