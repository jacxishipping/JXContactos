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
import { complianceMappingSchema, frameworkIdSchema } from "@/lib/compliance/schema";
import { computeGapReport } from "@/lib/compliance/gap";
import { buildControlStatusMatrix } from "@/lib/compliance/matrix";
import { buildEvidencePackageSummary } from "@/lib/compliance/package";
import { generateRemediationRoadmap } from "@/lib/compliance/roadmap";
import {
  createAssessment,
  getAssessment,
  listAssessments,
  updateAssessment,
} from "@/lib/compliance/store";
import { applyMapping } from "@/lib/compliance/analyze";
import { FRAMEWORK_LABELS, listFrameworkControls } from "@/lib/compliance/frameworks";
import {
  underwritingCaseDataSchema,
  productTypeSchema,
} from "@/lib/underwriting/schema";
import { computeRedFlags } from "@/lib/underwriting/redflags";
import { generateDecisionMemo } from "@/lib/underwriting/memo";
import { generateConditions } from "@/lib/underwriting/conditions";
import { buildComparativeAnalysis } from "@/lib/underwriting/comparative";
import {
  createCase,
  getCase,
  listCases,
  updateCase,
} from "@/lib/underwriting/store";
import { applyCaseData } from "@/lib/underwriting/analyze";
import {
  PRODUCT_TYPE_LABELS,
  listScoringCriteria,
} from "@/lib/underwriting/criteria";
import { issueBriefSchema, stackFocusSchema } from "@/lib/engineering/schema";
import { computeQualityReport } from "@/lib/engineering/quality";
import { buildArchitectureNotes } from "@/lib/engineering/architecture";
import { generateFixPlan } from "@/lib/engineering/fixplan";
import { generatePrDraft } from "@/lib/engineering/prdraft";
import {
  createBrief,
  getBrief,
  listBriefs,
  updateBrief,
} from "@/lib/engineering/store";
import { applyIssueBrief } from "@/lib/engineering/analyze";
import {
  STACK_FOCUS_LABELS,
  listStackHints,
} from "@/lib/engineering/stack";
import {
  researchPacketSchema,
  topicFocusSchema,
} from "@/lib/research/schema";
import { normalizeCitationStubs } from "@/lib/research/citations";
import { buildSourcedNotesPack } from "@/lib/research/notes";
import { computeQualityReport as computeResearchQualityReport } from "@/lib/research/quality";
import { buildSynthesis } from "@/lib/research/synthesis";
import {
  createResearchBrief,
  getResearchBrief,
  listResearchBriefs,
  updateResearchBrief,
} from "@/lib/research/store";
import { applyResearchPacket } from "@/lib/research/analyze";
import {
  TOPIC_FOCUS_LABELS,
  listTopicHints,
} from "@/lib/research/topics";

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

