import { NextResponse, type NextRequest } from "next/server";
import { cancelBuildExecution } from "@/services/build-service";

export async function POST(
  _request: NextRequest,
  context: RouteContext<"/api/builds/[id]/cancel">
) {
  const { id } = await context.params;
  try {
    const detail = await cancelBuildExecution(id);
    if (!detail) {
      return NextResponse.json({ error: "Build not found." }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    console.error("Failed to cancel build:", err);
    return NextResponse.json(
      { error: "Failed to cancel build." },
      { status: 500 }
    );
  }
}
