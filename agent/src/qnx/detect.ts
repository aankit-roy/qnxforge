import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export interface DetectedQnxInstallation {
  path: string;
  hasEnvScript: boolean;
  hasQcc: boolean;
  hasMake: boolean;
  targetArchitectures: string[];
}

export interface EnvironmentDiagnosticCheck {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export interface QnxEnvironmentReport {
  agentOnline: true;
  toolchainAvailable: boolean;
  environmentConfigured: boolean;
  sdpVersion: string | null;
  qnxBasePath: string | null;
  qnxHost: string | null;
  qnxTarget: string | null;
  qccPath: string | null;
  qppPath: string | null;
  makePath: string | null;
  qccVersion: string | null;
  makeVersion: string | null;
  availableTargets: { name: string; isDefault: boolean }[];
  targetArchitectures: string[];
  detectedInstallations: DetectedQnxInstallation[];
  checks: EnvironmentDiagnosticCheck[];
  verifiedAt: string;
}

const KNOWN_WINDOWS_CANDIDATES = [
  "C:\\QNX\\qnx800_2",
  "C:\\QNX\\qnx800",
  "C:\\qnx800",
  path.join(os.homedir(), "qnx800"),
];

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function listSubdirectories(dirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
}

async function inspectInstallation(
  basePath: string
): Promise<DetectedQnxInstallation | null> {
  if (!(await pathExists(basePath))) {
    return null;
  }
  const envScript = path.join(basePath, "qnxsdp-env.bat");
  const qccPath = path.join(
    basePath,
    "host",
    "win64",
    "x86_64",
    "usr",
    "bin",
    "qcc.exe"
  );
  const makePath = path.join(
    basePath,
    "host",
    "win64",
    "x86_64",
    "usr",
    "bin",
    "make.exe"
  );
  const targetDir = path.join(basePath, "target", "qnx");

  const [hasEnvScript, hasQcc, hasMake, targetEntries] = await Promise.all([
    pathExists(envScript),
    pathExists(qccPath),
    pathExists(makePath),
    listSubdirectories(targetDir),
  ]);

  if (!hasEnvScript && !hasQcc) {
    return null;
  }

  const targetArchitectures = targetEntries.filter((name) =>
    ["aarch64le", "x86_64"].includes(name)
  );

  return {
    path: path.resolve(basePath),
    hasEnvScript,
    hasQcc,
    hasMake,
    targetArchitectures,
  };
}

export async function discoverQnxInstallations(
  preferredPaths: string[] = []
): Promise<DetectedQnxInstallation[]> {
  const candidates = new Set<string>();
  for (const p of preferredPaths) {
    if (p && p.trim()) {
      candidates.add(path.resolve(p.trim()));
    }
  }
  if (process.env.QNX_BASE) {
    candidates.add(path.resolve(process.env.QNX_BASE));
  }
  // Scan C:\QNX\* subdirectories dynamically in addition to known defaults
  const cQnxDirs = await listSubdirectories("C:\\QNX");
  for (const sub of cQnxDirs) {
    candidates.add(path.join("C:\\QNX", sub));
  }
  for (const known of KNOWN_WINDOWS_CANDIDATES) {
    candidates.add(path.resolve(known));
  }

  const found: DetectedQnxInstallation[] = [];
  for (const candidate of candidates) {
    const info = await inspectInstallation(candidate);
    if (info) {
      found.push(info);
    }
  }
  return found;
}

function toPosixSlashes(winPath: string): string {
  return winPath.replace(/\\/g, "/").replace(/\/+$/, "");
}

export function buildSanitizedQnxEnv(qnxBasePath: string): {
  qnxHost: string;
  qnxTarget: string;
  env: NodeJS.ProcessEnv;
} {
  const posixBase = toPosixSlashes(qnxBasePath);
  const qnxTarget = `${posixBase}/target/qnx`;
  const qnxHost = `${posixBase}/host/win64/x86_64`;
  const qnxConfig = path.join(os.homedir(), ".qnx");

  const env: NodeJS.ProcessEnv = {
    NODE_ENV: process.env.NODE_ENV ?? "production",
    SYSTEMROOT: process.env.SYSTEMROOT ?? "C:\\Windows",
    WINDIR: process.env.WINDIR ?? "C:\\Windows",
    USERPROFILE: process.env.USERPROFILE ?? os.homedir(),
    TEMP: process.env.TEMP ?? os.tmpdir(),
    TMP: process.env.TMP ?? os.tmpdir(),
    TMPDIR: process.env.TMP ?? os.tmpdir(),
    QNX_BASE: posixBase,
    QNX_TARGET: qnxTarget,
    QNX_HOST: qnxHost,
    QNX_CONFIGURATION_EXCLUSIVE: qnxConfig,
    QNX_CONFIGURATION: qnxConfig,
    MAKEFLAGS: `-I${qnxTarget}/usr/include`,
    PYTHONDONTWRITEBYTECODE: "1",
    PATH: `${qnxHost}/usr/bin;${posixBase}/host/common/bin;${process.env.PATH ?? ""}`,
  };

  return { qnxHost, qnxTarget, env };
}

function runSpawnSafe(
  executable: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  timeoutMs = 10000
): Promise<{ exitCode: number | null; stdout: string; stderr: string; error?: string }> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let finished = false;
    const MAX_BYTES = 128 * 1024;

