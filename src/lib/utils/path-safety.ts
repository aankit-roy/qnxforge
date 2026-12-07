import fs from "node:fs/promises";
import path from "node:path";
import type { ProjectDirectoryCheck, ProjectFileNode } from "@/types/project";

const BLOCKED_ROOT_PREFIXES = [
  "c:\\windows",
  "c:\\program files",
  "c:\\program files (x86)",
  "c:\\programdata",
  "c:\\qnx",
  "c:\\qnx-workspace",
];

const IGNORED_TREE_NAMES = new Set([
  ".git",
  "node_modules",
  ".next",
  "build",
  "dist",
  ".qnxforge",
]);

const SOURCE_EXTENSIONS = new Set([
  ".c",
  ".cc",
  ".cpp",
  ".cxx",
  ".h",
  ".hh",
  ".hpp",
  ".hxx",
]);

export function normalizeAndValidateProjectPath(rawPath: string): {
  ok: true;
  normalized: string;
} | {
  ok: false;
  error: string;
} {
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes("\0")) {
    return { ok: false, error: "Invalid directory path." };
  }

  if (trimmed.startsWith("\\\\")) {
    return {
      ok: false,
      error: "Network UNC paths are not supported. Use a local Windows drive path.",
    };
  }

  if (!path.win32.isAbsolute(trimmed) && !path.isAbsolute(trimmed)) {
    return {
      ok: false,
      error: "Project directory must be an absolute Windows path (e.g. D:\\qnx-projects\\hello-qnx).",
    };
  }

  // Reject explicit traversal segments before resolving
  const rawSegments = trimmed.split(/[\\/]+/);
  if (rawSegments.includes("..")) {
    return {
      ok: false,
      error: "Path traversal segments ('..') are not allowed.",
    };
  }

  const normalized = path.resolve(trimmed);
  const lower = normalized.toLowerCase();

  for (const blocked of BLOCKED_ROOT_PREFIXES) {
    if (lower === blocked || lower.startsWith(`${blocked}\\`) || lower.startsWith(`${blocked}/`)) {
      return {
        ok: false,
        error: `Protected system or QNX SDP installation directory cannot be registered as a user project: ${normalized}`,
      };
    }
  }

  return { ok: true, normalized };
}

export function resolveSafeProjectChild(
  projectRoot: string,
  relativePath: string
): string | null {
  const cleanRel = relativePath.trim().replace(/^[\\/]+/, "");
  if (!cleanRel || cleanRel.includes("\0")) {
    return null;
  }
  if (path.isAbsolute(cleanRel) || path.win32.isAbsolute(cleanRel)) {
    return null;
  }

  const rootResolved = path.resolve(projectRoot);
  const targetResolved = path.resolve(rootResolved, cleanRel);

  const rootLower = rootResolved.toLowerCase();
  const targetLower = targetResolved.toLowerCase();
  if (
    targetLower !== rootLower &&
    !targetLower.startsWith(`${rootLower}${path.sep.toLowerCase()}`)
  ) {
    return null;
  }

  return targetResolved;
}

export async function inspectQnxProjectDirectory(
  directory: string
): Promise<ProjectDirectoryCheck> {
  const result: ProjectDirectoryCheck = {
    exists: false,
    isDirectory: false,
    hasMakefile: false,
    hasCommonMk: false,
    hasCMakeLists: false,
    hasSourceFiles: false,
    detectedFiles: [],
    suggestedType: null,
    isValidCandidate: false,
    warning: null,
  };

  try {
    const stat = await fs.stat(directory);
    result.exists = true;
    result.isDirectory = stat.isDirectory();
    if (!result.isDirectory) {
      result.warning = "Path exists but is a file, not a directory.";
      return result;
    }
  } catch {
    result.warning = "Directory does not exist on disk.";
    return result;
  }

  try {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    const names = entries.map((e) => e.name);
    result.detectedFiles = names.slice(0, 25);

    // Detect QNX Software Center workspace metadata folder
    if (
      names.includes(".metadata") &&
      names.includes("swupdate_profiles") &&
      names.includes("cache")
    ) {
      result.warning =
        "This looks like a QNX Software Center metadata/package cache directory, not a QNX C/C++ project.";
      return result;
    }

    for (const entry of entries) {
      if (entry.isFile()) {
        const lower = entry.name.toLowerCase();
        if (lower === "makefile" || lower === "gnumakefile") {
          result.hasMakefile = true;
        } else if (lower === "common.mk") {
          result.hasCommonMk = true;
        } else if (lower === "cmakelists.txt") {
          result.hasCMakeLists = true;
        } else if (SOURCE_EXTENSIONS.has(path.extname(lower))) {
          result.hasSourceFiles = true;
        }
      }
    }

    // Check immediate src/ folder if present
    if (!result.hasSourceFiles && names.includes("src")) {
      try {
        const srcEntries = await fs.readdir(path.join(directory, "src"), {
          withFileTypes: true,
        });
        for (const srcEntry of srcEntries) {
          if (
            srcEntry.isFile() &&
            SOURCE_EXTENSIONS.has(path.extname(srcEntry.name.toLowerCase()))
          ) {
            result.hasSourceFiles = true;
            break;
          }
        }
      } catch {
        // Ignore unreadable src subfolder
      }
    }

    if (result.hasMakefile || result.hasCommonMk) {
      result.suggestedType = "qnx-make";
    } else if (result.hasCMakeLists) {
      result.suggestedType = "cmake";
    } else if (result.hasSourceFiles) {
      result.suggestedType = "qcc-direct";
    }

    result.isValidCandidate =
      result.hasMakefile ||
      result.hasCommonMk ||
      result.hasCMakeLists ||
      result.hasSourceFiles;

    if (!result.isValidCandidate) {
      result.warning =
        "Directory is readable, but contains no Makefile, common.mk, CMakeLists.txt, or C/C++ source files. Use 'Create New QNX Project' to scaffold a valid starter project instead.";
    }
  } catch {
    result.warning = "Directory exists but could not be read.";
  }

  return result;
}

export async function listProjectFilesTree(
  projectRoot: string,
  maxDepth = 4
): Promise<ProjectFileNode[]> {
  async function walk(
    currentDir: string,
    relBase: string,
    depth: number
  ): Promise<ProjectFileNode[]> {
    if (depth > maxDepth) {
      return [];
    }
    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return [];
    }

    const sorted = entries
      .filter((entry) => !IGNORED_TREE_NAMES.has(entry.name))
      .sort((a, b) => {
        if (a.isDirectory() !== b.isDirectory()) {
          return a.isDirectory() ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });

    const nodes: ProjectFileNode[] = [];
    for (const entry of sorted.slice(0, 150)) {
      const relativePath = relBase ? `${relBase}/${entry.name}` : entry.name;
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        const children = await walk(fullPath, relativePath, depth + 1);
        nodes.push({
          name: entry.name,
          relativePath,
          kind: "directory",
          children,
        });
      } else if (entry.isFile()) {
        let sizeBytes = 0;
        try {
          const stat = await fs.stat(fullPath);
          sizeBytes = stat.size;
        } catch {
          sizeBytes = 0;
        }
        nodes.push({
          name: entry.name,
          relativePath,
          kind: "file",
          sizeBytes,
        });
      }
    }
    return nodes;
  }

  return walk(projectRoot, "", 0);
}
