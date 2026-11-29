import { desc, eq, and } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import {
  underwritingCases,
  type UnderwritingCaseRow,
  type NewUnderwritingCase,
} from "@/lib/db/schema";
import type {
  ComparativeAnalysis,
  ConditionsList,
  DecisionMemo,
  ProductType,
  RedFlagReport,
  UnderwritingCaseData,
  UnderwritingRecord,
} from "@/lib/underwriting/types";

const localStore = new Map<string, UnderwritingRecord>();

function toRecord(row: UnderwritingCaseRow): UnderwritingRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    productType: (row.productType as ProductType) ?? "finance",
    notes: row.notes,
    caseData: (row.caseData as UnderwritingCaseData | null) ?? null,
    redFlags: (row.redFlags as RedFlagReport | null) ?? null,
    decisionMemo: (row.decisionMemo as DecisionMemo | null) ?? null,
    conditions: (row.conditions as ConditionsList | null) ?? null,
    comparativeAnalysis:
      (row.comparativeAnalysis as ComparativeAnalysis | null) ?? null,
    status: (row.status as UnderwritingRecord["status"]) ?? "draft",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function underwritingPersistence(): "postgres" | "in-memory" {
  return hasDatabase() ? "postgres" : "in-memory";
}

export async function listCases(
  userId = "default",
  limit = 20,
): Promise<UnderwritingRecord[]> {
  if (!hasDatabase()) {
    return [...localStore.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(underwritingCases)
    .where(eq(underwritingCases.userId, userId))
    .orderBy(desc(underwritingCases.createdAt))
    .limit(limit);

  return rows.map(toRecord);
}

export async function getCase(
  id: string,
  userId = "default",
): Promise<UnderwritingRecord | null> {
  if (!hasDatabase()) {
    const row = localStore.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(underwritingCases)
    .where(
      and(
        eq(underwritingCases.id, id),
        eq(underwritingCases.userId, userId),
      ),
    )
    .limit(1);

  return rows[0] ? toRecord(rows[0]) : null;
}

export async function createCase(input: {
  title: string;
  productType: ProductType;
  notes?: string | null;
  userId?: string;
}): Promise<UnderwritingRecord> {
  const userId = input.userId ?? "default";
  const now = new Date();
  const title =
    input.title.trim() ||
    `Underwriting ${input.productType} ${now.toISOString().slice(0, 10)}`;

  if (!hasDatabase()) {
    const record: UnderwritingRecord = {
      id: crypto.randomUUID(),
      userId,
      title,
      productType: input.productType,
      notes: input.notes ?? null,
      caseData: null,
      redFlags: null,
      decisionMemo: null,
      conditions: null,
      comparativeAnalysis: null,
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    localStore.set(record.id, record);
    return record;
  }

  const db = getDb();
  const values: NewUnderwritingCase = {
    userId,
    title,
    productType: input.productType,
    notes: input.notes ?? null,
    status: "draft",
  };

  const [row] = await db.insert(underwritingCases).values(values).returning();
  return toRecord(row);
}

export async function updateCase(
  id: string,
  patch: Partial<{
    title: string;
    notes: string | null;
    caseData: UnderwritingCaseData | null;
    redFlags: RedFlagReport | null;
    decisionMemo: DecisionMemo | null;
    conditions: ConditionsList | null;
    comparativeAnalysis: ComparativeAnalysis | null;
    status: UnderwritingRecord["status"];
  }>,
  userId = "default",
): Promise<UnderwritingRecord | null> {
  const existing = await getCase(id, userId);
  if (!existing) return null;

  const next: UnderwritingRecord = {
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
    .update(underwritingCases)
    .set({
      title: next.title,
      notes: next.notes,
      caseData: next.caseData,
      redFlags: next.redFlags,
      decisionMemo: next.decisionMemo,
      conditions: next.conditions,
      comparativeAnalysis: next.comparativeAnalysis,
      status: next.status,
      updatedAt: next.updatedAt,
    })
    .where(
      and(
        eq(underwritingCases.id, id),
        eq(underwritingCases.userId, userId),
      ),
    )
    .returning();

  return row ? toRecord(row) : null;
}

/** Compact summary for User Context injection. */
export function summarizeCaseForContext(record: UnderwritingRecord): string {
  const parts = [
    `Case "${record.title}" (${record.id}) product=${record.productType} status=${record.status}`,
  ];

  if (record.decisionMemo) {
    parts.push(
      `memo=${record.decisionMemo.recommendation}/${record.decisionMemo.riskRating}`,
    );
  }

  if (record.redFlags) {
    const triggered = record.redFlags.flags
      .filter((f) => f.triggered)
      .map((f) => f.id);
    parts.push(
      `redFlags=${record.redFlags.overallSeverity}/${record.redFlags.score} flags=[${triggered.join(",")}]`,
    );
  }

  if (record.conditions) {
    parts.push(`conditions=${record.conditions.items.length}`);
  }

  if (record.comparativeAnalysis) {
    parts.push(`comparisons=${record.comparativeAnalysis.items.length}`);
  }

  return parts.join(" | ");
}
