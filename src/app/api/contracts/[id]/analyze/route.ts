import { NextResponse } from "next/server";
import { analyzeContract, applyExtraction } from "@/lib/contract/analyze";
import { contractExtractionSchema } from "@/lib/contract/schema";
import { getContract } from "@/lib/contract/store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * POST /api/contracts/:id/analyze
 * - Default: model extraction + deterministic risk/calendar/brief
 * - Body `{ extraction }` : apply a provided grounded extraction (no model call)
 */
export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const existing = await getContract(id);
  if (!existing) {
    return NextResponse.json({ error: "Contract not found" }, { status: 404 });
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
      "extraction" in body &&
      (body as { extraction?: unknown }).extraction
    ) {
      const parsed = contractExtractionSchema.safeParse(
        (body as { extraction: unknown }).extraction,
      );
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid extraction payload", details: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const contract = await applyExtraction(id, parsed.data);
      return NextResponse.json({
        usedModel: false,
        contract: contract
          ? {
              ...contract,
              createdAt: contract.createdAt.toISOString(),
              updatedAt: contract.updatedAt.toISOString(),
            }
          : null,
      });
    }

    const { contract, usedModel } = await analyzeContract(id);
    return NextResponse.json({
      usedModel,
      contract: {
        ...contract,
        createdAt: contract.createdAt.toISOString(),
        updatedAt: contract.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
