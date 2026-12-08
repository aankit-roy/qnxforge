import { NextResponse, connection, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";

export async function GET(request: NextRequest) {
  await connection();
  const sp = request.nextUrl.searchParams;
  const search = sp.get("search")?.trim() ?? "";
  const projectId = sp.get("projectId")?.trim() ?? "";
  const status = sp.get("status")?.trim() ?? "";
  const dateFrom = sp.get("dateFrom")?.trim() ?? "";
  const dateTo = sp.get("dateTo")?.trim() ?? "";
  const sort = sp.get("sort") === "duration" ? "duration" : "newest";
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    50,
    Math.max(5, Number.parseInt(sp.get("pageSize") ?? "15", 10) || 15)
  );

  const where: Prisma.BuildWhereInput = {};
  if (projectId) where.projectId = projectId;
  if (status) where.status = status;
  if (dateFrom || dateTo) {
    where.startedAt = {};
    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      if (!Number.isNaN(fromDate.getTime())) {
        where.startedAt.gte = fromDate;
      }
    }
    if (dateTo) {
      const toDate = new Date(`${dateTo}T23:59:59.999Z`);
      if (!Number.isNaN(toDate.getTime())) {
        where.startedAt.lte = toDate;
      }
    }
  }
  if (search) {
    where.OR = [
      { id: { contains: search } },
      { buildProfile: { contains: search } },
      { targetVariant: { contains: search } },
      { project: { name: { contains: search } } },
    ];
  }

  const orderBy: Prisma.BuildOrderByWithRelationInput =
    sort === "duration" ? { durationMs: "desc" } : { startedAt: "desc" };

  const [total, rows] = await Promise.all([
    prisma.build.count({ where }),
    prisma.build.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            directory: true,
            targetArchitecture: true,
            configurationJson: true,
          },
        },
        diagnostics: {
          take: 25,
          orderBy: { id: "asc" },
        },
      },
    }),
  ]);

  return NextResponse.json({
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    builds: rows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      projectName: row.project.name,
      projectDirectory: row.project.directory,
      targetArchitecture: row.project.targetArchitecture,
      configurationSnapshot: row.project.configurationJson,
      status: row.status,
      buildProfile: row.buildProfile,
      targetVariant: row.targetVariant,
      commandSummary: row.commandSummary,
      startedAt: row.startedAt.toISOString(),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      durationMs: row.durationMs,
      exitCode: row.exitCode,
      errorCount: row.errorCount,
      warningCount: row.warningCount,
      diagnostics: row.diagnostics,
    })),
  });
}
