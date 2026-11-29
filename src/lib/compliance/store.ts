import { desc, eq, and } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import {
  complianceAssessments,
  type ComplianceAssessmentRow,
  type NewComplianceAssessment,
} from "@/lib/db/schema";
import type {
  ComplianceMapping,
  ComplianceRecord,
  ControlStatusMatrix,
  EvidencePackageSummary,
  FrameworkId,
  GapReport,
  RemediationRoadmap,
} from "@/lib/compliance/types";

const localStore = new Map<string, ComplianceRecord>();

function toRecord(row: ComplianceAssessmentRow): ComplianceRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    framework: (row.framework as FrameworkId) ?? "soc2",
    notes: row.notes,
    mapping: (row.mapping as ComplianceMapping | null) ?? null,
    gapReport: (row.gapReport as GapReport | null) ?? null,
    statusMatrix: (row.statusMatrix as ControlStatusMatrix | null) ?? null,
    evidencePackage:
      (row.evidencePackage as EvidencePackageSummary | null) ?? null,
    remediationRoadmap:
      (row.remediationRoadmap as RemediationRoadmap | null) ?? null,
    status: (row.status as ComplianceRecord["status"]) ?? "draft",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function compliancePersistence(): "postgres" | "in-memory" {
  return hasDatabase() ? "postgres" : "in-memory";
}

export async function listAssessments(
  userId = "default",
  limit = 20,
): Promise<ComplianceRecord[]> {
  if (!hasDatabase()) {
    return [...localStore.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(complianceAssessments)
    .where(eq(complianceAssessments.userId, userId))
    .orderBy(desc(complianceAssessments.createdAt))
    .limit(limit);

  return rows.map(toRecord);
}

export async function getAssessment(
  id: string,
  userId = "default",
): Promise<ComplianceRecord | null> {
  if (!hasDatabase()) {
    const row = localStore.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(complianceAssessments)
    .where(
      and(
        eq(complianceAssessments.id, id),
        eq(complianceAssessments.userId, userId),
      ),
    )
    .limit(1);

  return rows[0] ? toRecord(rows[0]) : null;
}

export async function createAssessment(input: {
  title: string;
  framework: FrameworkId;
  notes?: string | null;
  userId?: string;
}): Promise<ComplianceRecord> {
  const userId = input.userId ?? "default";
  const now = new Date();
  const title =
    input.title.trim() ||
    `Compliance ${input.framework.toUpperCase()} ${now.toISOString().slice(0, 10)}`;

  if (!hasDatabase()) {
    const record: ComplianceRecord = {
      id: crypto.randomUUID(),
      userId,
      title,
      framework: input.framework,
      notes: input.notes ?? null,
      mapping: null,
      gapReport: null,
      statusMatrix: null,
      evidencePackage: null,
      remediationRoadmap: null,
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    localStore.set(record.id, record);
    return record;
  }

  const db = getDb();
  const values: NewComplianceAssessment = {
    userId,
    title,
    framework: input.framework,
    notes: input.notes ?? null,
    status: "draft",
  };

  const [row] = await db
    .insert(complianceAssessments)
    .values(values)
    .returning();
  return toRecord(row);
}

export async function updateAssessment(
  id: string,
  patch: Partial<{
    title: string;
    notes: string | null;
    mapping: ComplianceMapping | null;
    gapReport: GapReport | null;
    statusMatrix: ControlStatusMatrix | null;
    evidencePackage: EvidencePackageSummary | null;
    remediationRoadmap: RemediationRoadmap | null;
    status: ComplianceRecord["status"];
  }>,
  userId = "default",
): Promise<ComplianceRecord | null> {
  const existing = await getAssessment(id, userId);
  if (!existing) return null;

  const next: ComplianceRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date(),
  };

  if (!hasDatabase()) {
    localStore.set(id, next);
    return next;
  }

  const db = getDb();
  const [row] = await db
    .update(complianceAssessments)
    .set({
      title: next.title,
      notes: next.notes,
      mapping: next.mapping,
      gapReport: next.gapReport,
      statusMatrix: next.statusMatrix,
      evidencePackage: next.evidencePackage,
      remediationRoadmap: next.remediationRoadmap,
      status: next.status,
      updatedAt: next.updatedAt,
    })
    .where(
      and(
        eq(complianceAssessments.id, id),
        eq(complianceAssessments.userId, userId),
      ),
    )
    .returning();

  return row ? toRecord(row) : null;
}

/** Compact summary for User Context injection. */
export function summarizeAssessmentForContext(
  assessment: ComplianceRecord,
): string {
  const parts = [
    `Assessment "${assessment.title}" (${assessment.id}) framework=${assessment.framework} status=${assessment.status}`,
  ];

  if (assessment.statusMatrix) {
    const s = assessment.statusMatrix.summary;
    parts.push(
      `matrix=satisfied:${s.satisfied}/partial:${s.partial}/gap:${s.gap}/unmapped:${s.unmapped}`,
    );
  }

  if (assessment.gapReport) {
    const triggered = assessment.gapReport.flags
      .filter((f) => f.triggered)
      .map((f) => `${f.controlId}:${f.id}`);
    parts.push(
      `gaps=${assessment.gapReport.overallSeverity}/${assessment.gapReport.score} flags=[${triggered.slice(0, 8).join(",")}]`,
    );
  }

  if (assessment.evidencePackage) {
    parts.push(
      `package=ready:${assessment.evidencePackage.readyCount}/blocked:${assessment.evidencePackage.blockedCount}/stale:${assessment.evidencePackage.staleCount}`,
    );
  }

  if (assessment.remediationRoadmap) {
    parts.push(
      `remediationItems=${assessment.remediationRoadmap.items.length}`,
    );
  }

  return parts.join(" | ");
}
