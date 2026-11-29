import { NextResponse } from "next/server";
import {
  isTopicFocus,
  TOPIC_FOCUS_LABELS,
} from "@/lib/research/topics";
import type { ResearchTopicFocus } from "@/lib/research/types";
import {
  createResearchBrief,
  listResearchBriefs,
  researchPersistence,
} from "@/lib/research/store";

export async function GET() {
  const rows = await listResearchBriefs("default", 30);
  return NextResponse.json({
    persistence: researchPersistence(),
    briefs: rows.map((row) => ({
      id: row.id,
      title: row.title,
      topicFocus: row.topicFocus,
      status: row.status,
      hasBrief: Boolean(row.researchBrief),
      citationCount: row.citations?.length ?? null,
      qualitySeverity: row.qualityReport?.overallSeverity ?? null,
      qualityScore: row.qualityReport?.score ?? null,
      findingCount: row.synthesis?.analysis.findings.length ?? null,
      recommendationCount:
        row.synthesis?.recommendations.items.length ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const topicFocus: ResearchTopicFocus = isTopicFocus(body.topicFocus)
    ? body.topicFocus
    : "general";
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : `${TOPIC_FOCUS_LABELS[topicFocus]} brief`;
  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 200_000)
      : null;

  const record = await createResearchBrief({
    title,
    topicFocus,
    notes,
  });

  return NextResponse.json({
    persistence: researchPersistence(),
    brief: {
      id: record.id,
      title: record.title,
      topicFocus: record.topicFocus,
      notes: record.notes,
      status: record.status,
      researchBrief: record.researchBrief,
      citations: record.citations,
      sourcedNotes: record.sourcedNotes,
      synthesis: record.synthesis,
      qualityReport: record.qualityReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    },
  });
}