function createComplianceTools(): ToolSet {
  return {
    createComplianceAssessment: tool({
      description:
        "Create a compliance evidence assessment for a framework (soc2 default; iso27001, hipaa, gdpr supported). Does not invent evidence.",
      inputSchema: z.object({
        title: z.string().optional().describe("Optional assessment title"),
        framework: frameworkIdSchema.default("soc2"),
        notes: z
          .string()
          .optional()
          .describe("Optional evidence notes / intake context"),
      }),
      execute: async ({ title, framework, notes }) => {
        const assessment = await createAssessment({
          title:
            title?.trim() ||
            `${FRAMEWORK_LABELS[framework]} assessment`,
          framework,
          notes: notes ?? null,
        });
        await writeMemory({
          domain: "compliance",
          kind: "entity",
          content: `Created ${FRAMEWORK_LABELS[framework]} assessment "${assessment.title}" (${assessment.id})`,
          metadata: {
            assessmentId: assessment.id,
            framework: assessment.framework,
          },
        });
        return {
          ok: true,
          assessmentId: assessment.id,
          title: assessment.title,
          framework: assessment.framework,
          status: assessment.status,
          controlCatalogSize: listFrameworkControls(framework).length,
        };
      },
    }),

    listComplianceAssessments: tool({
      description: "List recent compliance assessments and analysis status.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ limit }) => {
        const rows = await listAssessments("default", limit);
        return {
          count: rows.length,
          assessments: rows.map((row) => ({
            id: row.id,
            title: row.title,
            framework: row.framework,
            status: row.status,
            gapSeverity: row.gapReport?.overallSeverity ?? null,
            createdAt: row.createdAt.toISOString(),
          })),
        };
      },
    }),

    listFrameworkControls: tool({
      description:
        "List control catalog entries for a framework (SOC 2 starter set; other frameworks are extensible stubs).",
      inputSchema: z.object({
        framework: frameworkIdSchema.default("soc2"),
      }),
      execute: async ({ framework }) => {
        const controls = listFrameworkControls(framework);
        return {
          framework,
          label: FRAMEWORK_LABELS[framework],
          count: controls.length,
          controls,
        };
      },
    }),

    saveComplianceMapping: tool({
      description:
        "Persist a grounded evidence-to-control mapping. Never invent evidence, dates, or OE results — leave fields null/empty when unknown. Then deterministically computes gap report, status matrix, evidence package, and remediation roadmap.",
      inputSchema: z.object({
        assessmentId: z.string().uuid(),
        mapping: complianceMappingSchema,
      }),
      execute: async ({ assessmentId, mapping }) => {
        const updated = await applyMapping(assessmentId, mapping);
        if (!updated) {
          return { ok: false, error: "Assessment not found" };
        }
        return {
          ok: true,
          assessmentId: updated.id,
          status: updated.status,
          overallConfidence: updated.mapping?.overallConfidence,
          gapSeverity: updated.gapReport?.overallSeverity,
          gapScore: updated.gapReport?.score,
          triggeredFlags: updated.gapReport?.flags
            .filter((f) => f.triggered)
            .map((f) => `${f.controlId}:${f.id}`),
          matrixSummary: updated.statusMatrix?.summary,
          packageReady: updated.evidencePackage?.readyCount,
          remediationItems: updated.remediationRoadmap?.items.length ?? 0,
          gaps: updated.mapping?.gaps ?? [],
        };
      },
    }),

    getComplianceAnalysis: tool({
      description:
        "Retrieve stored mapping, gap report, control status matrix, evidence package summary, and remediation roadmap.",
      inputSchema: z.object({
        assessmentId: z.string().uuid(),
      }),
      execute: async ({ assessmentId }) => {
        const assessment = await getAssessment(assessmentId);
        if (!assessment) return { ok: false, error: "Assessment not found" };
        return {
          ok: true,
          id: assessment.id,
          title: assessment.title,
          framework: assessment.framework,
          status: assessment.status,
          mapping: assessment.mapping,
          gapReport: assessment.gapReport,
          statusMatrix: assessment.statusMatrix,
          evidencePackage: assessment.evidencePackage,
          remediationRoadmap: assessment.remediationRoadmap,
        };
      },
    }),

    recomputeComplianceArtifacts: tool({
      description:
        "Recompute gap report, status matrix, evidence package, and remediation roadmap from the stored mapping (deterministic; no invention).",
      inputSchema: z.object({
        assessmentId: z.string().uuid(),
      }),
      execute: async ({ assessmentId }) => {
        const assessment = await getAssessment(assessmentId);
        if (!assessment) return { ok: false, error: "Assessment not found" };
        if (!assessment.mapping) {
          return {
            ok: false,
            error: "No mapping stored — run saveComplianceMapping first",
          };
        }

        const gapReport = computeGapReport(assessment.mapping);
        const statusMatrix = buildControlStatusMatrix(
          assessment.mapping,
          gapReport,
        );
        const evidencePackage = buildEvidencePackageSummary(
          assessment.mapping,
          assessment.title,
        );
        const remediationRoadmap = generateRemediationRoadmap(
          assessment.mapping,
          gapReport,
          assessment.title,
        );

        const updated = await updateAssessment(assessmentId, {
          gapReport,
          statusMatrix,
          evidencePackage,
          remediationRoadmap,
          status: "analyzed",
        });

        return {
          ok: true,
          assessmentId,
          gapSeverity: updated?.gapReport?.overallSeverity,
          matrixSummary: updated?.statusMatrix?.summary,
          packageReady: updated?.evidencePackage?.readyCount,
          remediationItems: updated?.remediationRoadmap?.items.length,
        };
      },
    }),
  };
}

