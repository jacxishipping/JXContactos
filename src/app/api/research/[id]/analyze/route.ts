import { NextResponse } from "next/server";
import {
  analyzeResearchBrief,
  applyResearchPacket,
} from "@/lib/research/analyze";
import { researchPacketSchema } from "@/lib/research/schema";
import { getResearchBrief } from "@/lib/research/store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * POST /api/research/:id/analyze
 * - Body `{ researchBrief, citations, notes }` or `{ packet }` : apply grounded packet (no model)
 * - Body `{ sourceNotes }` or notes on brief: model structuring + deterministic artifacts
 */
export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const existing = await getResearchBrief(id);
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
    if (body && typeof body === "object") {
      const raw =
        "packet" in body && (body as { packet?: unknown }).packet
          ? (body as { packet: unknown }).packet
          : "researchBrief" in body
            ? body
            : null;

      if (raw) {
        const parsed = researchPacketSchema.safeParse(raw);
        if (!parsed.success) {
          return NextResponse.json(
            {
              error: "Invalid research packet payload",
              details: parsed.error.flatten(),
            },
            { status: 400 },
          );
        }
        const record = await applyResearchPacket(id, parsed.data);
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
    }

    const sourceNotes =
      body &&
      typeof body === "object" &&
      typeof (body as { sourceNotes?: unknown }).sourceNotes === "string"
        ? (body as { sourceNotes: string }).sourceNotes
        : existing.notes ?? "";

    const { record, usedModel } = await analyzeResearchBrief(id, sourceNotes);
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
