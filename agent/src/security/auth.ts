import crypto from "node:crypto";
import type { IncomingMessage } from "node:http";
import path from "node:path";

export function verifyBearerToken(
  req: IncomingMessage,
  expectedToken: string
): boolean {
  if (!expectedToken || expectedToken.length < 16) {
    return false;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const supplied = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(supplied, "utf-8");
  const b = Buffer.from(expectedToken, "utf-8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function validateSafeLocalDirectoryInput(
  rawPath: string
): { ok: true; normalized: string } | { ok: false; error: string } {
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes("\0")) {
    return { ok: false, error: "Invalid directory path." };
  }
  if (trimmed.startsWith("\\\\")) {
    return {
      ok: false,
      error: "UNC network paths are not permitted.",
    };
  }
  if (!path.win32.isAbsolute(trimmed) && !path.isAbsolute(trimmed)) {
    return {
      ok: false,
      error: "QNX base path must be an absolute Windows directory path.",
    };
  }
  if (trimmed.split(/[\\/]+/).includes("..")) {
    return {
      ok: false,
      error: "Path traversal segments ('..') are not allowed.",
    };
  }
  return { ok: true, normalized: path.resolve(trimmed) };
}