function createUnderwritingTools(): ToolSet {
  return {
    createUnderwritingCase: tool({
      description:
        "Create an underwriting case for finance, insurance, credit, or equipment finance. Does not invent financials.",
      inputSchema: z.object({
        title: z.string().optional().describe("Optional case title"),
        productType: productTypeSchema.default("finance"),
        notes: z
          .string()
          .optional()
          .describe("Optional intake notes / submission context"),
      }),
      execute: async ({ title, productType, notes }) => {
        const record = await createCase({
          title:
            title?.trim() ||
            `${PRODUCT_TYPE_LABELS[productType]} case`,
          productType,
          notes: notes ?? null,
        });
        await writeMemory({
          domain: "underwriting",
          kind: "entity",
          content: `Created ${PRODUCT_TYPE_LABELS[productType]} case "${record.title}" (${record.id})`,
          metadata: {
            caseId: record.id,
            productType: record.productType,
          },
        });
        return {
          ok: true,
          caseId: record.id,
          title: record.title,
          productType: record.productType,
          status: record.status,
          scoringCatalogSize: listScoringCriteria(productType).length,
        };
      },
    }),

    listUnderwritingCases: tool({
      description: "List recent underwriting cases and decision status.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ limit }) => {
        const rows = await listCases("default", limit);
        return {
          count: rows.length,
          cases: rows.map((row) => ({
            id: row.id,
            title: row.title,
            productType: row.productType,
            status: row.status,
            recommendation: row.decisionMemo?.recommendation ?? null,
            riskRating: row.decisionMemo?.riskRating ?? null,
            createdAt: row.createdAt.toISOString(),
          })),
        };
      },
    }),

    listScoringCriteria: tool({
      description:
        "List scoring criteria catalog entries for a product type (finance, insurance, credit, equipment_finance).",
      inputSchema: z.object({
        productType: productTypeSchema.default("finance"),
      }),
      execute: async ({ productType }) => {
        const criteria = listScoringCriteria(productType);
        return {
          productType,
          label: PRODUCT_TYPE_LABELS[productType],
          count: criteria.length,
          criteria,
        };
      },
    }),

    saveUnderwritingCaseData: tool({
      description:
        "Persist grounded structured data points and scoring criteria. Never invent numbers — mark missing fields. Then deterministically computes red flags, decision memo, conditions, and comparative analysis.",
      inputSchema: z.object({
        caseId: z.string().uuid(),
        caseData: underwritingCaseDataSchema,
      }),
      execute: async ({ caseId, caseData }) => {
        const updated = await applyCaseData(caseId, caseData);
        if (!updated) {
          return { ok: false, error: "Case not found" };
        }
        return {
          ok: true,
          caseId: updated.id,
          status: updated.status,
          overallConfidence: updated.caseData?.overallConfidence,
          recommendation: updated.decisionMemo?.recommendation,
          riskRating: updated.decisionMemo?.riskRating,
          redFlagScore: updated.redFlags?.score,
          triggeredFlags: updated.redFlags?.flags
            .filter((f) => f.triggered)
            .map((f) => f.id),
          conditionsCount: updated.conditions?.items.length ?? 0,
          comparativeCount: updated.comparativeAnalysis?.items.length ?? 0,
          gaps: updated.caseData?.gaps ?? [],
        };
      },
    }),

    getUnderwritingAnalysis: tool({
      description:
        "Retrieve stored case data, red flags, decision memo, conditions, and comparative analysis.",
      inputSchema: z.object({
        caseId: z.string().uuid(),
      }),
      execute: async ({ caseId }) => {
        const record = await getCase(caseId);
        if (!record) return { ok: false, error: "Case not found" };
        return {
          ok: true,
          id: record.id,
          title: record.title,
          productType: record.productType,
          status: record.status,
          caseData: record.caseData,
          redFlags: record.redFlags,
          decisionMemo: record.decisionMemo,
          conditions: record.conditions,
          comparativeAnalysis: record.comparativeAnalysis,
        };
      },
    }),

    recomputeUnderwritingArtifacts: tool({
      description:
        "Recompute red flags, decision memo, conditions, and comparative analysis from stored case data (deterministic; no invention).",
      inputSchema: z.object({
        caseId: z.string().uuid(),
      }),
      execute: async ({ caseId }) => {
        const record = await getCase(caseId);
        if (!record) return { ok: false, error: "Case not found" };
        if (!record.caseData) {
          return {
            ok: false,
            error: "No case data stored — run saveUnderwritingCaseData first",
          };
        }

        const redFlags = computeRedFlags(record.caseData);
        const decisionMemo = generateDecisionMemo(
          record.caseData,
          redFlags,
          record.title,
        );
        const conditions = generateConditions(
          record.caseData,
          redFlags,
          decisionMemo,
          record.title,
        );
        const comparativeAnalysis = buildComparativeAnalysis(
          record.caseData,
          record.title,
        );

        const updated = await updateCase(caseId, {
          redFlags,
          decisionMemo,
          conditions,
          comparativeAnalysis,
          status: "pending_decision",
        });

        return {
          ok: true,
          caseId,
          recommendation: updated?.decisionMemo?.recommendation,
          riskRating: updated?.decisionMemo?.riskRating,
          triggeredFlags: updated?.redFlags?.flags
            .filter((f) => f.triggered)
            .map((f) => f.id),
          conditionsCount: updated?.conditions?.items.length,
        };
      },
    }),
  };
}

