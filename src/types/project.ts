export type TargetArchitecture = "x86_64" | "aarch64le";
export type ProjectType = "qnx-make" | "qcc-direct" | "cmake";
export type BuildProfile = "debug" | "release";

export interface ProjectSummary {
  id: string;
  name: string;
  directory: string;
  description: string;
  targetArchitecture: TargetArchitecture;
  projectType: ProjectType;
  buildProfile: BuildProfile;
  configurationJson: string;
  createdAt: string;
  updatedAt: string;
  buildCount: number;
  lastBuild: {
    id: string;
    status: string;
    startedAt: string;
    durationMs: number | null;
    exitCode: number | null;
  } | null;
}

export interface ProjectFileNode {
  name: string;
  relativePath: string;
  kind: "file" | "directory";
  sizeBytes?: number;
  children?: ProjectFileNode[];
}

export interface ProjectDirectoryCheck {
  exists: boolean;
  isDirectory: boolean;
  hasMakefile: boolean;
  hasCommonMk: boolean;
  hasCMakeLists: boolean;
  hasSourceFiles: boolean;
  detectedFiles: string[];
  suggestedType: ProjectType | null;
  isValidCandidate: boolean;
  warning: string | null;
}

export interface ProjectDetail extends ProjectSummary {
  directoryCheck: ProjectDirectoryCheck;
  recentBuilds: {
    id: string;
    status: string;
    buildProfile: string;
    targetVariant: string | null;
    startedAt: string;
    completedAt: string | null;
    durationMs: number | null;
    exitCode: number | null;
    errorCount: number;
    warningCount: number;
  }[];
  recentDiagnostics: {
    id: string;
    buildId: string;
    severity: string;
    category: string;
    message: string;
    filePath: string | null;
    line: number | null;
    column: number | null;
  }[];
}
