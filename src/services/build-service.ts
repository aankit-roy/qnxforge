import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/database/prisma";
import type { StartBuildInput } from "@/lib/validation/build-schema";
import { probeAndPersistAgentStatus } from "@/services/agent-service";
import { persistBuildDiagnostics } from "@/services/diagnostic-service";
import { ServiceError } from "@/services/project-service";
import type {
  BuildDetailWithLogs,
  BuildLogLine,
  BuildRecordSummary,
  BuildStatus,
} from "@/types/build";

interface AgentBuildResponse {
  buildId: string;
  status: BuildStatus;
  commandSummary: string;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  exitCode: number | null;
  totalLines: number;
  logs: BuildLogLine[];
}

function getLogDirectory(): string {
  return path.resolve(process.cwd(), ".qnxforge", "logs");
}

function getLogFilePath(buildId: string): string {
  const safeId = buildId.replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(getLogDirectory(), `${safeId}.jsonl`);
}

function getRelativeLogRef(buildId: string): string {
  const safeId = buildId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `.qnxforge/logs/${safeId}.jsonl`;
}

async function persistLogLines(
  buildId: string,
  logs: BuildLogLine[]
): Promise<void> {
  const dir = getLogDirectory();
  await fs.mkdir(dir, { recursive: true });
  const payload = logs.map((line) => JSON.stringify(line)).join("\n");
  await fs.writeFile(
    getLogFilePath(buildId),
    payload ? `${payload}\n` : "",
    "utf-8"
  );
}

async function readStoredLogLines(buildId: string): Promise<BuildLogLine[]> {
  try {
    const raw = await fs.readFile(getLogFilePath(buildId), "utf-8");
    const lines: BuildLogLine[] = [];
    for (const row of raw.split(/\r?\n/)) {
      if (!row.trim()) continue;
      try {
        lines.push(JSON.parse(row) as BuildLogLine);
      } catch {
        // Skip malformed line
      }
    }
    return lines;
  } catch {
    return [];
  }
}

export function countCompilerIssues(logs: BuildLogLine[]): {
  errorCount: number;
  warningCount: number;
} {
  let errorCount = 0;
  let warningCount = 0;
  for (const line of logs) {
    if (line.stream === "system") continue;
    const lower = line.text.toLowerCase();
    if (
      /\b(fatal error|error):/.test(lower) ||
      lower.includes("undefined reference to") ||
      lower.includes("cannot find -l") ||
      lower.startsWith("make: ***")
    ) {
      errorCount += 1;
    } else if (/\bwarning:/.test(lower)) {
      warningCount += 1;
    }
  }
  return { errorCount, warningCount };
}

function mapBuildRow(row: {
  id: string;
  projectId: string;
  status: string;
  buildProfile: string;
  targetVariant: string | null;
  commandSummary: string | null;
  startedAt: Date;
  completedAt: Date | null;
  durationMs: number | null;
  exitCode: number | null;
  outputReference: string | null;
  errorCount: number;
  warningCount: number;
  project: {
    name: string;
    directory: string;
    targetArchitecture: string;
  };
}): BuildRecordSummary {
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: row.project.name,
    projectDirectory: row.project.directory,
    targetArchitecture: row.project.targetArchitecture,
    status: row.status as BuildStatus,
    buildProfile: row.buildProfile,
    targetVariant: row.targetVariant,
    commandSummary: row.commandSummary,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    durationMs: row.durationMs,
    exitCode: row.exitCode,
    outputReference: row.outputReference,
    errorCount: row.errorCount,
    warningCount: row.warningCount,
  };
}

function getAgentCredentials() {
  return {
    agentUrl: (process.env.QNX_AGENT_URL ?? "http://127.0.0.1:4780").replace(
      /\/+$/,
      ""
    ),
    token: process.env.QNX_AGENT_TOKEN ?? "",
  };
}

export async function listBuilds(options?: {
  projectId?: string;
  limit?: number;
}): Promise<BuildRecordSummary[]> {
  const rows = await prisma.build.findMany({
    where: options?.projectId ? { projectId: options.projectId } : undefined,
    orderBy: { startedAt: "desc" },
    take: options?.limit ?? 40,
    include: {
      project: {
        select: { name: true, directory: true, targetArchitecture: true },
      },
    },
  });
  return rows.map(mapBuildRow);
}

