import { spawn, type ChildProcessByStdio } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { buildSanitizedQnxEnv, verifyQnxEnvironment } from "../qnx/detect.js";
import { validateSafeLocalDirectoryInput } from "../security/auth.js";

export type AgentBuildMode = "make" | "qcc" | "qpp";
export type AgentBuildAction = "build" | "clean" | "rebuild";
export type AgentBuildStatus =
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELLED"
  | "TIMED_OUT";

export interface AgentLogLine {
  seq: number;
  timestamp: string;
  stream: "stdout" | "stderr" | "system";
  text: string;
}

export interface AgentBuildSnapshot {
  buildId: string;
  status: AgentBuildStatus;
  projectDirectory: string;
  qnxBasePath: string;
  mode: AgentBuildMode;
  action: AgentBuildAction;
  targetVariant: string;
  commandSummary: string;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  exitCode: number | null;
  totalLines: number;
  logs: AgentLogLine[];
}

export interface StartBuildRequest {
  buildId: string;
  projectDirectory: string;
  qnxBasePath?: string;
  mode: AgentBuildMode;
  action: AgentBuildAction;
  targetVariant: string;
  flags?: string[];
  timeoutMs?: number;
}

interface InternalBuildJob {
  buildId: string;
  status: AgentBuildStatus;
  projectDirectory: string;
  qnxBasePath: string;
  mode: AgentBuildMode;
  action: AgentBuildAction;
  targetVariant: string;
  commandSummary: string;
  startedAt: string;
  startedAtMs: number;
  completedAt: string | null;
  durationMs: number | null;
  exitCode: number | null;
  logs: AgentLogLine[];
  nextSeq: number;
  child: ChildProcessByStdio<null, Readable, Readable> | null;
  timer: ReturnType<typeof setTimeout> | null;
}

const PROTECTED_DIRS = [
  "c:\\windows",
  "c:\\program files",
  "c:\\program files (x86)",
  "c:\\programdata",
  "c:\\qnx",
  "c:\\qnx-workspace",
];

const ALLOWED_COMPILER_FLAGS = new Set([
  "-Wall",
  "-Wextra",
  "-Werror",
  "-g",
  "-O0",
  "-O1",
  "-O2",
  "-O3",
  "-std=c11",
  "-std=c17",
  "-std=c++17",
  "-std=c++20",
]);

const TARGET_VARIANT_REGEX =
  /^[0-9.]+,gcc_nto(x86_64|aarch64le)(_cxx|_gpp)?$/;

const MAX_LOG_LINES = 8000;
const MAX_STORED_JOBS = 50;

const jobs = new Map<string, InternalBuildJob>();

function pruneOldJobs() {
  if (jobs.size <= MAX_STORED_JOBS) {
    return;
  }
  for (const [id, job] of jobs.entries()) {
    if (job.status !== "RUNNING") {
      jobs.delete(id);
      if (jobs.size <= MAX_STORED_JOBS) {
        break;
      }
    }
  }
}

function appendLogLine(
  job: InternalBuildJob,
  stream: AgentLogLine["stream"],
  text: string
) {
  if (job.logs.length >= MAX_LOG_LINES) {
    if (job.logs.length === MAX_LOG_LINES) {
      job.logs.push({
        seq: job.nextSeq++,
        timestamp: new Date().toISOString(),
        stream: "system",
        text: "[qnxforge-agent] In-memory log buffer limit reached; additional lines truncated.",
      });
    }
    return;
  }
  job.logs.push({
    seq: job.nextSeq++,
    timestamp: new Date().toISOString(),
    stream,
    text,
  });
}

function killWindowsProcessTree(pid: number) {
  try {
    spawn("taskkill", ["/PID", String(pid), "/T", "/F"], {
      shell: false,
      windowsHide: true,
    });
  } catch {
    // Ignore errors if process already exited
  }
}

async function collectProjectSources(
  projectDirectory: string,
  mode: "qcc" | "qpp"
): Promise<string[]> {
  const extensions =
    mode === "qpp" ? new Set([".cpp", ".cc", ".cxx"]) : new Set([".c"]);
  const found: string[] = [];

  async function scanDir(dir: string, relBase: string, depth: number) {
    if (depth > 2) return;
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (
        entry.name === "build" ||
        entry.name === ".git" ||
        entry.name === "node_modules"
      ) {
        continue;
      }
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await scanDir(path.join(dir, entry.name), rel, depth + 1);
      } else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
        found.push(rel);
      }
    }
  }

  await scanDir(projectDirectory, "", 0);
  return found;
}

function toSnapshot(job: InternalBuildJob, afterSeq = 0): AgentBuildSnapshot {
  const logs =
    afterSeq > 0 ? job.logs.filter((line) => line.seq >= afterSeq) : job.logs;

  return {
    buildId: job.buildId,
    status: job.status,
    projectDirectory: job.projectDirectory,
    qnxBasePath: job.qnxBasePath,
    mode: job.mode,
    action: job.action,
    targetVariant: job.targetVariant,
    commandSummary: job.commandSummary,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    durationMs: job.durationMs,
    exitCode: job.exitCode,
    totalLines: job.logs.length,
    logs,
  };
}