function createEngineeringTools(): ToolSet {
  return {
    createEngineeringBrief: tool({
      description:
        "Create an engineering issue/debug brief for Next.js, Vercel, React, TypeScript, AI SDK, database, or general stack. Does not invent framework behavior.",
      inputSchema: z.object({
        title: z.string().optional().describe("Optional brief title"),
        stackFocus: stackFocusSchema.default("nextjs"),
        notes: z
          .string()
          .optional()
          .describe("Optional intake notes / error context"),
      }),
      execute: async ({ title, stackFocus, notes }) => {
        const record = await createBrief({
          title:
            title?.trim() ||
            `${STACK_FOCUS_LABELS[stackFocus]} brief`,
          stackFocus,
          notes: notes ?? null,
        });
        await writeMemory({
          domain: "engineering",
          kind: "entity",
          content: `Created ${STACK_FOCUS_LABELS[stackFocus]} engineering brief "${record.title}" (${record.id})`,
          metadata: {
            briefId: record.id,
            stackFocus: record.stackFocus,
          },
        });
        return {
          ok: true,
          briefId: record.id,
          title: record.title,
          stackFocus: record.stackFocus,
          status: record.status,
          stackHintCount: listStackHints(stackFocus).length,
        };
      },
    }),

    listEngineeringBriefs: tool({
      description: "List recent engineering briefs and analysis status.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ limit }) => {
        const rows = await listBriefs("default", limit);
        return {
          count: rows.length,
          briefs: rows.map((row) => ({
            id: row.id,
            title: row.title,
            stackFocus: row.stackFocus,
            status: row.status,
            qualitySeverity: row.qualityReport?.overallSeverity ?? null,
            prTitle: row.prDraft?.title ?? null,
            createdAt: row.createdAt.toISOString(),
          })),
        };
      },
    }),

    listEngineeringStackHints: tool({
      description:
        "List stack hint catalog entries for a focus area (nextjs, vercel, react, typescript, ai_sdk, database, general).",
      inputSchema: z.object({
        stackFocus: stackFocusSchema.default("nextjs"),
      }),
      execute: async ({ stackFocus }) => {
        const hints = listStackHints(stackFocus);
        return {
          stackFocus,
          label: STACK_FOCUS_LABELS[stackFocus],
          count: hints.length,
          hints,
        };
      },
    }),

    saveEngineeringIssueBrief: tool({
      description:
        "Persist a grounded issue/debug brief. Never invent undocumented framework behavior, file paths, versions, or repro steps — mark gaps. Then deterministically computes architecture notes, quality flags, fix plan, and PR draft.",
      inputSchema: z.object({
        briefId: z.string().uuid(),
        issueBrief: issueBriefSchema,
      }),
      execute: async ({ briefId, issueBrief }) => {
        const updated = await applyIssueBrief(briefId, issueBrief);
        if (!updated) {
          return { ok: false, error: "Brief not found" };
        }
        return {
          ok: true,
          briefId: updated.id,
          status: updated.status,
          overallConfidence: updated.issueBrief?.overallConfidence,
          qualitySeverity: updated.qualityReport?.overallSeverity,
          qualityScore: updated.qualityReport?.score,
          triggeredFlags: updated.qualityReport?.flags
            .filter((f) => f.triggered)
            .map((f) => f.id),
          fixSteps: updated.fixPlan?.steps.length ?? 0,
          prTitle: updated.prDraft?.title ?? null,
          gaps: updated.issueBrief?.gaps ?? [],
        };
      },
    }),

    getEngineeringAnalysis: tool({
      description:
        "Retrieve stored issue brief, architecture notes, quality flags, fix plan, and PR draft.",
      inputSchema: z.object({
        briefId: z.string().uuid(),
      }),
      execute: async ({ briefId }) => {
        const record = await getBrief(briefId);
        if (!record) return { ok: false, error: "Brief not found" };
        return {
          ok: true,
          id: record.id,
          title: record.title,
          stackFocus: record.stackFocus,
          status: record.status,
          issueBrief: record.issueBrief,
          architectureNotes: record.architectureNotes,
          qualityReport: record.qualityReport,
          fixPlan: record.fixPlan,
          prDraft: record.prDraft,
        };
      },
    }),

    recomputeEngineeringArtifacts: tool({
      description:
        "Recompute architecture notes, quality flags, fix plan, and PR draft from the stored issue brief (deterministic; no invention).",
      inputSchema: z.object({
        briefId: z.string().uuid(),
      }),
      execute: async ({ briefId }) => {
        const record = await getBrief(briefId);
        if (!record) return { ok: false, error: "Brief not found" };
        if (!record.issueBrief) {
          return {
            ok: false,
            error: "No issue brief stored — run saveEngineeringIssueBrief first",
          };
        }

        const architectureNotes = buildArchitectureNotes(
          record.issueBrief,
          record.title,
        );
        const qualitySeed = computeQualityReport(record.issueBrief, null);
        const fixPlan = generateFixPlan(
          record.issueBrief,
          architectureNotes,
          qualitySeed,
          record.title,
        );
        const qualityReport = computeQualityReport(
          record.issueBrief,
          fixPlan,
        );
        const prDraft = generatePrDraft(
          record.issueBrief,
          architectureNotes,
          fixPlan,
          record.title,
        );

        const updated = await updateBrief(briefId, {
          architectureNotes,
          qualityReport,
          fixPlan,
          prDraft,
          status: "pending_approval",
        });

        return {
          ok: true,
          briefId,
          qualitySeverity: updated?.qualityReport?.overallSeverity,
          triggeredFlags: updated?.qualityReport?.flags
            .filter((f) => f.triggered)
            .map((f) => f.id),
          fixSteps: updated?.fixPlan?.steps.length,
          prTitle: updated?.prDraft?.title,
        };
      },
    }),
  };
}