    const child = spawn(executable, args, {
      shell: false,
      windowsHide: true,
      env,
    });

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        child.kill();
        resolve({
          exitCode: null,
          stdout,
          stderr,
          error: `Timed out after ${timeoutMs}ms`,
        });
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < MAX_BYTES) {
        stdout += chunk.toString("utf-8");
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < MAX_BYTES) {
        stderr += chunk.toString("utf-8");
      }
    });

    child.on("error", (err) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve({
          exitCode: null,
          stdout,
          stderr,
          error: err.message,
        });
      }
    });

    child.on("close", (code) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve({ exitCode: code, stdout, stderr });
      }
    });
  });
}

function parseQccTargets(output: string): {
  targets: { name: string; isDefault: boolean }[];
  compilerVersion: string | null;
} {
  const targets: { name: string; isDefault: boolean }[] = [];
  let compilerVersion: string | null = null;

  for (const rawLine of output.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("cc:")) {
      continue;
    }
    const isDefault = trimmed.includes("(default)");
    const name = trimmed.replace("(default)", "").trim();
    if (name.includes(",gcc_nto")) {
      targets.push({ name, isDefault });
      if (!compilerVersion) {
        compilerVersion = name.split(",")[0] ?? null;
      }
    }
  }

  return { targets, compilerVersion };
}

