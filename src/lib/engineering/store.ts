import { desc, eq, and } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import {
  engineeringBriefs,
  type EngineeringBriefRow,
  type NewEngineeringBrief,
} from "@/lib/db/schema";
import type {
  ArchitectureNotes,
  EngQualityReport,
  FixPlan,
  IssueBrief,
  PrDraft,
  StackFocus,
  EngineeringRecord,
} from "@/lib/engineering/types";

const localStore = new Map<string, EngineeringRecord>();

function toRecord(row: EngineeringBriefRow): EngineeringRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    stackFocus: (row.stackFocus as StackFocus) ?? "general",
    notes: row.notes,
    issueBrief: (row.issueBrief as IssueBrief | null) ?? null,
    architectureNotes:
      (row.architectureNotes as ArchitectureNotes | null) ?? null,
    fixPlan: (row.fixPlan as FixPlan | null) ?? null,
    prDraft: (row.prDraft as PrDraft | null) ?? null,
    qualityReport: (row.qualityReport as EngQualityReport | null) ?? null,
    status: (row.status as EngineeringRecord["status"]) ?? "draft",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function engineeringPersistence(): "postgres" | "in-memory" {
  return hasDatabase() ? "postgres" : "in-memory";
}

export async function listBriefs(
  userId = "default",
  limit = 20,
): Promise<EngineeringRecord[]> {
  if (!hasDatabase()) {
    return [...localStore.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(engineeringBriefs)
    .where(eq(engineeringBriefs.userId, userId))
    .orderBy(desc(engineeringBriefs.createdAt))
    .limit(limit);

  return rows.map(toRecord);
}

export async function getBrief(
  id: string,
  userId = "default",
): Promise<EngineeringRecord | null> {
  if (!hasDatabase()) {
    const row = localStore.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(engineeringBriefs)
    .where(
      and(
        eq(engineeringBriefs.id, id),
        eq(engineeringBriefs.userId, userId),
      ),
    )
    .limit(1);

  return rows[0] ? toRecord(rows[0]) : null;
}

export async function createBrief(input: {
  title: string;
  stackFocus: StackFocus;
  notes?: string | null;
  userId?: string;
}): Promise<EngineeringRecord> {
  const userId = input.userId ?? "default";
  const now = new Date();
  const title =
    input.title.trim() ||
    `Engineering ${input.stackFocus} ${now.toISOString().slice(0, 10)}`;

  if (!hasDatabase()) {
    const record: EngineeringRecord = {
      id: crypto.randomUUID(),
      userId,
      title,
      stackFocus: input.stackFocus,
      notes: input.notes ?? null,
      issueBrief: null,
      architectureNotes: null,
      fixPlan: null,
      prDraft: null,
      qualityReport: null,
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    localStore.set(record.id, record);
    return record;
  }

  const db = getDb();
  const values: NewEngineeringBrief = {
    userId,
    title,
    stackFocus: input.stackFocus,
    notes: input.notes ?? null,
    status: "draft",
  };

  const [row] = await db.insert(engineeringBriefs).values(values).returning();
  return toRecord(row);
}

export async function updateBrief(
  id: string,
  patch: Partial<{
    title: string;
    notes: string | null;
    issueBrief: IssueBrief | null;
    architectureNotes: ArchitectureNotes | null;
    fixPlan: FixPlan | null;
    prDraft: PrDraft | null;
    qualityReport: EngQualityReport | null;
    status: EngineeringRecord["status"];
  }>,
  userId = "default",
): Promise<EngineeringRecord | null> {
  const existing = await getBrief(id, userId);
  if (!existing) return null;

  const next: EngineeringRecord = {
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
    .update(engineeringBriefs)
    .set({
      title: next.title,
      notes: next.notes,
      issueBrief: next.issueBrief,
      architectureNotes: next.architectureNotes,
      fixPlan: next.fixPlan,
      prDraft: next.prDraft,
      qualityReport: next.qualityReport,
      status: next.status,
      updatedAt: next.updatedAt,
    })
    .where(
      and(
        eq(engineeringBriefs.id, id),
        eq(engineeringBriefs.userId, userId),
      ),
    )
    .returning();

  return row ? toRecord(row) : null;
}

/** Compact summary for User Context injection. */
export function summarizeBriefForContext(record: EngineeringRecord): string {
  const parts = [
    `Brief "${record.title}" (${record.id}) stack=${record.stackFocus} status=${record.status}`,
  ];

  if (record.qualityReport) {
    const triggered = record.qualityReport.flags
      .filter((f) => f.triggered)
      .map((f) => f.id);
    parts.push(
      `quality=${record.qualityReport.overallSeverity}/${record.qualityReport.score} flags=[${triggered.join(",")}]`,
    );
  }

  if (record.fixPlan) {
    parts.push(`fixSteps=${record.fixPlan.steps.length}`);
  }

  if (record.prDraft) {
    parts.push(`prDraft="${record.prDraft.title}"`);
  }

  return parts.join(" | ");
}
