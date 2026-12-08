import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { validateSafeLocalDirectoryInput } from "../security/auth.js";
import { buildSanitizedQnxEnv, verifyQnxEnvironment } from "./detect.js";

export interface InspectedQnxArtifact {
  relativePath: string;
  sizeBytes: number;
  elfClass: string | null;
  machine: string | null;
  elfType: string | null;
  neededLibraries: string[];
  sections: {
    text: number;
    data: number;
    bss: number;
    dec: number;
  } | null;
}

export interface ArtifactInspectionResult {
  projectDirectory: string;
  mkifsAvailable: boolean;
  mkqnximageAvailable: boolean;
  qemuAvailable: boolean;
  qemuBinary: string | null;
  artifacts: InspectedQnxArtifact[];
}

function runSpawnCapture(
  exe: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  timeoutMs = 8000
): Promise<{ exitCode: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let done = false;

    const child = spawn(exe, args, {
      shell: false,
      windowsHide: true,
      env,
    });

    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        child.kill();
        resolve({ exitCode: null, stdout, stderr });
      }
    }, timeoutMs);

    child.stdout.on("data", (c: Buffer) => {
      if (stdout.length < 128 * 1024) stdout += c.toString("utf-8");
    });
    child.stderr.on("data", (c: Buffer) => {
      if (stderr.length < 64 * 1024) stderr += c.toString("utf-8");
    });
    child.on("error", () => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve({ exitCode: null, stdout, stderr });
      }
    });
    child.on("close", (code) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve({ exitCode: code, stdout, stderr });
      }
    });
  });
}

async function fileExists(p: string): Promise<boolean> {
  try {
    const s = await fs.stat(p);
    return s.isFile();
  } catch {
    return false;
  }
}

async function detectHostQemu(): Promise<{
  available: boolean;
  binary: string | null;
}> {
  const candidates = [
    "C:\\Program Files\\qemu\\qemu-system-x86_64.exe",
    "C:\\Program Files\\qemu\\qemu-system-aarch64.exe",
    "C:\\Program Files (x86)\\qemu\\qemu-system-x86_64.exe",
  ];
  for (const c of candidates) {
    if (await fileExists(c)) {
      return { available: true, binary: c };
    }
  }
  return { available: false, binary: null };
}

async function isElfBinary(filePath: string): Promise<boolean> {
  try {
    const fh = await fs.open(filePath, "r");
    try {
      const buf = Buffer.alloc(4);
      const { bytesRead } = await fh.read(buf, 0, 4, 0);
      return (
        bytesRead === 4 &&
        buf[0] === 0x7f &&
        buf[1] === 0x45 &&
        buf[2] === 0x4c &&
        buf[3] === 0x46
      );
    } finally {
      await fh.close();
    }
  } catch {
    return false;
  }
}

async function findElfFilesInBuild(projectDir: string): Promise<string[]> {
  const results: string[] = [];
  const skipDirs = new Set([".git", "node_modules", ".qnxforge", ".next"]);

  async function walk(dir: string, relBase: string, depth: number) {
    if (depth > 5 || results.length >= 6) return;
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (results.length >= 6) break;
      if (entry.isDirectory() && skipDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(full, rel, depth + 1);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if ([".o", ".obj", ".d", ".log", ".txt", ".a", ".c", ".cpp", ".h", ".hpp", ".md", ".use", ".pinfo", ".sh", ".fs", ".vs", ".vert", ".frag", ".inc"].includes(ext)) continue;
        if (await isElfBinary(full)) {
          results.push(rel);
        }
      }
    }
  }

  await walk(projectDir, "", 0);
  return results;
}

