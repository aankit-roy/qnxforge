import { NextResponse, connection, type NextRequest } from "next/server";
import { startBuildSchema } from "@/lib/validation/build-schema";
import {
  listBuilds,
  startQnxBuildExecution,
} from "@/services/build-service";
import { ServiceError } from "@/services/project-service";

export async function GET(request: NextRequest) {
  await connection();
  const projectId = request.nextUrl.searchParams.get("projectId") ?? undefined;
  const limitRaw = request.nextUrl.searchParams.get("limit");
  const limit = limitRaw
    ? Math.min(100, Math.max(1, Number.parseInt(limitRaw, 10) || 40))
    : 40;

  try {
    const builds = await listBuilds({ projectId, limit });
    return NextResponse.json({ builds });
  } catch (err) {
    console.error("Failed to list builds:", err);
    return NextResponse.json(
      { error: "Failed to load builds from SQLite." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = startBuildSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid build request.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const result = await startQnxBuildExecution(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to start build:", err);
    return NextResponse.json(
      { error: "Unexpected error starting QNX build." },
      { status: 500 }
    );
  }
}