function createResearchTools(): ToolSet {
  return {
    createResearchBrief: tool({
      description:
        "Create a general research brief for market, competitive, technical, policy, academic, or general analysis. Does not invent sources.",
      inputSchema: z.object({
        title: z.string().optional().describe("Optional brief title"),
        topicFocus: topicFocusSchema.default("general"),
        notes: z
          .string()
          .optional()
          .describe("Optional intake notes / source excerpts"),
      }),
      execute: async ({ title, topicFocus, notes }) => {
        const record = await createResearchBrief({
          title:
            title?.trim() ||
            `${TOPIC_FOCUS_LABELS[topicFocus]} brief`,
          topicFocus,
          notes: notes ?? null,
        });
        await writeMemory({
          domain: "research",
          kind: "entity",
          content: `Created ${TOPIC_FOCUS_LABELS[topicFocus]} research brief "${record.title}" (${record.id})`,
          metadata: {
            briefId: record.id,
            topicFocus: record.topicFocus,
          },
        });
        return {
          ok: true,
          briefId: record.id,
          title: record.title,
          topicFocus: record.topicFocus,
          status: record.status,
          topicHintCount: listTopicHints(topicFocus).length,
        };
      },
    }),

    listResearchBriefs: tool({
      description: "List recent research briefs and analysis status.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ limit }) => {
        const rows = await listResearchBriefs("default", limit);
        return {
          count: rows.length,
          briefs: rows.map((row) => ({
            id: row.id,
            title: row.title,
            topicFocus: row.topicFocus,
            status: row.status,
            qualitySeverity: row.qualityReport?.overallSeverity ?? null,
            citationCount: row.citations?.length ?? null,
            createdAt: row.createdAt.toISOString(),
          })),
        };
      },
    }),

    listResearchTopicHints: tool({
      description:
        "List topic hint catalog entries for a focus area (general, market, competitive, technical, policy, academic).",
      inputSchema: z.object({
        topicFocus: topicFocusSchema.default("general"),
      }),
      execute: async ({ topicFocus }) => {
        const hints = listTopicHints(topicFocus);
        return {
          topicFocus,
          label: TOPIC_FOCUS_LABELS[topicFocus],
          count: hints.length,
          hints,
        };
      },
    }),

    saveResearchPacket: tool({
      description:
        "Persist a grounded research brief, citation stubs, and sourced notes. Never invent sources, titles, URLs, DOIs, or publishers — mark gaps. Then deterministically computes sourced-notes pack, quality flags, and synthesis with analysis vs recommendations separated.",
      inputSchema: researchPacketSchema.extend({
        briefId: z.string().uuid(),
      }),
      execute: async ({ briefId, researchBrief, citations, notes }) => {
        const updated = await applyResearchPacket(briefId, {
          researchBrief,
          citations,
          notes,
        });
        if (!updated) {
          return { ok: false, error: "Brief not found" };
        }
        return {
          ok: true,
          briefId: updated.id,
          status: updated.status,
          overallConfidence: updated.researchBrief?.overallConfidence,
          citationCount: updated.citations?.length ?? 0,
          qualitySeverity: updated.qualityReport?.overallSeverity,
          qualityScore: updated.qualityReport?.score,
          triggeredFlags: updated.qualityReport?.flags
            .filter((f) => f.triggered)
            .map((f) => f.id),
          findingCount: updated.synthesis?.analysis.findings.length ?? 0,
          recommendationCount:
            updated.synthesis?.recommendations.items.length ?? 0,
          gaps: updated.researchBrief?.gaps ?? [],
        };
      },
    }),

    getResearchAnalysis: tool({
      description:
        "Retrieve stored research brief, citations, sourced notes, synthesis, and quality flags.",
      inputSchema: z.object({
        briefId: z.string().uuid(),
      }),
      execute: async ({ briefId }) => {
        const record = await getResearchBrief(briefId);
        if (!record) return { ok: false, error: "Brief not found" };
        return {
          ok: true,
          id: record.id,
          title: record.title,
          topicFocus: record.topicFocus,
          status: record.status,
          researchBrief: record.researchBrief,
          citations: record.citations,
          sourcedNotes: record.sourcedNotes,
          synthesis: record.synthesis,
          qualityReport: record.qualityReport,
        };
      },
    }),

    recomputeResearchArtifacts: tool({
      description:
        "Recompute sourced notes, quality flags, and synthesis from the stored research brief + citations + notes (deterministic; no invented sources). Synthesis keeps analysis and recommendations separate.",
      inputSchema: z.object({
        briefId: z.string().uuid(),
      }),
      execute: async ({ briefId }) => {
        const record = await getResearchBrief(briefId);
        if (!record) return { ok: false, error: "Brief not found" };
        if (!record.researchBrief || !record.citations) {
          return {
            ok: false,
            error:
              "No research packet stored — run saveResearchPacket first",
          };
        }

        const notes =
          record.sourcedNotes?.notes ??
          [];
        const citations = normalizeCitationStubs(record.citations);
        const sourcedNotes = buildSourcedNotesPack(
          notes,
          citations,
          record.researchBrief,
        );
        const qualitySeed = computeResearchQualityReport(
          record.researchBrief,
          citations,
          sourcedNotes,
          null,
        );
        const synthesis = buildSynthesis(
          record.researchBrief,
          citations,
          sourcedNotes,
          qualitySeed,
          record.title,
        );
        const qualityReport = computeResearchQualityReport(
          record.researchBrief,
          citations,
          sourcedNotes,
          synthesis,
        );

        const updated = await updateResearchBrief(briefId, {
          citations,
          sourcedNotes,
          synthesis,
          qualityReport,
          status: "pending_approval",
        });

        return {
          ok: true,
          briefId,
          qualitySeverity: updated?.qualityReport?.overallSeverity,
          triggeredFlags: updated?.qualityReport?.flags
            .filter((f) => f.triggered)
            .map((f) => f.id),
          findingCount: updated?.synthesis?.analysis.findings.length,
          recommendationCount:
            updated?.synthesis?.recommendations.items.length,
          recommendationsRequireApproval:
            updated?.synthesis?.recommendations.requiresHumanApproval,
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
  if (domain === "compliance") {
    return { ...shared, ...createComplianceTools() };
  }
  if (domain === "underwriting") {
    return { ...shared, ...createUnderwritingTools() };
  }
  if (domain === "engineering") {
    return { ...shared, ...createEngineeringTools() };
  }
  if (domain === "research") {
    return { ...shared, ...createResearchTools() };
  }
  return shared;
}
