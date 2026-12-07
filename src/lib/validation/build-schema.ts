import { z } from "zod";

export const ALLOWED_FLAGS = [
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
] as const;

export const startBuildSchema = z.object({
  projectId: z.string().trim().min(1, "Select a registered QNX project."),
  mode: z.enum(["make", "qcc", "qpp"]).default("make"),
  action: z.enum(["build", "clean", "rebuild"]).default("build"),
  targetVariant: z
    .string()
    .trim()
    .regex(
      /^[0-9.]+,gcc_nto(x86_64|aarch64le)(_cxx|_gpp)?$/,
      "Select a verified qcc target variant."
    ),
  buildProfile: z.enum(["debug", "release"]).default("debug"),
  flags: z.array(z.enum(ALLOWED_FLAGS)).default([]),
  timeoutSeconds: z.number().int().min(5).max(600).default(120),
});

export type StartBuildInput = z.infer<typeof startBuildSchema>;
