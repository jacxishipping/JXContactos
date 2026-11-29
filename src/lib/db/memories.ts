import { desc, eq, and } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import { memories, type Memory, type NewMemory } from "@/lib/db/schema";
import type { DomainId } from "@/lib/domains";

type MemoryRecord = {
  id: string;
  userId: string;
  domain: string;
  kind: string;
  content: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
};

const memoryStore = new Map<string, MemoryRecord>();

function toRecord(row: Memory): MemoryRecord {
  return {
    id: row.id,
    userId: row.userId,
    domain: row.domain,
    kind: row.kind,
    content: row.content,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function createLocalId() {
  return crypto.randomUUID();
}

export async function listMemories(
  domain: DomainId,
  userId = "default",
  limit = 20,
): Promise<MemoryRecord[]> {
  if (!hasDatabase()) {
    return [...memoryStore.values()]
      .filter((m) => m.domain === domain && m.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(memories)
    .where(and(eq(memories.domain, domain), eq(memories.userId, userId)))
    .orderBy(desc(memories.createdAt))
    .limit(limit);

  return rows.map(toRecord);
}

export async function writeMemory(input: {
  domain: DomainId;
  content: string;
  kind?: string;
  userId?: string;
  metadata?: Record<string, unknown>;
}): Promise<MemoryRecord> {
  const userId = input.userId ?? "default";
  const kind = input.kind ?? "note";
  const now = new Date();

  if (!hasDatabase()) {
    const record: MemoryRecord = {
      id: createLocalId(),
      userId,
      domain: input.domain,
      kind,
      content: input.content,
      metadata: input.metadata ?? {},
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.set(record.id, record);
    return record;
  }

  const db = getDb();
  const values: NewMemory = {
    userId,
    domain: input.domain,
    kind,
    content: input.content,
    metadata: input.metadata ?? {},
  };

  const [row] = await db.insert(memories).values(values).returning();
  return toRecord(row);
}

export async function formatUserContext(
  domain: DomainId,
  userId = "default",
): Promise<string> {
  const rows = await listMemories(domain, userId, 12);
  const sections: string[] = [];

  if (domain === "contract") {
    const { listContracts, summarizeContractForContext } = await import(
      "@/lib/contract/store"
    );
    const contracts = await listContracts(userId, 5);
    if (contracts.length > 0) {
      sections.push(
        "Recent contracts:",
        ...contracts.map(
          (c, index) => `${index + 1}. ${summarizeContractForContext(c)}`,
        ),
      );
    }
  }

  if (domain === "compliance") {
    const { listAssessments, summarizeAssessmentForContext } = await import(
      "@/lib/compliance/store"
    );
    const assessments = await listAssessments(userId, 5);
    if (assessments.length > 0) {
      sections.push(
        "Recent compliance assessments:",
        ...assessments.map(
          (a, index) => `${index + 1}. ${summarizeAssessmentForContext(a)}`,
        ),
      );
    }
  }

  if (domain === "underwriting") {
    const { listCases, summarizeCaseForContext } = await import(
      "@/lib/underwriting/store"
    );
    const cases = await listCases(userId, 5);
    if (cases.length > 0) {
      sections.push(
        "Recent underwriting cases:",
        ...cases.map(
          (c, index) => `${index + 1}. ${summarizeCaseForContext(c)}`,
        ),
      );
    }
  }

  if (domain === "engineering") {
    const { listBriefs, summarizeBriefForContext } = await import(
      "@/lib/engineering/store"
    );
    const briefs = await listBriefs(userId, 5);
    if (briefs.length > 0) {
      sections.push(
        "Recent engineering briefs:",
        ...briefs.map(
          (b, index) => `${index + 1}. ${summarizeBriefForContext(b)}`,
        ),
      );
    }
  }

  if (domain === "research") {
    const { listResearchBriefs, summarizeResearchForContext } = await import(
      "@/lib/research/store"
    );
    const briefs = await listResearchBriefs(userId, 5);
    if (briefs.length > 0) {
      sections.push(
        "Recent research briefs:",
        ...briefs.map(
          (b, index) => `${index + 1}. ${summarizeResearchForContext(b)}`,
        ),
      );
    }
  }

  if (rows.length === 0 && sections.length === 0) {
    return "No stored memory for this domain yet.";
  }

  if (rows.length > 0) {
    sections.push(
      "Memories:",
      ...rows.map(
        (row, index) =>
          `${index + 1}. [${row.kind}] ${row.content} (${row.createdAt.toISOString()})`,
      ),
    );
  }

  return sections.join("\n");
}
