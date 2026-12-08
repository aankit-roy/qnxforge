import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { analyzeDiagnosticsSchema } from "@/lib/validation/intelligence-schema";
import {
  parseCompilerLogLines,
  persistBuildDiagnostics,
  readLogLinesFromDisk,
} from "@/services/diagnostic-service";
import type { BuildLogLine } from "@/types/build";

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

  const parsed = analyzeDiagnosticsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  if (parsed.data.buildId) {
    const build = await prisma.build.findUnique({
      where: { id: parsed.data.buildId },
      include: { project: { select: { directory: true } } },
    });
    if (!build) {
      return NextResponse.json({ error: "Build not found." }, { status: 404 });
    }
    const logs = await readLogLinesFromDisk(build.id);
    const report = await persistBuildDiagnostics(
      build.id,
      logs,
      build.project.directory,
      build.exitCode
    );
    return NextResponse.json(report);
  }

  const rawText = parsed.data.rawOutput ?? "";
  const lines: BuildLogLine[] = rawText
    .split(/\r?\n/)
    .map((text, idx) => ({
      seq: idx + 1,
      timestamp: new Date().toISOString(),
      stream: "stderr" as const,
      text,
    }));

  const report = parseCompilerLogLines(lines);
  return NextResponse.json(report);
}
