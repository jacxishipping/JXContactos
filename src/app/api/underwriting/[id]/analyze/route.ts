import { NextResponse } from "next/server";
import {
  analyzeCase,
  applyCaseData,
} from "@/lib/underwriting/analyze";
import { underwritingCaseDataSchema } from "@/lib/underwriting/schema";
import { getCase } from "@/lib/underwriting/store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * POST /api/underwriting/:id/analyze
 * - Body `{ caseData }` : apply provided grounded case data (no model call)
 * - Body `{ sourceNotes }` or notes on case: model structuring + deterministic artifacts
 */
export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const existing = await getCase(id);
  if (!existing) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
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
      "caseData" in body &&
      (body as { caseData?: unknown }).caseData
    ) {
      const parsed = underwritingCaseDataSchema.safeParse(
        (body as { caseData: unknown }).caseData,
      );
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Invalid caseData payload",
            details: parsed.error.flatten(),
          },
          { status: 400 },
        );
      }
      const record = await applyCaseData(id, parsed.data);
      return NextResponse.json({
        usedModel: false,
        case: record
          ? {
              ...record,
              createdAt: record.createdAt.toISOString(),
              updatedAt: record.updatedAt.toISOString(),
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

    const { record, usedModel } = await analyzeCase(id, sourceNotes);
    return NextResponse.json({
      usedModel,
      case: {
        ...record,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