export async function startQnxBuildExecution(
  input: StartBuildInput
): Promise<BuildDetailWithLogs> {
  const project = await prisma.project.findUnique({
    where: { id: input.projectId },
  });
  if (!project) {
    throw new ServiceError("Selected QNX project was not found.", 404);
  }

  const agentStatus = await probeAndPersistAgentStatus();
  if (agentStatus.state !== "connected_qnx" || !agentStatus.qnxBasePath) {
    throw new ServiceError(
      agentStatus.errorMessage ??
        "Local Windows QNX agent must be connected to QNX SDP 8.0 before starting a build.",
      503
    );
  }

  const { agentUrl, token } = getAgentCredentials();
  if (!token) {
    throw new ServiceError("QNX_AGENT_TOKEN is not configured.", 503);
  }

  const created = await prisma.build.create({
    data: {
      projectId: project.id,
      status: "QUEUED",
      buildProfile: input.buildProfile,
      targetVariant: input.targetVariant,
    },
    include: {
      project: {
        select: { name: true, directory: true, targetArchitecture: true },
      },
    },
  });

  const outputReference = getRelativeLogRef(created.id);

  try {
    const res = await fetch(`${agentUrl}/builds/start`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        buildId: created.id,
        projectDirectory: project.directory,
        qnxBasePath: agentStatus.qnxBasePath,
        mode: input.mode,
        action: input.action,
        targetVariant: input.targetVariant,
        flags: input.flags,
        timeoutMs: input.timeoutSeconds * 1000,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    const data = await res.json();
    if (!res.ok) {
      const errorMsg =
        (data as { error?: string }).error ??
        `Local agent refused build (HTTP ${res.status}).`;
      const failLogs: BuildLogLine[] = [
        {
          seq: 1,
          timestamp: new Date().toISOString(),
          stream: "stderr",
          text: errorMsg,
        },
      ];
      await persistLogLines(created.id, failLogs);
      const updatedFail = await prisma.build.update({
        where: { id: created.id },
        data: {
          status: "FAILED",
          completedAt: new Date(),
          durationMs: 0,
          exitCode: 1,
          errorCount: 1,
          outputReference,
        },
        include: {
          project: {
            select: { name: true, directory: true, targetArchitecture: true },
          },
        },
      });
      return {
        build: mapBuildRow(updatedFail),
        logs: failLogs,
        totalLines: failLogs.length,
      };
    }

    const agentBuild = data as AgentBuildResponse;
    const isTerminal = agentBuild.status !== "RUNNING";
    if (isTerminal) {
      await persistLogLines(created.id, agentBuild.logs);
    }
    const counts = countCompilerIssues(agentBuild.logs);

    const updated = await prisma.build.update({
      where: { id: created.id },
      data: {
        status: agentBuild.status,
        commandSummary: agentBuild.commandSummary,
        outputReference,
        ...(isTerminal
          ? {
              completedAt: agentBuild.completedAt
                ? new Date(agentBuild.completedAt)
                : new Date(),
              durationMs: agentBuild.durationMs,
              exitCode: agentBuild.exitCode,
              errorCount: counts.errorCount,
              warningCount: counts.warningCount,
            }
          : {}),
      },
      include: {
        project: {
          select: { name: true, directory: true, targetArchitecture: true },
        },
      },
    });

    if (isTerminal) {
      await persistBuildDiagnostics(
        created.id,
        agentBuild.logs,
        project.directory,
        agentBuild.exitCode
      );
    }

    return {
      build: mapBuildRow(updated),
      logs: agentBuild.logs,
      totalLines: agentBuild.totalLines,
    };
  } catch (err) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Failed to communicate with local QNX agent.";
    const failLogs: BuildLogLine[] = [
      {
        seq: 1,
        timestamp: new Date().toISOString(),
        stream: "stderr",
        text: errorMsg,
      },
    ];
    await persistLogLines(created.id, failLogs);
    await prisma.build.update({
      where: { id: created.id },
      data: {
        status: "FAILED",
        completedAt: new Date(),
        durationMs: 0,
        exitCode: 1,
        errorCount: 1,
        outputReference,
      },
    });
    throw new ServiceError(errorMsg, 503);
  }
}

