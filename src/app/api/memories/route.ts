import { NextResponse } from "next/server";
import { DEFAULT_DOMAIN, isDomainId } from "@/lib/domains";
import { hasDatabase } from "@/lib/db";
import { listMemories, writeMemory } from "@/lib/db/memories";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const domainParam = searchParams.get("domain");
  const domain = isDomainId(domainParam) ? domainParam : DEFAULT_DOMAIN;

  const rows = await listMemories(domain);
  return NextResponse.json({
    domain,
    persistence: hasDatabase() ? "postgres" : "in-memory",
    memories: rows,
  });
}

export async function POST(req: Request) {
  const body = await req.json();
  const domain = isDomainId(body.domain) ? body.domain : DEFAULT_DOMAIN;
  const content =
    typeof body.content === "string" ? body.content.trim() : "";

  if (!content) {
    return NextResponse.json(
      { error: "content is required" },
      { status: 400 },
    );
  }

  const memory = await writeMemory({
    domain,
    content,
    kind: typeof body.kind === "string" ? body.kind : "note",
  });

  return NextResponse.json({
    persistence: hasDatabase() ? "postgres" : "in-memory",
    memory,
  });
}
