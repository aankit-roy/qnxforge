import { NextResponse, connection, type NextRequest } from "next/server";
import { getDiagnosticsReportForBuild } from "@/services/diagnostic-service";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/diagnostics/[buildId]">
) {
  await connection();
  const { buildId } = await context.params;
  try {
    const report = await getDiagnosticsReportForBuild(buildId);
    if (!report) {
      return NextResponse.json({ error: "Build not found." }, { status: 404 });
    }
    return NextResponse.json(report);
  } catch (err) {
    console.error("Failed to fetch diagnostics:", err);
    return NextResponse.json(
      { error: "Failed to load build diagnostics." },
      { status: 500 }
    );
  }
}