export async function verifyQnxEnvironment(options: {
  requestedBasePath?: string;
  defaultBasePath: string;
}): Promise<QnxEnvironmentReport> {
  const verifiedAt = new Date().toISOString();
  const preferred = [
    ...(options.requestedBasePath ? [options.requestedBasePath] : []),
    options.defaultBasePath,
  ];
  const detectedInstallations = await discoverQnxInstallations(preferred);

  const selectedBase = options.requestedBasePath
    ? path.resolve(options.requestedBasePath)
    : detectedInstallations[0]?.path ?? path.resolve(options.defaultBasePath);

  const checks: EnvironmentDiagnosticCheck[] = [];
  const baseExists = await pathExists(selectedBase);

  if (!baseExists) {
    checks.push({
      id: "sdp-root",
      label: "QNX SDP Base Directory",
      status: "fail",
      detail: `Directory not found: ${selectedBase}`,
    });
    return {
      agentOnline: true,
      toolchainAvailable: false,
      environmentConfigured: false,
      sdpVersion: null,
      qnxBasePath: selectedBase,
      qnxHost: null,
      qnxTarget: null,
      qccPath: null,
      qppPath: null,
      makePath: null,
      qccVersion: null,
      makeVersion: null,
      availableTargets: [],
      targetArchitectures: [],
      detectedInstallations,
      checks,
      verifiedAt,
    };
  }

  checks.push({
    id: "sdp-root",
    label: "QNX SDP Base Directory",
    status: "pass",
    detail: selectedBase,
  });

  const envScriptPath = path.join(selectedBase, "qnxsdp-env.bat");
  const hasEnvScript = await pathExists(envScriptPath);
  checks.push({
    id: "env-script",
    label: "qnxsdp-env.bat",
    status: hasEnvScript ? "pass" : "warn",
    detail: hasEnvScript
      ? `Found at ${envScriptPath}`
      : "qnxsdp-env.bat not found; using standard QNX SDP 8.0 layout",
  });

  const { qnxHost, qnxTarget, env } = buildSanitizedQnxEnv(selectedBase);
  const hostExists = await pathExists(qnxHost);
  const targetExists = await pathExists(qnxTarget);

  checks.push({
    id: "qnx-host",
    label: "QNX_HOST",
    status: hostExists ? "pass" : "fail",
    detail: hostExists ? qnxHost : `Missing QNX_HOST directory: ${qnxHost}`,
  });

  checks.push({
    id: "qnx-target",
    label: "QNX_TARGET",
    status: targetExists ? "pass" : "fail",
    detail: targetExists
      ? qnxTarget
      : `Missing QNX_TARGET directory: ${qnxTarget}`,
  });

  const qccPath = path.join(selectedBase, "host", "win64", "x86_64", "usr", "bin", "qcc.exe");
  const qppPath = path.join(selectedBase, "host", "win64", "x86_64", "usr", "bin", "q++.exe");
  const makePath = path.join(selectedBase, "host", "win64", "x86_64", "usr", "bin", "make.exe");

  const [hasQcc, hasQpp, hasMake] = await Promise.all([
    pathExists(qccPath),
    pathExists(qppPath),
    pathExists(makePath),
  ]);

  let availableTargets: { name: string; isDefault: boolean }[] = [];
  let qccVersion: string | null = null;

  if (hasQcc) {
    const qccRes = await runSpawnSafe(qccPath, ["-V"], env);
    const combined = `${qccRes.stdout}\n${qccRes.stderr}`;
    const parsed = parseQccTargets(combined);
    availableTargets = parsed.targets;
    qccVersion = parsed.compilerVersion
      ? `qcc (GCC ${parsed.compilerVersion})`
      : qccRes.exitCode === 0
      ? "qcc verified"
      : null;

    checks.push({
      id: "qcc",
      label: "qcc Compiler",
      status: qccRes.exitCode === 0 && availableTargets.length > 0 ? "pass" : "fail",
      detail:
        qccRes.exitCode === 0
          ? `${qccPath} (${availableTargets.length} targets)`
          : qccRes.error ?? `qcc -V exited with code ${qccRes.exitCode}`,
    });
  } else {
    checks.push({
      id: "qcc",
      label: "qcc Compiler",
      status: "fail",
      detail: `qcc.exe not found at ${qccPath}`,
    });
  }

  let makeVersion: string | null = null;
  if (hasMake) {
    const makeRes = await runSpawnSafe(makePath, ["--version"], env);
    const firstLine = makeRes.stdout.split(/\r?\n/)[0]?.trim() ?? "";
    makeVersion = firstLine || null;
    checks.push({
      id: "make",
      label: "GNU Make",
      status: makeRes.exitCode === 0 ? "pass" : "warn",
      detail: firstLine || `make.exe exited with ${makeRes.exitCode}`,
    });
  } else {
    checks.push({
      id: "make",
      label: "GNU Make",
      status: "warn",
      detail: `make.exe not found at ${makePath}`,
    });
  }

  const targetDirs = await listSubdirectories(path.join(selectedBase, "target", "qnx"));
  const targetArchitectures = targetDirs.filter((d) =>
    ["aarch64le", "x86_64"].includes(d)
  );

  const toolchainAvailable = hasQcc && availableTargets.length > 0;
  const environmentConfigured = hostExists && targetExists && toolchainAvailable;

  return {
    agentOnline: true,
    toolchainAvailable,
    environmentConfigured,
    sdpVersion: environmentConfigured ? "QNX SDP 8.0" : null,
    qnxBasePath: selectedBase,
    qnxHost,
    qnxTarget,
    qccPath: hasQcc ? qccPath : null,
    qppPath: hasQpp ? qppPath : null,
    makePath: hasMake ? makePath : null,
    qccVersion,
    makeVersion,
    availableTargets,
    targetArchitectures,
    detectedInstallations,
    checks,
    verifiedAt,
  };
}
