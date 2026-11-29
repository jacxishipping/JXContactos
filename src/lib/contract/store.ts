import { desc, eq, and } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import { contracts, type ContractRow, type NewContract } from "@/lib/db/schema";
import type {
  ContractExtraction,
  ContractRecord,
  NegotiationBrief,
  RenewalCalendar,
  RiskScorecard,
} from "@/lib/contract/types";

const localStore = new Map<string, ContractRecord>();

function toRecord(row: ContractRow): ContractRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    sourceText: row.sourceText,
    sourceKind: (row.sourceKind as "paste" | "upload") ?? "paste",
    fileName: row.fileName,
    extraction: (row.extraction as ContractExtraction | null) ?? null,
    riskScorecard: (row.riskScorecard as RiskScorecard | null) ?? null,
    renewalCalendar: (row.renewalCalendar as RenewalCalendar | null) ?? null,
    negotiationBrief: (row.negotiationBrief as NegotiationBrief | null) ?? null,
    status: (row.status as ContractRecord["status"]) ?? "ingested",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function contractPersistence(): "postgres" | "in-memory" {
  return hasDatabase() ? "postgres" : "in-memory";
}

export async function listContracts(
  userId = "default",
  limit = 20,
): Promise<ContractRecord[]> {
  if (!hasDatabase()) {
    return [...localStore.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(contracts)
    .where(eq(contracts.userId, userId))
    .orderBy(desc(contracts.createdAt))
    .limit(limit);

  return rows.map(toRecord);
}

export async function getContract(
  id: string,
  userId = "default",
): Promise<ContractRecord | null> {
  if (!hasDatabase()) {
    const row = localStore.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(contracts)
    .where(and(eq(contracts.id, id), eq(contracts.userId, userId)))
    .limit(1);

  return rows[0] ? toRecord(rows[0]) : null;
}

export async function createContract(input: {
  title: string;
  sourceText: string;
  sourceKind?: "paste" | "upload";
  fileName?: string | null;
  userId?: string;
}): Promise<ContractRecord> {
  const userId = input.userId ?? "default";
  const now = new Date();
  const title =
    input.title.trim() ||
    `Contract ${now.toISOString().slice(0, 10)}`;

  if (!hasDatabase()) {
    const record: ContractRecord = {
      id: crypto.randomUUID(),
      userId,
      title,
      sourceText: input.sourceText,
      sourceKind: input.sourceKind ?? "paste",
      fileName: input.fileName ?? null,
      extraction: null,
      riskScorecard: null,
      renewalCalendar: null,
      negotiationBrief: null,
      status: "ingested",
      createdAt: now,
      updatedAt: now,
    };
    localStore.set(record.id, record);
    return record;
  }

  const db = getDb();
  const values: NewContract = {
    userId,
    title,
    sourceText: input.sourceText,
    sourceKind: input.sourceKind ?? "paste",
    fileName: input.fileName ?? null,
    status: "ingested",
  };

  const [row] = await db.insert(contracts).values(values).returning();
  return toRecord(row);
}

export async function updateContract(
  id: string,
  patch: Partial<{
    title: string;
    extraction: ContractExtraction | null;
    riskScorecard: RiskScorecard | null;
    renewalCalendar: RenewalCalendar | null;
    negotiationBrief: NegotiationBrief | null;
    status: ContractRecord["status"];
  }>,
  userId = "default",
): Promise<ContractRecord | null> {
  const existing = await getContract(id, userId);
  if (!existing) return null;

  const next: ContractRecord = {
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
    .update(contracts)
    .set({
      title: next.title,
      extraction: next.extraction,
      riskScorecard: next.riskScorecard,
      renewalCalendar: next.renewalCalendar,
      negotiationBrief: next.negotiationBrief,
      status: next.status,
      updatedAt: next.updatedAt,
    })
    .where(and(eq(contracts.id, id), eq(contracts.userId, userId)))
    .returning();

  return row ? toRecord(row) : null;
}

/** Compact summary for User Context injection (no full source text). */
export function summarizeContractForContext(contract: ContractRecord): string {
  const parts = [
    `Contract "${contract.title}" (${contract.id}) status=${contract.status}`,
  ];

  if (contract.extraction) {
    const e = contract.extraction;
    parts.push(
      `parties=${e.parties.missing ? "MISSING" : e.parties.value}`,
      `term=${e.term.missing ? "MISSING" : e.term.value}`,
      `notice=${e.noticePeriod.missing ? "MISSING" : e.noticePeriod.value}`,
      `liabilityCap=${e.liabilityCap.missing ? "MISSING" : e.liabilityCap.value}`,
      `confidence=${e.overallConfidence}`,
    );
  }

  if (contract.riskScorecard) {
    const triggered = contract.riskScorecard.flags
      .filter((f) => f.triggered)
      .map((f) => f.id);
    parts.push(
      `risk=${contract.riskScorecard.overallSeverity}/${contract.riskScorecard.score} flags=[${triggered.join(",")}]`,
    );
  }

  if (contract.renewalCalendar) {
    const upcoming = contract.renewalCalendar.events
      .filter((ev) => ev.date)
      .slice(0, 3)
      .map((ev) => `${ev.label}:${ev.date}`)
      .join("; ");
    if (upcoming) parts.push(`renewals=${upcoming}`);
  }

  return parts.join(" | ");
}