export async function getBuildDetailWithLogs(
  buildId: string,
  afterSeq = 0
): Promise<BuildDetailWithLogs | null> {
  const build = await prisma.build.findUnique({
    where: { id: buildId },
    include: {
      project: {
        select: { name: true, directory: true, targetArchitecture: true },
      },
    },
  });

  if (!build) {
    return null;
  }

  if (build.status === "QUEUED" || build.status === "RUNNING") {
    const { agentUrl, token } = getAgentCredentials();
    try {
      const res = await fetch(
        `${agentUrl}/builds/${encodeURIComponent(buildId)}?afterSeq=${afterSeq}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        }
      );

      if (res.ok) {
        const agentSnap = (await res.json()) as AgentBuildResponse;
        if (agentSnap.status !== "RUNNING") {
          // Fetch full logs once on completion so disk log file is complete
          const fullRes = await fetch(
            `${agentUrl}/builds/${encodeURIComponent(buildId)}?afterSeq=0`,
            {
              headers: { Authorization: `Bearer ${token}` },
              cache: "no-store",
              signal: AbortSignal.timeout(5000),
            }
          );
          const fullSnap = fullRes.ok
            ? ((await fullRes.json()) as AgentBuildResponse)
            : agentSnap;

          await persistLogLines(buildId, fullSnap.logs);
          const diagReport = await persistBuildDiagnostics(
            buildId,
            fullSnap.logs,
            build.project.directory,
            fullSnap.exitCode
          );

          const updated = await prisma.build.update({
            where: { id: buildId },
            data: {
              status: fullSnap.status,
              commandSummary: fullSnap.commandSummary,
              completedAt: fullSnap.completedAt
                ? new Date(fullSnap.completedAt)
                : new Date(),
              durationMs: fullSnap.durationMs,
              exitCode: fullSnap.exitCode,
              errorCount: diagReport.totalErrors,
              warningCount: diagReport.totalWarnings,
              outputReference: getRelativeLogRef(buildId),
            },
            include: {
              project: {
                select: {
                  name: true,
                  directory: true,
                  targetArchitecture: true,
                },
              },
            },
          });

          const filteredLogs =
            afterSeq > 0
              ? fullSnap.logs.filter((l) => l.seq >= afterSeq)
              : fullSnap.logs;

          return {
            build: mapBuildRow(updated),
            logs: filteredLogs,
            totalLines: fullSnap.totalLines,
          };
        }

        return {
          build: mapBuildRow(build),
          logs: agentSnap.logs,
          totalLines: agentSnap.totalLines,
        };
      }
    } catch {
      // Agent disconnected mid-build; fall through to stored logs if any
    }
  }

  const stored = await readStoredLogLines(buildId);
  const filtered =
    afterSeq > 0 ? stored.filter((line) => line.seq >= afterSeq) : stored;

  return {
    build: mapBuildRow(build),
    logs: filtered,
    totalLines: stored.length,
  };
}

export async function cancelBuildExecution(
  buildId: string
): Promise<BuildDetailWithLogs | null> {
  const build = await prisma.build.findUnique({
    where: { id: buildId },
    include: {
      project: {
        select: { name: true, directory: true, targetArchitecture: true },
      },
    },
  });

  if (!build) {
    return null;
  }

  if (build.status === "QUEUED" || build.status === "RUNNING") {
    const { agentUrl, token } = getAgentCredentials();
    try {
      const res = await fetch(
        `${agentUrl}/builds/${encodeURIComponent(buildId)}/cancel`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        }
      );

      if (res.ok) {
        const snap = (await res.json()) as AgentBuildResponse;
        await persistLogLines(buildId, snap.logs);
        const counts = countCompilerIssues(snap.logs);

        const updated = await prisma.build.update({
          where: { id: buildId },
          data: {
            status: "CANCELLED",
            completedAt: snap.completedAt
              ? new Date(snap.completedAt)
              : new Date(),
            durationMs: snap.durationMs ?? Date.now() - build.startedAt.getTime(),
            exitCode: snap.exitCode,
            errorCount: counts.errorCount,
            warningCount: counts.warningCount,
            outputReference: getRelativeLogRef(buildId),
          },
          include: {
            project: {
              select: {
                name: true,
                directory: true,
                targetArchitecture: true,
              },
            },
          },
        });

        return {
          build: mapBuildRow(updated),
          logs: snap.logs,
          totalLines: snap.totalLines,
        };
      }
    } catch {
      // Mark cancelled in SQLite even if agent already exited
    }

    const updated = await prisma.build.update({
      where: { id: buildId },
      data: {
        status: "CANCELLED",
        completedAt: new Date(),
        durationMs: Date.now() - build.startedAt.getTime(),
      },
      include: {
        project: {
          select: { name: true, directory: true, targetArchitecture: true },
        },
      },
    });
    const stored = await readStoredLogLines(buildId);
    return {
      build: mapBuildRow(updated),
      logs: stored,
      totalLines: stored.length,
    };
  }

  const stored = await readStoredLogLines(buildId);
  return {
    build: mapBuildRow(build),
    logs: stored,
    totalLines: stored.length,
  };
}

export async function getRawDownloadableBuildLog(
  buildId: string
): Promise<{ filename: string; text: string } | null> {
  const build = await prisma.build.findUnique({
    where: { id: buildId },
    include: { project: { select: { name: true } } },
  });
  if (!build) {
    return null;
  }
  const detail = await getBuildDetailWithLogs(buildId, 0);
  const lines = detail?.logs ?? [];
  const header = [
    `# QNXForge Build Log`,
    `# Build ID: ${build.id}`,
    `# Project: ${build.project.name}`,
    `# Status: ${build.status}`,
    `# Target: ${build.targetVariant ?? "—"}`,
    `# Command: ${build.commandSummary ?? "—"}`,
    `# Started: ${build.startedAt.toISOString()}`,
    `# Exit Code: ${build.exitCode ?? "—"}`,
    "",
  ];
  const body = lines.map(
    (l) => `[${l.timestamp}] [${l.stream.toUpperCase()}] ${l.text}`
  );
  return {
    filename: `qnxforge-${build.project.name}-${build.id}.log`.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    ),
    text: [...header, ...body].join("\n"),
  };
}
