import { z } from "zod";

export const targetArchitectureSchema = z.enum(["x86_64", "aarch64le"]);
export const projectTypeSchema = z.enum(["qnx-make", "qcc-direct", "cmake"]);
export const buildProfileSchema = z.enum(["debug", "release"]);

export const createProjectSchema = z.object({
  mode: z.enum(["import", "scaffold"]).default("import"),
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(80, "Project name must be 80 characters or fewer.")
    .regex(
      /^[a-zA-Z0-9][a-zA-Z0-9._\-\s]*$/,
      "Use letters, numbers, spaces, dots, hyphens, or underscores."
    ),
  directory: z
    .string()
    .trim()
    .min(3, "Provide a valid absolute Windows project directory path.")
    .max(260, "Path exceeds 260 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .optional()
    .default(""),
  targetArchitecture: targetArchitectureSchema,
  projectType: projectTypeSchema.default("qnx-make"),
  buildProfile: buildProfileSchema.default("debug"),
  language: z.enum(["c", "cpp"]).optional().default("c"),
});

export const validateDirectorySchema = z.object({
  directory: z
    .string()
    .trim()
    .min(3, "Provide a directory path to inspect.")
    .max(260, "Path exceeds 260 characters."),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
