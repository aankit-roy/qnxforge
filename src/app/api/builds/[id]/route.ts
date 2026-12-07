import { NextResponse, connection, type NextRequest } from "next/server";
import { getBuildDetailWithLogs } from "@/services/build-service";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/builds/[id]">
) {
  await connection();
  const { id } = await context.params;
  const afterSeqRaw = request.nextUrl.searchParams.get("afterSeq") ?? "0";
  const afterSeq = Math.max(0, Number.parseInt(afterSeqRaw, 10) || 0);

  try {
    const detail = await getBuildDetailWithLogs(id, afterSeq);
    if (!detail) {
      return NextResponse.json({ error: "Build not found." }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    console.error("Failed to fetch build detail:", err);
    return NextResponse.json(
      { error: "Failed to load build details." },
      { status: 500 }
    );
  }
}
