import { NextResponse, connection, type NextRequest } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { getDiagnosticsReportForBuild } from "@/services/diagnostic-service";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/reports/[buildId]">
) {
  await connection();
  const { buildId } = await context.params;
  const format = request.nextUrl.searchParams.get("format") ?? "markdown";

  const build = await prisma.build.findUnique({
    where: { id: buildId },
    include: {
      project: true,
    },
  });

  if (!build) {
    return NextResponse.json({ error: "Build not found." }, { status: 404 });
  }

  const diagnostics = await getDiagnosticsReportForBuild(buildId);

  const reportPayload = {
    generatedAt: new Date().toISOString(),
    project: {
      id: build.project.id,
      name: build.project.name,
      directory: build.project.directory,
      targetArchitecture: build.project.targetArchitecture,
    },
    build: {
      id: build.id,
      status: build.status,
      buildProfile: build.buildProfile,
      targetVariant: build.targetVariant,
      commandSummary: build.commandSummary,
      startedAt: build.startedAt.toISOString(),
      completedAt: build.completedAt?.toISOString() ?? null,
      durationMs: build.durationMs,
      exitCode: build.exitCode,
      errorCount: build.errorCount,
      warningCount: build.warningCount,
    },
    diagnostics,
  };

  if (format === "json") {
    return new NextResponse(JSON.stringify(reportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="qnxforge-report-${build.id}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const md = [
    `# QNXForge Build & Diagnostic Report`,
    ``,
    `- **Project:** ${build.project.name} (\`${build.project.directory}\`)`,
    `- **Build ID:** \`${build.id}\``,
    `- **Status:** ${build.status}`,
    `- **Target Variant:** \`${build.targetVariant ?? "—"}\``,
    `- **Build Profile:** ${build.buildProfile}`,
    `- **Command:** \`${build.commandSummary ?? "—"}\``,
    `- **Started:** ${build.startedAt.toISOString()}`,
    `- **Duration:** ${build.durationMs != null ? `${build.durationMs} ms` : "—"}`,
    `- **Exit Code:** ${build.exitCode ?? "—"}`,
    `- **Errors / Warnings:** ${build.errorCount} / ${build.warningCount}`,
    ``,
    `## Parsed Diagnostics`,
    ...(diagnostics && diagnostics.diagnostics.length > 0
      ? diagnostics.diagnostics.map(
          (d) =>
            `- **[${d.severity.toUpperCase()}] ${d.category}**${
              d.filePath ? ` (\`${d.filePath}${d.line ? `:${d.line}` : ""}\`)` : ""
            }: ${d.message}`
        )
      : [`- No compiler errors or warnings recorded.`]),
    ``,
    `## Suggested Next Steps`,
    ...(diagnostics?.suggestedNextSteps ?? []).map((s) => `- ${s}`),
  ].join("\n");

  return new NextResponse(md, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="qnxforge-report-${build.id}.md"`,
      "Cache-Control": "no-store",
    },
  });
}
