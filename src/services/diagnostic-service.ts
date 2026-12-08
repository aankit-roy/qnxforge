import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/database/prisma";
import { resolveSafeProjectChild } from "@/lib/utils/path-safety";
import type { BuildLogLine } from "@/types/build";
import type {
  DiagnosticAnalysisReport,
  DiagnosticCategory,
  DiagnosticSeverity,
  ParsedDiagnosticItem,
} from "@/types/diagnostics";

const GCC_WITH_COL_REGEX =
  /^(.+?):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.+)$/i;
const GCC_NO_COL_REGEX =
  /^(.+?):(\d+):\s*(fatal error|error|warning|note):\s*(.+)$/i;
const LD_LINE_REGEX = /^(?:.*\/)?(?:nto[a-z0-9_]+-)?ld(?:\.exe)?:\s*(.+)$/i;
const QCC_OPTION_REGEX =
  /^(?:cc|qcc|q\+\+|ntox86_64-gcc|ntoaarch64-gcc):\s*(.+)$/i;

function classifyCategory(
  message: string,
  severity: DiagnosticSeverity
): DiagnosticCategory {
  const lower = message.toLowerCase();

  if (
    lower.includes("no such file or directory") ||
    lower.includes("file not found")
  ) {
    if (lower.includes("-i") || lower.includes("include")) {
      return "Include Path Problem";
    }
    return "Missing Header";
  }
  if (lower.includes("undefined reference to")) {
    return "Undefined Reference";
  }
  if (lower.includes("cannot find -l") || lower.includes("unable to find library")) {
    return "Missing Dependency";
  }
  if (
    lower.includes("multiple definition") ||
    lower.includes("ld returned") ||
    lower.includes("relocation")
  ) {
    return "Linker Error";
  }
  if (
    lower.includes("unknown option") ||
    lower.includes("unrecognized command-line option") ||
    lower.includes("unrecognized option")
  ) {
    return "Unsupported Compiler Option";
  }
  if (
    lower.includes("qnx_host") ||
    lower.includes("qnx_target") ||
    lower.includes("cannot find variant") ||
    lower.includes("no rule to make target")
  ) {
    return "Configuration Issue";
  }

  if (severity === "warning") return "Compiler Warning";
  if (severity === "note") return "Compiler Note";
  return "Compilation Error";
}

function normalizeSourcePath(
  rawFile: string,
  projectDirectory: string | null
): string {
  const cleaned = rawFile.trim().replace(/\\/g, "/");
  if (!projectDirectory) {
    return cleaned;
  }
  const normalizedProj = path.resolve(projectDirectory).replace(/\\/g, "/");
  if (cleaned.toLowerCase().startsWith(`${normalizedProj.toLowerCase()}/`)) {
    return cleaned.slice(normalizedProj.length + 1);
  }
  return cleaned;
}

