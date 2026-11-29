import { NextResponse } from "next/server";
import { listStackHints } from "@/lib/engineering/stack";
import { getBrief } from "@/lib/engineering/store";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const record = await getBrief(id);
  if (!record) {
    return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  }

  return NextResponse.json({
    brief: {
      ...record,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    },
    catalog: listStackHints(record.stackFocus),
  });
}