export async function inspectBuiltQnxArtifacts(options: {
  projectDirectory: string;
  qnxBasePath?: string;
  defaultQnxBase: string;
}): Promise<ArtifactInspectionResult> {
  const dirCheck = validateSafeLocalDirectoryInput(options.projectDirectory);
  if (!dirCheck.ok) {
    throw new Error(dirCheck.error);
  }
  const projectDir = dirCheck.normalized;

  const envReport = await verifyQnxEnvironment({
    requestedBasePath: options.qnxBasePath,
    defaultBasePath: options.defaultQnxBase,
  });

  if (!envReport.qnxBasePath || !envReport.environmentConfigured) {
    throw new Error("QNX SDP 8.0 toolchain is not verified.");
  }

  const { env } = buildSanitizedQnxEnv(envReport.qnxBasePath);
  const binDir = path.join(
    envReport.qnxBasePath,
    "host",
    "win64",
    "x86_64",
    "usr",
    "bin"
  );
  const mkifsPath = path.join(binDir, "mkifs.exe");
  const mkqnximageBat = path.join(
    envReport.qnxBasePath,
    "host",
    "common",
    "bin",
    "mkqnximage.bat"
  );
  const readelfX86 = path.join(binDir, "ntox86_64-readelf.exe");
  const readelfArm = path.join(binDir, "ntoaarch64-readelf.exe");
  const sizeX86 = path.join(binDir, "ntox86_64-size.exe");
  const sizeArm = path.join(binDir, "ntoaarch64-size.exe");

  const [mkifsAvailable, mkqnximageAvailable, qemu] = await Promise.all([
    fileExists(mkifsPath),
    fileExists(mkqnximageBat),
    detectHostQemu(),
  ]);

  const elfRelPaths = await findElfFilesInBuild(projectDir);
  const artifacts: InspectedQnxArtifact[] = [];

  for (const relPath of elfRelPaths) {
    const absPath = path.join(projectDir, relPath);
    const stat = await fs.stat(absPath).catch(() => null);
    if (!stat) continue;

    const preferArm = relPath.toLowerCase().includes("aarch64");
    const readelfExe =
      preferArm && (await fileExists(readelfArm)) ? readelfArm : readelfX86;
    const sizeExe =
      preferArm && (await fileExists(sizeArm)) ? sizeArm : sizeX86;

    let elfClass: string | null = null;
    let machine: string | null = null;
    let elfType: string | null = null;
    const neededLibraries: string[] = [];

    if (await fileExists(readelfExe)) {
      const res = await runSpawnCapture(readelfExe, ["-h", "-d", absPath], env);
      for (const rawLine of res.stdout.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (line.startsWith("Class:")) {
          elfClass = line.replace("Class:", "").trim();
        } else if (line.startsWith("Machine:")) {
          machine = line.replace("Machine:", "").trim();
        } else if (line.startsWith("Type:")) {
          elfType = line.replace("Type:", "").trim();
        } else if (line.includes("(NEEDED)")) {
          const libMatch = line.match(/Shared library:\s*\[([^\]]+)\]/);
          if (libMatch?.[1]) {
            neededLibraries.push(libMatch[1]);
          }
        }
      }
    }

    let sections: InspectedQnxArtifact["sections"] = null;
    if (await fileExists(sizeExe)) {
      const res = await runSpawnCapture(sizeExe, [absPath], env);
      const dataLine = res.stdout.split(/\r?\n/)[1]?.trim();
      if (dataLine) {
        const parts = dataLine.split(/\s+/);
        if (parts.length >= 4) {
          sections = {
            text: Number.parseInt(parts[0], 10) || 0,
            data: Number.parseInt(parts[1], 10) || 0,
            bss: Number.parseInt(parts[2], 10) || 0,
            dec: Number.parseInt(parts[3], 10) || 0,
          };
        }
      }
    }

    artifacts.push({
      relativePath: relPath,
      sizeBytes: stat.size,
      elfClass,
      machine,
      elfType,
      neededLibraries,
      sections,
    });
  }

  return {
    projectDirectory: projectDir,
    mkifsAvailable,
    mkqnximageAvailable,
    qemuAvailable: qemu.available,
    qemuBinary: qemu.binary,
    artifacts,
  };
}