export function parseCompilerLogLines(
  logs: BuildLogLine[],
  options?: {
    buildId?: string | null;
    exitCode?: number | null;
    projectDirectory?: string | null;
  }
): DiagnosticAnalysisReport {
  const diagnostics: ParsedDiagnosticItem[] = [];
  const rawUnrecognizedLines: string[] = [];

  for (const entry of logs) {
    if (entry.stream === "system") continue;
    const line = entry.text.trim();
    if (!line) continue;

    const colMatch = line.match(GCC_WITH_COL_REGEX);
    if (colMatch) {
      const [, rawFile, lineNum, colNum, rawSev, message] = colMatch;
      const severity: DiagnosticSeverity =
        rawSev.toLowerCase().includes("error")
          ? "error"
          : rawSev.toLowerCase() === "warning"
          ? "warning"
          : "note";
      diagnostics.push({
        severity,
        category: classifyCategory(message, severity),
        message: message.trim(),
        rawLine: entry.text,
        filePath: normalizeSourcePath(
          rawFile,
          options?.projectDirectory ?? null
        ),
        line: Number.parseInt(lineNum, 10),
        column: Number.parseInt(colNum, 10),
      });
      continue;
    }

    const noColMatch = line.match(GCC_NO_COL_REGEX);
    if (noColMatch) {
      const [, rawFile, lineNum, rawSev, message] = noColMatch;
      const severity: DiagnosticSeverity =
        rawSev.toLowerCase().includes("error")
          ? "error"
          : rawSev.toLowerCase() === "warning"
          ? "warning"
          : "note";
      diagnostics.push({
        severity,
        category: classifyCategory(message, severity),
        message: message.trim(),
        rawLine: entry.text,
        filePath: normalizeSourcePath(
          rawFile,
          options?.projectDirectory ?? null
        ),
        line: Number.parseInt(lineNum, 10),
        column: null,
      });
      continue;
    }

    const ldMatch = line.match(LD_LINE_REGEX);
    if (ldMatch) {
      const msg = ldMatch[1].trim();
      diagnostics.push({
        severity: msg.toLowerCase().includes("warning") ? "warning" : "error",
        category: classifyCategory(msg, "error"),
        message: msg,
        rawLine: entry.text,
        filePath: null,
        line: null,
        column: null,
      });
      continue;
    }

    if (line.toLowerCase().includes("undefined reference to")) {
      diagnostics.push({
        severity: "error",
        category: "Undefined Reference",
        message: line,
        rawLine: entry.text,
        filePath: null,
        line: null,
        column: null,
      });
      continue;
    }

    const qccMatch = line.match(QCC_OPTION_REGEX);
    if (qccMatch) {
      const msg = qccMatch[1].trim();
      const sev: DiagnosticSeverity = msg.toLowerCase().includes("warning")
        ? "warning"
        : "error";
      diagnostics.push({
        severity: sev,
        category: classifyCategory(msg, sev),
        message: msg,
        rawLine: entry.text,
        filePath: null,
        line: null,
        column: null,
      });
      continue;
    }

    if (line.startsWith("make: ***")) {
      diagnostics.push({
        severity: "error",
        category: "Build Rule Error",
        message: line,
        rawLine: entry.text,
        filePath: "Makefile",
        line: null,
        column: null,
      });
      continue;
    }

    // Keep unrecognized stderr lines (or suspicious stdout lines) intact as raw output
    if (entry.stream === "stderr") {
      rawUnrecognizedLines.push(entry.text);
    }
  }

  const totalErrors = diagnostics.filter((d) => d.severity === "error").length;
  const totalWarnings = diagnostics.filter(
    (d) => d.severity === "warning"
  ).length;
  const totalNotes = diagnostics.filter((d) => d.severity === "note").length;

  const criticalIssues = Array.from(
    new Set(
      diagnostics
        .filter((d) => d.severity === "error")
        .slice(0, 5)
        .map(
          (d) =>
            `${d.category}${d.filePath ? ` (${d.filePath}${d.line ? `:${d.line}` : ""})` : ""}: ${d.message}`
        )
    )
  );

  const suggestedNextSteps: string[] = [];
  const categories = new Set(diagnostics.map((d) => d.category));
  if (categories.has("Missing Header") || categories.has("Include Path Problem")) {
    suggestedNextSteps.push(
      "Verify #include header spelling and ensure required -I include directories exist in project configuration."
    );
  }
  if (categories.has("Undefined Reference") || categories.has("Missing Dependency")) {
    suggestedNextSteps.push(
      "Check linker library flags (-l<lib>) and object linkage order in your Makefile or qcc command."
    );
  }
  if (categories.has("Unsupported Compiler Option") || categories.has("Configuration Issue")) {
    suggestedNextSteps.push(
      "Run Configuration Validator (/configuration) and confirm QNX_HOST / QNX_TARGET and -V target variant."
    );
  }
  if (categories.has("Compilation Error")) {
    suggestedNextSteps.push(
      "Inspect the highlighted source file and line in Monaco Editor below to resolve the C/C++ syntax or type error."
    );
  }
  if (suggestedNextSteps.length === 0 && totalErrors === 0 && totalWarnings === 0) {
    suggestedNextSteps.push(
      options?.exitCode === 0
        ? "No compiler errors or warnings detected in this build."
        : "No structured compiler lines matched; inspect raw compiler output for details."
    );
  }

  return {
    buildId: options?.buildId ?? null,
    exitCode: options?.exitCode ?? null,
    totalErrors,
    totalWarnings,
    totalNotes,
    criticalIssues,
    suggestedNextSteps,
    diagnostics,
    rawUnrecognizedLines,
  };
}

