import { NextResponse } from "next/server";
import { listScoringCriteria } from "@/lib/underwriting/criteria";
import { getCase } from "@/lib/underwriting/store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const record = await getCase(id);
  if (!record) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }

  return NextResponse.json({
    case: {
      ...record,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    },
    catalog: listScoringCriteria(record.productType),
  });
}
