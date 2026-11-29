import { NextResponse } from "next/server";
import {
  analyzeBrief,
  applyIssueBrief,
} from "@/lib/engineering/analyze";
import { issueBriefSchema } from "@/lib/engineering/schema";
import { getBrief } from "@/lib/engineering/store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * POST /api/engineering/:id/analyze
 * - Body `{ issueBrief }` : apply provided grounded brief (no model call)
 * - Body `{ sourceNotes }` or notes on brief: model structuring + deterministic artifacts
 */
export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const existing = await getBrief(id);
  if (!existing) {
    return NextResponse.json({ error: "Brief not found" }, { status: 404 });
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
      "issueBrief" in body &&
      (body as { issueBrief?: unknown }).issueBrief
    ) {
      const parsed = issueBriefSchema.safeParse(
        (body as { issueBrief: unknown }).issueBrief,
      );
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Invalid issueBrief payload",
            details: parsed.error.flatten(),
          },
          { status: 400 },
        );
      }
      const record = await applyIssueBrief(id, parsed.data);
      return NextResponse.json({
        usedModel: false,
        brief: record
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

    const { record, usedModel } = await analyzeBrief(id, sourceNotes);
    return NextResponse.json({
      usedModel,
      brief: {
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
