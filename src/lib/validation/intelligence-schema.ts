import { z } from "zod";

export const analyzeDiagnosticsSchema = z.object({
  buildId: z.string().trim().min(1).optional(),
  rawOutput: z.string().max(500_000).optional(),
});

export const explainDiagnosticSchema = z.object({
  diagnosticId: z.string().trim().min(1, "Diagnostic ID is required."),
});

export const validateConfigSchema = z.object({
  projectId: z.string().trim().min(1, "Project ID is required."),
});
