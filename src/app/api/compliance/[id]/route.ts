import { NextResponse } from "next/server";
import { getAssessment } from "@/lib/compliance/store";
import { listFrameworkControls } from "@/lib/compliance/frameworks";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const assessment = await getAssessment(id);
  if (!assessment) {
    return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
  }

  return NextResponse.json({
    assessment: {
      ...assessment,
      createdAt: assessment.createdAt.toISOString(),
      updatedAt: assessment.updatedAt.toISOString(),
    },
    catalog: listFrameworkControls(assessment.framework),
  });
}
