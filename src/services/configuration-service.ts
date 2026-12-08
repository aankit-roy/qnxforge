import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/database/prisma";
import { inspectQnxProjectDirectory } from "@/lib/utils/path-safety";
import { probeAndPersistAgentStatus } from "@/services/agent-service";
import type {
  ConfigValidationCheck,
  ConfigValidationReport,
} from "@/types/diagnostics";

interface StoredProjectConfig {
  compiler?: string;
  targetVariant?: string;
  flags?: string[];
  includeDirs?: string[];
  libraryDirs?: string[];
}

export async function validateQnxProjectConfiguration(
  projectId: string
): Promise<ConfigValidationReport | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    return null;
  }

  const checks: ConfigValidationCheck[] = [];
  const dirCheck = await inspectQnxProjectDirectory(project.directory);

  // 1. Directory Accessibility
  checks.push({
    id: "directory-access",
    title: "Project Directory Accessibility",
    status: dirCheck.exists && dirCheck.isDirectory ? "pass" : "fail",
    explanation:
      dirCheck.exists && dirCheck.isDirectory
        ? `Project directory is readable at ${project.directory}.`
        : dirCheck.warning ?? `Directory missing or unreadable: ${project.directory}.`,
    suggestedCorrection:
      dirCheck.exists && dirCheck.isDirectory
        ? null
        : "Restore the directory on disk or re-register the project at its updated Windows path.",
  });

  // 2. Build files & sources
  checks.push({
    id: "project-structure",
    title: "QNX Project Structure & Source Files",
    status: dirCheck.isValidCandidate ? "pass" : "fail",
    explanation: dirCheck.isValidCandidate
      ? `Detected files: ${
          [
            dirCheck.hasMakefile ? "Makefile" : null,
            dirCheck.hasCommonMk ? "common.mk" : null,
            dirCheck.hasCMakeLists ? "CMakeLists.txt" : null,
            dirCheck.hasSourceFiles ? "C/C++ sources" : null,
          ]
            .filter(Boolean)
            .join(", ")
        }.`
      : "No Makefile, common.mk, CMakeLists.txt, or C/C++ source files were found.",
    suggestedCorrection: dirCheck.isValidCandidate
      ? null
      : "Ensure a valid QNX Makefile or C/C++ entry source file exists inside the project directory.",
  });

  // 3. Parse configurationJson
  let parsedConfig: StoredProjectConfig = {};
  let configValidJson = true;
  try {
    parsedConfig = JSON.parse(project.configurationJson) as StoredProjectConfig;
  } catch {
    configValidJson = false;
  }

  checks.push({
    id: "config-json",
    title: "Stored Compiler Profile JSON",
    status: configValidJson ? "pass" : "fail",
    explanation: configValidJson
      ? `Compiler: ${parsedConfig.compiler ?? "qcc"}, Target variant: ${
          parsedConfig.targetVariant ?? "unspecified"
        }.`
      : "Project configurationJson is malformed JSON.",
    suggestedCorrection: configValidJson
      ? null
      : "Reset or update the project's build configuration JSON.",
  });

  // 4. Target Architecture Alignment
  const variant = parsedConfig.targetVariant ?? "";
  const archAligned =
    !variant || variant.includes(project.targetArchitecture);
  checks.push({
    id: "target-alignment",
    title: "Target Architecture Alignment",
    status: archAligned ? "pass" : "warn",
    explanation: archAligned
      ? `Project architecture (${project.targetArchitecture}) aligns with configured compiler variant (${variant || "default"}).`
      : `Project targetArchitecture is "${project.targetArchitecture}", but configuration targetVariant is "${variant}".`,
    suggestedCorrection: archAligned
      ? null
      : `Align targetVariant in Project configuration with ${project.targetArchitecture} (gcc_ntox86_64 or gcc_ntoaarch64le).`,
  });

  // 5. Inspect Makefile if present (read-only)
  if (dirCheck.hasMakefile) {
    try {
      const mkContent = await fs.readFile(
        path.join(project.directory, "Makefile"),
        "utf-8"
      );
      const usesQcc = /\bqcc\b|\bq\+\+\b|\bnto[a-z0-9_]+-gcc\b/.test(mkContent);
      const hasLinuxHostPath = /\/usr\/include\/linux|\/usr\/local\/include/.test(
        mkContent
      );
      const hasLinuxDl = /(?:^|\s)-ldl(?:\s|$)/.test(mkContent);

      checks.push({
        id: "makefile-compiler",
        title: "Makefile QNX Toolchain Reference",
        status: usesQcc ? "pass" : "warn",
        explanation: usesQcc
          ? "Makefile invokes QNX qcc / q++ compiler driver."
          : "Makefile does not explicitly reference qcc, q++, or nto* cross-compilers.",
        suggestedCorrection: usesQcc
          ? null
          : "Use CC := qcc (or q++) with -V<target> for QNX SDP 8.0 builds.",
      });

      if (hasLinuxHostPath || hasLinuxDl) {
        checks.push({
          id: "makefile-non-qnx",
          title: "QNX Portability Check",
          status: "warn",
          explanation:
            "Detected Linux-specific include paths or -ldl flag in Makefile. QNX Neutrino libc provides dlopen directly without -ldl.",
          suggestedCorrection:
            "Remove -ldl and host /usr/include paths; rely on QNX_TARGET/usr/include.",
        });
      }
    } catch {
      checks.push({
        id: "makefile-read",
        title: "Makefile Readability",
        status: "warn",
        explanation: "Could not read Makefile contents.",
        suggestedCorrection: "Check Windows file permissions on Makefile.",
      });
    }
  }

  // 6. Include & Library directories configured
  const includeDirs = parsedConfig.includeDirs ?? [];
  const libDirs = parsedConfig.libraryDirs ?? [];
  for (const dirList of [
    { kind: "Include", dirs: includeDirs },
    { kind: "Library", dirs: libDirs },
  ]) {
    if (dirList.dirs.length === 0) continue;
    const missing: string[] = [];
    for (const d of dirList.dirs) {
      const resolved = path.isAbsolute(d)
        ? d
        : path.resolve(project.directory, d);
      const exists = await fs
        .stat(resolved)
        .then((s) => s.isDirectory())
        .catch(() => false);
      if (!exists) missing.push(d);
    }
    checks.push({
      id: `${dirList.kind.toLowerCase()}-dirs`,
      title: `Configured ${dirList.kind} Directories`,
      status: missing.length === 0 ? "pass" : "fail",
      explanation:
        missing.length === 0
          ? `All ${dirList.dirs.length} configured ${dirList.kind.toLowerCase()} directories exist.`
          : `Missing ${dirList.kind.toLowerCase()} directories: ${missing.join(", ")}`,
      suggestedCorrection:
        missing.length === 0
          ? null
          : `Create or correct the missing ${dirList.kind.toLowerCase()} directory paths.`,
    });
  }

  // 7. Live QNX SDP 8.0 Agent & Environment Check
  const agent = await probeAndPersistAgentStatus();
  checks.push({
    id: "qnx-toolchain-env",
    title: "QNX SDP 8.0 Environment & qcc Availability",
    status: agent.state === "connected_qnx" ? "pass" : "warn",
    explanation:
      agent.state === "connected_qnx"
        ? `Verified ${agent.sdpVersion} at ${agent.qnxBasePath} (QNX_HOST=${agent.qnxHost}, QNX_TARGET=${agent.qnxTarget}).`
        : agent.errorMessage ??
          "Local Windows QNX agent is offline; QNX_HOST and QNX_TARGET could not be verified live.",
    suggestedCorrection:
      agent.state === "connected_qnx"
        ? null
        : 'Start the local agent ("npm run agent:dev") and verify QNX SDP 8.0 in /environment.',
  });

  if (agent.state === "connected_qnx" && variant) {
    const targetSupported = agent.availableTargets.some(
      (t) => t.name === variant
    );
    checks.push({
      id: "target-variant-installed",
      title: "Configured Target Variant in qcc -V",
      status: targetSupported ? "pass" : "fail",
      explanation: targetSupported
        ? `Target variant "${variant}" is verified in qcc -V output.`
        : `Configured target variant "${variant}" was not reported by qcc -V.`,
      suggestedCorrection: targetSupported
        ? null
        : `Select one of the verified qcc targets: ${agent.availableTargets
            .map((t) => t.name)
            .join(", ")}`,
    });
  }

  const passed = checks.filter((c) => c.status === "pass").length;
  const warnings = checks.filter((c) => c.status === "warn").length;
  const errors = checks.filter((c) => c.status === "fail").length;

  return {
    projectId: project.id,
    projectName: project.name,
    projectDirectory: project.directory,
    validatedAt: new Date().toISOString(),
    summary: { passed, warnings, errors },
    checks,
  };
}
