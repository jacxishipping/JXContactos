import { NextResponse } from "next/server";
import {
  isProductType,
  PRODUCT_TYPE_LABELS,
} from "@/lib/underwriting/criteria";
import type { ProductType } from "@/lib/underwriting/types";
import {
  createCase,
  listCases,
  underwritingPersistence,
} from "@/lib/underwriting/store";

export async function GET() {
  const rows = await listCases("default", 30);
  return NextResponse.json({
    persistence: underwritingPersistence(),
    cases: rows.map((row) => ({
      id: row.id,
      title: row.title,
      productType: row.productType,
      status: row.status,
      hasCaseData: Boolean(row.caseData),
      recommendation: row.decisionMemo?.recommendation ?? null,
      riskRating: row.decisionMemo?.riskRating ?? null,
      redFlagSeverity: row.redFlags?.overallSeverity ?? null,
      redFlagScore: row.redFlags?.score ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const productType: ProductType = isProductType(body.productType)
    ? body.productType
    : "finance";
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : `${PRODUCT_TYPE_LABELS[productType]} case`;
  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 200_000)
      : null;

  const record = await createCase({
    title,
    productType,
    notes,
  });

  return NextResponse.json({
    persistence: underwritingPersistence(),
    case: {
      id: record.id,
      title: record.title,
      productType: record.productType,
      notes: record.notes,
      status: record.status,
      caseData: record.caseData,
      redFlags: record.redFlags,
      decisionMemo: record.decisionMemo,
      conditions: record.conditions,
      comparativeAnalysis: record.comparativeAnalysis,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    },
  });
}
