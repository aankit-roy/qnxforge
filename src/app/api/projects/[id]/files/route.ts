import { NextResponse, connection, type NextRequest } from "next/server";
import {
  getProjectFiles,
  readProjectFileContent,
  ServiceError,
} from "@/services/project-service";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/projects/[id]/files">
) {
  await connection();
  const { id } = await context.params;
  const filePath = request.nextUrl.searchParams.get("path");

  try {
    if (filePath) {
      const file = await readProjectFileContent(id, filePath);
      return NextResponse.json({ file });
    }

    const result = await getProjectFiles(id);
    if (!result) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to inspect project files:", err);
    return NextResponse.json(
      { error: "Failed to read project files." },
      { status: 500 }
    );
  }
}
