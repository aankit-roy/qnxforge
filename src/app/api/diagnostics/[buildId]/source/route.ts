import { NextResponse, connection, type NextRequest } from "next/server";
import { readDiagnosticSourceFile } from "@/services/diagnostic-service";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/diagnostics/[buildId]/source">
) {
  await connection();
  const { buildId } = await context.params;
  const file = request.nextUrl.searchParams.get("file");
  if (!file) {
    return NextResponse.json(
      { error: "Query parameter 'file' is required." },
      { status: 400 }
    );
  }

  const result = await readDiagnosticSourceFile(buildId, file);
  if (!result) {
    return NextResponse.json(
      { error: "Source file is unavailable or outside project directory." },
      { status: 404 }
    );
  }
  return NextResponse.json(result);
}
