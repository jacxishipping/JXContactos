import { desc, eq, and } from "drizzle-orm";
import { getDb, hasDatabase } from "@/lib/db";
import {
  researchBriefs,
  type ResearchBriefRow,
  type NewResearchBrief,
} from "@/lib/db/schema";
import type {
  CitationStub,
  ResearchBrief,
  ResearchQualityReport,
  ResearchRecord,
  ResearchSynthesis,
  ResearchTopicFocus,
  SourcedNotesPack,
} from "@/lib/research/types";

const localStore = new Map<string, ResearchRecord>();

function toRecord(row: ResearchBriefRow): ResearchRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    topicFocus: (row.topicFocus as ResearchTopicFocus) ?? "general",
    notes: row.notes,
    researchBrief: (row.researchBrief as ResearchBrief | null) ?? null,
    citations: (row.citations as CitationStub[] | null) ?? null,
    sourcedNotes: (row.sourcedNotes as SourcedNotesPack | null) ?? null,
    synthesis: (row.synthesis as ResearchSynthesis | null) ?? null,
    qualityReport: (row.qualityReport as ResearchQualityReport | null) ?? null,
    status: (row.status as ResearchRecord["status"]) ?? "draft",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function researchPersistence(): "postgres" | "in-memory" {
  return hasDatabase() ? "postgres" : "in-memory";
}

export async function listResearchBriefs(
  userId = "default",
  limit = 20,
): Promise<ResearchRecord[]> {
  if (!hasDatabase()) {
    return [...localStore.values()]
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(researchBriefs)
    .where(eq(researchBriefs.userId, userId))
    .orderBy(desc(researchBriefs.createdAt))
    .limit(limit);

  return rows.map(toRecord);
}

export async function getResearchBrief(
  id: string,
  userId = "default",
): Promise<ResearchRecord | null> {
  if (!hasDatabase()) {
    const row = localStore.get(id);
    if (!row || row.userId !== userId) return null;
    return row;
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(researchBriefs)
    .where(
      and(eq(researchBriefs.id, id), eq(researchBriefs.userId, userId)),
    )
    .limit(1);

  return rows[0] ? toRecord(rows[0]) : null;
}

export async function createResearchBrief(input: {
  title: string;
  topicFocus: ResearchTopicFocus;
  notes?: string | null;
  userId?: string;
}): Promise<ResearchRecord> {
  const userId = input.userId ?? "default";
  const now = new Date();
  const title =
    input.title.trim() ||
    `Research ${input.topicFocus} ${now.toISOString().slice(0, 10)}`;

  if (!hasDatabase()) {
    const record: ResearchRecord = {
      id: crypto.randomUUID(),
      userId,
      title,
      topicFocus: input.topicFocus,
      notes: input.notes ?? null,
      researchBrief: null,
      citations: null,
      sourcedNotes: null,
      synthesis: null,
      qualityReport: null,
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    localStore.set(record.id, record);
    return record;
  }

  const db = getDb();
  const values: NewResearchBrief = {
    userId,
    title,
    topicFocus: input.topicFocus,
    notes: input.notes ?? null,
    status: "draft",
  };

  const [row] = await db.insert(researchBriefs).values(values).returning();
  return toRecord(row);
}

export async function updateResearchBrief(
  id: string,
  patch: Partial<{
    title: string;
    notes: string | null;
    researchBrief: ResearchBrief | null;
    citations: CitationStub[] | null;
    sourcedNotes: SourcedNotesPack | null;
    synthesis: ResearchSynthesis | null;
    qualityReport: ResearchQualityReport | null;
    status: ResearchRecord["status"];
  }>,
  userId = "default",
): Promise<ResearchRecord | null> {
  const existing = await getResearchBrief(id, userId);
  if (!existing) return null;

  const next: ResearchRecord = {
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
    .update(researchBriefs)
    .set({
      title: next.title,
      notes: next.notes,
      researchBrief: next.researchBrief,
      citations: next.citations,
      sourcedNotes: next.sourcedNotes,
      synthesis: next.synthesis,
      qualityReport: next.qualityReport,
      status: next.status,
      updatedAt: next.updatedAt,
    })
    .where(
      and(eq(researchBriefs.id, id), eq(researchBriefs.userId, userId)),
    )
    .returning();

  return row ? toRecord(row) : null;
}

/** Compact summary for User Context injection. */
export function summarizeResearchForContext(record: ResearchRecord): string {
  const parts = [
    `Research "${record.title}" (${record.id}) topic=${record.topicFocus} status=${record.status}`,
  ];

  if (record.qualityReport) {
    const triggered = record.qualityReport.flags
      .filter((f) => f.triggered)
      .map((f) => f.id);
    parts.push(
      `quality=${record.qualityReport.overallSeverity}/${record.qualityReport.score} flags=[${triggered.join(",")}]`,
    );
  }

  if (record.citations) {
    parts.push(`citations=${record.citations.length}`);
  }

  if (record.synthesis) {
    parts.push(
      `findings=${record.synthesis.analysis.findings.length} recs=${record.synthesis.recommendations.items.length}`,
    );
  }

  return parts.join(" | ");
}
