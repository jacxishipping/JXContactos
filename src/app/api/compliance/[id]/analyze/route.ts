import { NextResponse } from "next/server";
import {
  analyzeAssessment,
  applyMapping,
} from "@/lib/compliance/analyze";
import { complianceMappingSchema } from "@/lib/compliance/schema";
import { getAssessment } from "@/lib/compliance/store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * POST /api/compliance/:id/analyze
 * - Body `{ mapping }` : apply a provided grounded mapping (no model call)
 * - Body `{ sourceNotes }` or notes on assessment: model mapping + deterministic artifacts
 */
export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const existing = await getAssessment(id);
  if (!existing) {
    return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    if (
      body &&
      typeof body === "object" &&
      "mapping" in body &&
      (body as { mapping?: unknown }).mapping
    ) {
      const parsed = complianceMappingSchema.safeParse(
        (body as { mapping: unknown }).mapping,
      );
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid mapping payload", details: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const assessment = await applyMapping(id, parsed.data);
      return NextResponse.json({
        usedModel: false,
        assessment: assessment
          ? {
              ...assessment,
              createdAt: assessment.createdAt.toISOString(),
              updatedAt: assessment.updatedAt.toISOString(),
            }
          : null,
      });
    }

    const sourceNotes =
      body &&
      typeof body === "object" &&
      typeof (body as { sourceNotes?: unknown }).sourceNotes === "string"
        ? (body as { sourceNotes: string }).sourceNotes
        : existing.notes ?? "";

    const { assessment, usedModel } = await analyzeAssessment(id, sourceNotes);
    return NextResponse.json({
      usedModel,
      assessment: {
        ...assessment,
        createdAt: assessment.createdAt.toISOString(),
        updatedAt: assessment.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}