export type DiagnosticSeverity = "error" | "warning" | "note";

export type DiagnosticCategory =
  | "Compilation Error"
  | "Missing Header"
  | "Include Path Problem"
  | "Missing Dependency"
  | "Linker Error"
  | "Undefined Reference"
  | "Unsupported Compiler Option"
  | "Configuration Issue"
  | "Build Rule Error"
  | "Compiler Warning"
  | "Compiler Note";

export interface ParsedDiagnosticItem {
  id?: string;
  buildId?: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  message: string;
  rawLine: string;
  filePath: string | null;
  line: number | null;
  column: number | null;
}

export interface DiagnosticAnalysisReport {
  buildId: string | null;
  exitCode: number | null;
  totalErrors: number;
  totalWarnings: number;
  totalNotes: number;
  criticalIssues: string[];
  suggestedNextSteps: string[];
  diagnostics: ParsedDiagnosticItem[];
  rawUnrecognizedLines: string[];
}

export interface DiagnosticExplanationResult {
  confirmedFindings: {
    severity: string;
    category: string;
    message: string;
    filePath: string | null;
    line: number | null;
    column: number | null;
    exitCode: number | null;
  };
  ruleBasedAnalysis: {
    meaning: string;
    possibleRootCause: string;
    troubleshootingSteps: string[];
  };
  aiSuggestion: {
    configured: boolean;
    provider: string;
    summary: string;
    meaning: string | null;
    rootCause: string | null;
    troubleshootingSteps: string[];
    exampleCorrection: string | null;
    note: string;
  };
}

export interface ConfigValidationCheck {
  id: string;
  title: string;
  status: "pass" | "warn" | "fail";
  explanation: string;
  suggestedCorrection: string | null;
}

export interface ConfigValidationReport {
  projectId: string;
  projectName: string;
  projectDirectory: string;
  validatedAt: string;
  summary: {
    passed: number;
    warnings: number;
    errors: number;
  };
  checks: ConfigValidationCheck[];
}