export async function persistBuildDiagnostics(
  buildId: string,
  logs: BuildLogLine[],
  projectDirectory?: string | null,
  exitCode?: number | null
): Promise<DiagnosticAnalysisReport> {
  const report = parseCompilerLogLines(logs, {
    buildId,
    exitCode,
    projectDirectory,
  });

  await prisma.$transaction([
    prisma.diagnostic.deleteMany({ where: { buildId } }),
    ...(report.diagnostics.length > 0
      ? [
          prisma.diagnostic.createMany({
            data: report.diagnostics.map((d) => ({
              buildId,
              severity: d.severity,
              category: d.category,
              message: d.message,
              rawLine: d.rawLine,
              filePath: d.filePath,
              line: d.line,
              column: d.column,
            })),
          }),
        ]
      : []),
    prisma.build.update({
      where: { id: buildId },
      data: {
        errorCount: report.totalErrors,
        warningCount: report.totalWarnings,
      },
    }),
  ]);

  const saved = await prisma.diagnostic.findMany({
    where: { buildId },
    orderBy: { id: "asc" },
  });

  return {
    ...report,
    diagnostics: saved.map((row) => ({
      id: row.id,
      buildId: row.buildId,
      severity: row.severity as DiagnosticSeverity,
      category: row.category as DiagnosticCategory,
      message: row.message,
      rawLine: row.rawLine ?? row.message,
      filePath: row.filePath,
      line: row.line,
      column: row.column,
    })),
  };
}

export async function readLogLinesFromDisk(
  buildId: string
): Promise<BuildLogLine[]> {
  const safeId = buildId.replace(/[^a-zA-Z0-9_-]/g, "");
  const logPath = path.resolve(
    process.cwd(),
    ".qnxforge",
    "logs",
    `${safeId}.jsonl`
  );
  try {
    const raw = await fs.readFile(logPath, "utf-8");
    const items: BuildLogLine[] = [];
    for (const row of raw.split(/\r?\n/)) {
      if (!row.trim()) continue;
      try {
        items.push(JSON.parse(row) as BuildLogLine);
      } catch {
        // Ignore malformed row
      }
    }
    return items;
  } catch {
    return [];
  }
}

export async function getDiagnosticsReportForBuild(
  buildId: string
): Promise<DiagnosticAnalysisReport | null> {
  const build = await prisma.build.findUnique({
    where: { id: buildId },
    include: {
      project: { select: { directory: true } },
      diagnostics: { orderBy: { id: "asc" } },
    },
  });
  if (!build) {
    return null;
  }

  const logs = await readLogLinesFromDisk(buildId);
  const parsedFromDisk = parseCompilerLogLines(logs, {
    buildId,
    exitCode: build.exitCode,
    projectDirectory: build.project.directory,
  });

  if (build.diagnostics.length === 0 && parsedFromDisk.diagnostics.length > 0) {
    return persistBuildDiagnostics(
      buildId,
      logs,
      build.project.directory,
      build.exitCode
    );
  }

  return {
    ...parsedFromDisk,
    diagnostics: build.diagnostics.map((row) => ({
      id: row.id,
      buildId: row.buildId,
      severity: row.severity as DiagnosticSeverity,
      category: row.category as DiagnosticCategory,
      message: row.message,
      rawLine: row.rawLine ?? row.message,
      filePath: row.filePath,
      line: row.line,
      column: row.column,
    })),
  };
}

export async function readDiagnosticSourceFile(
  buildId: string,
  relativeFilePath: string
): Promise<{ filePath: string; content: string } | null> {
  const build = await prisma.build.findUnique({
    where: { id: buildId },
    include: { project: { select: { directory: true } } },
  });
  if (!build) return null;

  const target = resolveSafeProjectChild(
    build.project.directory,
    relativeFilePath
  );
  if (!target) return null;

  try {
    const stat = await fs.stat(target);
    if (!stat.isFile() || stat.size > 512 * 1024) return null;
    const content = await fs.readFile(target, "utf-8");
    return { filePath: relativeFilePath, content };
  } catch {
    return null;
  }
}
