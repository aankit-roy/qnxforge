import { NextResponse, connection, type NextRequest } from "next/server";
import { getRawDownloadableBuildLog } from "@/services/build-service";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/builds/[id]/download">
) {
  await connection();
  const { id } = await context.params;
  const log = await getRawDownloadableBuildLog(id);
  if (!log) {
    return NextResponse.json({ error: "Build log not found." }, { status: 404 });
  }

  return new NextResponse(log.text, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${log.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
