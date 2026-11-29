import { NextResponse } from "next/server";
import { isFrameworkId } from "@/lib/compliance/frameworks";
import {
  compliancePersistence,
  createAssessment,
  listAssessments,
} from "@/lib/compliance/store";

export async function GET() {
  const rows = await listAssessments("default", 30);
  return NextResponse.json({
    persistence: compliancePersistence(),
    assessments: rows.map((row) => ({
      id: row.id,
      title: row.title,
      framework: row.framework,
      status: row.status,
      hasMapping: Boolean(row.mapping),
      gapSeverity: row.gapReport?.overallSeverity ?? null,
      gapScore: row.gapReport?.score ?? null,
      matrixSummary: row.statusMatrix?.summary ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const framework = isFrameworkId(body.framework) ? body.framework : "soc2";
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : `${framework.toUpperCase()} assessment`;
  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 200_000)
      : null;

  const assessment = await createAssessment({
    title,
    framework,
    notes,
  });

  return NextResponse.json({
    persistence: compliancePersistence(),
    assessment: {
      id: assessment.id,
      title: assessment.title,
      framework: assessment.framework,
      notes: assessment.notes,
      status: assessment.status,
      mapping: assessment.mapping,
      gapReport: assessment.gapReport,
      statusMatrix: assessment.statusMatrix,
      evidencePackage: assessment.evidencePackage,
      remediationRoadmap: assessment.remediationRoadmap,
      createdAt: assessment.createdAt.toISOString(),
      updatedAt: assessment.updatedAt.toISOString(),
    },
  });
}
