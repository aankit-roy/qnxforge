import { z } from "zod";

export const agentUrlSchema = z
  .string()
  .trim()
  .url("Agent URL must be a valid HTTP/HTTPS URL.")
  .refine(
    (raw) => {
      try {
        const parsed = new URL(raw);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Agent URL must use http:// or https://." }
  );

export const connectAgentSchema = z.object({
  agentUrl: agentUrlSchema.optional(),
  qnxBasePath: z.string().trim().min(3).max(260).optional(),
});

export const environmentActionSchema = z.object({
  action: z.enum(["detect", "verify"]),
  qnxBasePath: z.string().trim().min(3).max(260).optional(),
});
