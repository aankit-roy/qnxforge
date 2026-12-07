export type BuildStatus =
  | "QUEUED"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELLED"
  | "TIMED_OUT";

export type BuildMode = "make" | "qcc" | "qpp";
export type BuildAction = "build" | "clean" | "rebuild";

export interface BuildLogLine {
  seq: number;
  timestamp: string;
  stream: "stdout" | "stderr" | "system";
  text: string;
}

export interface BuildRecordSummary {
  id: string;
  projectId: string;
  projectName: string;
  projectDirectory: string;
  targetArchitecture: string;
  status: BuildStatus;
  buildProfile: string;
  targetVariant: string | null;
  commandSummary: string | null;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  exitCode: number | null;
  outputReference: string | null;
  errorCount: number;
  warningCount: number;
}

export interface BuildDetailWithLogs {
  build: BuildRecordSummary;
  logs: BuildLogLine[];
  totalLines: number;
}
