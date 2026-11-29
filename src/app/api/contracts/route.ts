import { NextResponse } from "next/server";
import {
  contractPersistence,
  createContract,
  listContracts,
} from "@/lib/contract/store";

export async function GET() {
  const rows = await listContracts("default", 30);
  return NextResponse.json({
    persistence: contractPersistence(),
    contracts: rows.map((row) => ({
      id: row.id,
      title: row.title,
      sourceKind: row.sourceKind,
      fileName: row.fileName,
      status: row.status,
      hasExtraction: Boolean(row.extraction),
      riskSeverity: row.riskScorecard?.overallSeverity ?? null,
      riskScore: row.riskScorecard?.score ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const sourceText =
    typeof body.sourceText === "string" ? body.sourceText.trim() : "";
  if (!sourceText) {
    return NextResponse.json(
      { error: "sourceText is required" },
      { status: 400 },
    );
  }

  if (sourceText.length > 200_000) {
    return NextResponse.json(
      { error: "sourceText exceeds 200k character limit" },
      { status: 400 },
    );
  }

  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : sourceText.slice(0, 80).replace(/\s+/g, " ");

  const sourceKind = body.sourceKind === "upload" ? "upload" : "paste";
  const fileName =
    typeof body.fileName === "string" ? body.fileName.slice(0, 512) : null;

  const contract = await createContract({
    title,
    sourceText,
    sourceKind,
    fileName,
  });

  return NextResponse.json({
    persistence: contractPersistence(),
    contract: {
      id: contract.id,
      title: contract.title,
      sourceKind: contract.sourceKind,
      fileName: contract.fileName,
      status: contract.status,
      sourceText: contract.sourceText,
      extraction: contract.extraction,
      riskScorecard: contract.riskScorecard,
      renewalCalendar: contract.renewalCalendar,
      negotiationBrief: contract.negotiationBrief,
      createdAt: contract.createdAt.toISOString(),
      updatedAt: contract.updatedAt.toISOString(),
    },
  });
}