export async function startQnxBuild(
  req: StartBuildRequest,
  defaultQnxBase: string
): Promise<AgentBuildSnapshot> {
  if (!req.buildId || !/^[a-zA-Z0-9_-]{4,64}$/.test(req.buildId)) {
    throw new Error("Invalid buildId.");
  }

  if (jobs.has(req.buildId)) {
    throw new Error(`Build ${req.buildId} already exists.`);
  }

  const dirCheck = validateSafeLocalDirectoryInput(req.projectDirectory);
  if (!dirCheck.ok) {
    throw new Error(dirCheck.error);
  }
  const projectDirectory = dirCheck.normalized;
  const lowerDir = projectDirectory.toLowerCase();
  for (const blocked of PROTECTED_DIRS) {
    if (lowerDir === blocked || lowerDir.startsWith(`${blocked}\\`)) {
      throw new Error(`Refusing to execute build in protected directory: ${projectDirectory}`);
    }
  }

  const dirStat = await fs.stat(projectDirectory).catch(() => null);
  if (!dirStat || !dirStat.isDirectory()) {
    throw new Error(`Project directory does not exist: ${projectDirectory}`);
  }

  const envReport = await verifyQnxEnvironment({
    requestedBasePath: req.qnxBasePath,
    defaultBasePath: defaultQnxBase,
  });

  if (!envReport.environmentConfigured || !envReport.qnxBasePath) {
    throw new Error(
      "QNX SDP 8.0 toolchain is not configured or qcc.exe is unavailable."
    );
  }

  if (!TARGET_VARIANT_REGEX.test(req.targetVariant)) {
    throw new Error(`Unsupported target variant format: ${req.targetVariant}`);
  }

  const verifiedTargetNames = new Set(
    envReport.availableTargets.map((t) => t.name)
  );
  if (!verifiedTargetNames.has(req.targetVariant)) {
    throw new Error(
      `Target variant "${req.targetVariant}" is not available in installed qcc -V targets.`
    );
  }

  const sanitizedFlags = (req.flags ?? []).filter((flag) =>
    ALLOWED_COMPILER_FLAGS.has(flag)
  );

  const { env } = buildSanitizedQnxEnv(envReport.qnxBasePath);

  let executable: string;
  let args: string[];

  if (req.mode === "make") {
    if (!envReport.makePath) {
      throw new Error("QNX GNU Make (make.exe) was not found.");
    }
    const hasMakefile = await fs
      .access(path.join(projectDirectory, "Makefile"))
      .then(() => true)
      .catch(() => false);
    if (!hasMakefile) {
      throw new Error(
        `No Makefile found in ${projectDirectory}. Switch Build Mode to Direct qcc/q++ or add a Makefile.`
      );
    }

    executable = envReport.makePath;
    const makeTargets =
      req.action === "clean"
        ? ["clean"]
        : req.action === "rebuild"
        ? ["clean", "all"]
        : ["all"];

    const hasCommonMk = await fs
      .access(path.join(projectDirectory, "common.mk"))
      .then(() => true)
      .catch(() => false);
    const makefileText = await fs
      .readFile(path.join(projectDirectory, "Makefile"), "utf-8")
      .catch(() => "");
    const isQnxRecursive =
      hasCommonMk || /\brecurse\.mk\b|\bqtargets\.mk\b/.test(makefileText);

    if (isQnxRecursive) {
      const cpu = req.targetVariant.includes("aarch64") ? "aarch64" : "x86_64";
      args = [`CPULIST=${cpu}`, ...makeTargets];
    } else {
      args = [`TARGET_VARIANT=${req.targetVariant}`];
      if (sanitizedFlags.length > 0 && req.action !== "clean") {
        args.push(`CFLAGS=${sanitizedFlags.join(" ")}`);
      }
      args.push(...makeTargets);
    }
  } else {
    const compilerPath =
      req.mode === "qpp" ? envReport.qppPath : envReport.qccPath;
    if (!compilerPath) {
      throw new Error(`${req.mode} compiler executable not found.`);
    }

    const archSubdir = req.targetVariant.includes("aarch64le")
      ? "aarch64le"
      : "x86_64";
    const outDirRel = path.join("build", archSubdir);
    const outDirAbs = path.join(projectDirectory, outDirRel);

    if (req.action === "clean") {
      await fs.rm(path.join(projectDirectory, "build"), {
        recursive: true,
        force: true,
      });
      const now = new Date().toISOString();
      const cleanJob: InternalBuildJob = {
        buildId: req.buildId,
        status: "SUCCESS",
        projectDirectory,
        qnxBasePath: envReport.qnxBasePath,
        mode: req.mode,
        action: req.action,
        targetVariant: req.targetVariant,
        commandSummary: `clean ${outDirRel}`,
        startedAt: now,
        startedAtMs: Date.now(),
        completedAt: now,
        durationMs: 0,
        exitCode: 0,
        logs: [
          {
            seq: 1,
            timestamp: now,
            stream: "system",
            text: `Cleaned build output directory under ${projectDirectory}\\build`,
          },
        ],
        nextSeq: 2,
        child: null,
        timer: null,
      };
      jobs.set(req.buildId, cleanJob);
      pruneOldJobs();
      return toSnapshot(cleanJob);
    }

    const sources = await collectProjectSources(projectDirectory, req.mode);
    if (sources.length === 0) {
      throw new Error(
        `No ${req.mode === "qpp" ? "C++" : "C"} source files found in ${projectDirectory}.`
      );
    }

    if (req.action === "rebuild") {
      await fs.rm(outDirAbs, { recursive: true, force: true });
    }
    await fs.mkdir(outDirAbs, { recursive: true });

    const outBinRel = path.posix.join("build", archSubdir, "qnx_app");
    executable = compilerPath;
    args = [`-V${req.targetVariant}`, ...sanitizedFlags, "-o", outBinRel, ...sources];
  }

  const commandSummary = `${path.basename(executable)} ${args.join(" ")}`;
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();
  const timeoutMs = Math.min(
    600_000,
    Math.max(5_000, req.timeoutMs ?? 120_000)
  );

  const job: InternalBuildJob = {
    buildId: req.buildId,
    status: "RUNNING",
    projectDirectory,
    qnxBasePath: envReport.qnxBasePath,
    mode: req.mode,
    action: req.action,
    targetVariant: req.targetVariant,
    commandSummary,
    startedAt,
    startedAtMs,
    completedAt: null,
    durationMs: null,
    exitCode: null,
    logs: [],
    nextSeq: 1,
    child: null,
    timer: null,
  };

  appendLogLine(
    job,
    "system",
    `[qnxforge-agent] cwd=${projectDirectory} | QNX_BASE=${envReport.qnxBasePath}`
  );
  appendLogLine(job, "system", `[qnxforge-agent] exec: ${commandSummary}`);

  const child = spawn(executable, args, {
    cwd: projectDirectory,
    shell: false,
    windowsHide: true,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  job.child = child;
  jobs.set(req.buildId, job);
  pruneOldJobs();

  const attachLineReader = (
    stream: Readable,
    streamKind: "stdout" | "stderr"
  ) => {
    let remainder = "";
    stream.on("data", (chunk: Buffer) => {
      remainder += chunk.toString("utf-8");
      const parts = remainder.split(/\r?\n/);
      remainder = parts.pop() ?? "";
      for (const line of parts) {
        appendLogLine(job, streamKind, line);
      }
    });
    stream.on("end", () => {
      if (remainder.length > 0) {
        appendLogLine(job, streamKind, remainder);
        remainder = "";
      }
    });
  };

  attachLineReader(child.stdout, "stdout");
  attachLineReader(child.stderr, "stderr");

  job.timer = setTimeout(() => {
    if (job.status !== "RUNNING") return;
    job.status = "TIMED_OUT";
    appendLogLine(
      job,
      "system",
      `[qnxforge-agent] Build timed out after ${Math.round(timeoutMs / 1000)}s. Terminating process...`
    );
    if (child.pid) {
      killWindowsProcessTree(child.pid);
    } else {
      child.kill();
    }
  }, timeoutMs);

  child.on("error", (err) => {
    if (job.timer) {
      clearTimeout(job.timer);
      job.timer = null;
    }
    if (job.status === "RUNNING") {
      job.status = "FAILED";
    }
    job.completedAt = new Date().toISOString();
    job.durationMs = Date.now() - job.startedAtMs;
    job.child = null;
    appendLogLine(job, "stderr", `[qnxforge-agent] Process spawn error: ${err.message}`);
  });

  child.on("close", (code) => {
    if (job.timer) {
      clearTimeout(job.timer);
      job.timer = null;
    }
    job.exitCode = code;
    job.completedAt = new Date().toISOString();
    job.durationMs = Date.now() - job.startedAtMs;
    job.child = null;
    if (job.status === "RUNNING") {
      job.status = code === 0 ? "SUCCESS" : "FAILED";
    }
    appendLogLine(
      job,
      "system",
      `[qnxforge-agent] Process exited with code ${code ?? "null"} (${job.status}) in ${job.durationMs}ms`
    );
  });

  return toSnapshot(job);
}

export function getAgentBuildStatus(
  buildId: string,
  afterSeq = 0
): AgentBuildSnapshot | null {
  const job = jobs.get(buildId);
  if (!job) {
    return null;
  }
  return toSnapshot(job, afterSeq);
}

export function cancelAgentBuild(buildId: string): AgentBuildSnapshot | null {
  const job = jobs.get(buildId);
  if (!job) {
    return null;
  }
  if (job.status === "RUNNING") {
    job.status = "CANCELLED";
    if (job.timer) {
      clearTimeout(job.timer);
      job.timer = null;
    }
    appendLogLine(
      job,
      "system",
      "[qnxforge-agent] Build cancelled by developer. Terminating process..."
    );
    if (job.child?.pid) {
      killWindowsProcessTree(job.child.pid);
    } else {
      job.child?.kill();
    }
  }
  return toSnapshot(job);
}
