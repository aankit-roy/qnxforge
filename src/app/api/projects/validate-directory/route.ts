import { NextResponse, type NextRequest } from "next/server";
import {
  inspectQnxProjectDirectory,
  normalizeAndValidateProjectPath,
} from "@/lib/utils/path-safety";
import { validateDirectorySchema } from "@/lib/validation/project-schema";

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

  const parsed = validateDirectorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid directory path." },
      { status: 400 }
    );
  }

  const pathResult = normalizeAndValidateProjectPath(parsed.data.directory);
  if (!pathResult.ok) {
    return NextResponse.json(
      {
        validPath: false,
        error: pathResult.error,
      },
      { status: 400 }
    );
  }

  const inspection = await inspectQnxProjectDirectory(pathResult.normalized);
  return NextResponse.json({
    validPath: true,
    normalizedDirectory: pathResult.normalized,
    inspection,
  });
}
