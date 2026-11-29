import { NextResponse } from "next/server";
import {
  isStackFocus,
  STACK_FOCUS_LABELS,
} from "@/lib/engineering/stack";
import type { StackFocus } from "@/lib/engineering/types";
import {
  createBrief,
  listBriefs,
  engineeringPersistence,
} from "@/lib/engineering/store";

export async function GET() {
  const rows = await listBriefs("default", 30);
  return NextResponse.json({
    persistence: engineeringPersistence(),
    briefs: rows.map((row) => ({
      id: row.id,
      title: row.title,
      stackFocus: row.stackFocus,
      status: row.status,
      hasIssueBrief: Boolean(row.issueBrief),
      qualitySeverity: row.qualityReport?.overallSeverity ?? null,
      qualityScore: row.qualityReport?.score ?? null,
      fixSteps: row.fixPlan?.steps.length ?? null,
      prTitle: row.prDraft?.title ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const stackFocus: StackFocus = isStackFocus(body.stackFocus)
    ? body.stackFocus
    : "general";
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : `${STACK_FOCUS_LABELS[stackFocus]} brief`;
  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 200_000)
      : null;

  const record = await createBrief({
    title,
    stackFocus,
    notes,
  });

  return NextResponse.json({
    persistence: engineeringPersistence(),
    brief: {
      id: record.id,
      title: record.title,
      stackFocus: record.stackFocus,
      notes: record.notes,
      status: record.status,
      issueBrief: record.issueBrief,
      architectureNotes: record.architectureNotes,
      fixPlan: record.fixPlan,
      prDraft: record.prDraft,
      qualityReport: record.qualityReport,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    },
  });
}
