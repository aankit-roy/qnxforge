import type { IncomingMessage, ServerResponse } from "node:http";
import type { AgentConfig } from "../env.js";
import {
  cancelAgentBuild,
  getAgentBuildStatus,
  startQnxBuild,
  type AgentBuildAction,
  type AgentBuildMode,
} from "../process/build-manager.js";
import {
  discoverQnxInstallations,
  verifyQnxEnvironment,
} from "../qnx/detect.js";
import { inspectBuiltQnxArtifacts } from "../qnx/inspect-binary.js";
import { pickWindowsDirectory } from "../qnx/pick-directory.js";
import {
  validateSafeLocalDirectoryInput,
  verifyBearerToken,
} from "../security/auth.js";

const MAX_BODY_BYTES = 256 * 1024;

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown
): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("BODY_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf-8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          resolve(parsed as Record<string, unknown>);
        } else {
          reject(new Error("INVALID_JSON"));
        }
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });

    req.on("error", (err) => reject(err));
  });
}

export async function handleAgentRequest(
  req: IncomingMessage,
  res: ServerResponse,
  config: AgentConfig
): Promise<void> {
  const method = req.method ?? "GET";
  const url = new URL(req.url ?? "/", `http://${config.host}:${config.port}`);
  const pathname = url.pathname;

  // Unauthenticated minimal liveness endpoint (exposes zero host paths or secrets)
  if (method === "GET" && pathname === "/health") {
    sendJson(res, 200, {
      ok: true,
      service: "qnxforge-local-agent",
      version: "0.1.0",
      requiresAuth: true,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // All toolchain/environment endpoints require Bearer authentication
  if (!verifyBearerToken(req, config.token)) {
    sendJson(res, 401, {
      error: "Unauthorized: valid QNX_AGENT_TOKEN bearer token required.",
    });
    return;
  }

  if (method === "GET" && pathname === "/environment") {
    const requested = url.searchParams.get("qnxBasePath") ?? undefined;
    if (requested) {
      const check = validateSafeLocalDirectoryInput(requested);
      if (!check.ok) {
        sendJson(res, 400, { error: check.error });
        return;
      }
    }
    const report = await verifyQnxEnvironment({
      requestedBasePath: requested,
      defaultBasePath: config.defaultQnxBase,
    });
    sendJson(res, 200, report);
    return;
  }

  if (method === "POST" && pathname === "/environment/detect") {
    const installations = await discoverQnxInstallations([
      config.defaultQnxBase,
    ]);
    sendJson(res, 200, {
      detectedInstallations: installations,
      detectedAt: new Date().toISOString(),
    });
    return;
  }

  if (method === "POST" && pathname === "/environment/verify") {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const msg =
        err instanceof Error && err.message === "BODY_TOO_LARGE"
          ? "Request body exceeds 256 KB limit."
          : "Invalid JSON body.";
      sendJson(res, 400, { error: msg });
      return;
    }

    const rawPath =
      typeof body.qnxBasePath === "string" ? body.qnxBasePath : undefined;
    if (rawPath) {
      const check = validateSafeLocalDirectoryInput(rawPath);
      if (!check.ok) {
        sendJson(res, 400, { error: check.error });
        return;
      }
    }

    const report = await verifyQnxEnvironment({
      requestedBasePath: rawPath,
      defaultBasePath: config.defaultQnxBase,
    });
    sendJson(res, 200, report);
    return;
  }

  if (method === "POST" && pathname === "/builds/start") {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const msg =
        err instanceof Error && err.message === "BODY_TOO_LARGE"
          ? "Request body exceeds 256 KB limit."
          : "Invalid JSON body.";
      sendJson(res, 400, { error: msg });
      return;
    }

    const buildId = typeof body.buildId === "string" ? body.buildId : "";
    const projectDirectory =
      typeof body.projectDirectory === "string" ? body.projectDirectory : "";
    const qnxBasePath =
      typeof body.qnxBasePath === "string" ? body.qnxBasePath : undefined;
    const mode = body.mode as AgentBuildMode;
    const action = body.action as AgentBuildAction;
    const targetVariant =
      typeof body.targetVariant === "string" ? body.targetVariant : "";
    const flags = Array.isArray(body.flags)
      ? body.flags.filter((f): f is string => typeof f === "string")
      : [];
    const timeoutMs =
      typeof body.timeoutMs === "number" ? body.timeoutMs : undefined;

    if (
      !["make", "qcc", "qpp"].includes(mode) ||
      !["build", "clean", "rebuild"].includes(action)
    ) {
      sendJson(res, 400, { error: "Invalid build mode or action." });
      return;
    }

    try {
      const snapshot = await startQnxBuild(
        {
          buildId,
          projectDirectory,
          qnxBasePath,
          mode,
          action,
          targetVariant,
          flags,
          timeoutMs,
        },
        config.defaultQnxBase
      );
      sendJson(res, 202, snapshot);
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : "Failed to start build.",
      });
    }
    return;
  }

  const buildStatusMatch = pathname.match(/^\/builds\/([a-zA-Z0-9_-]+)$/);
  if (method === "GET" && buildStatusMatch) {
    const buildId = buildStatusMatch[1];
    const afterSeqRaw = url.searchParams.get("afterSeq") ?? "0";
    const afterSeq = Math.max(0, Number.parseInt(afterSeqRaw, 10) || 0);
    const snapshot = getAgentBuildStatus(buildId, afterSeq);
    if (!snapshot) {
      sendJson(res, 404, { error: "Build job not found in local agent." });
      return;
    }
    sendJson(res, 200, snapshot);
    return;
  }

  const buildCancelMatch = pathname.match(/^\/builds\/([a-zA-Z0-9_-]+)\/cancel$/);
  if (method === "POST" && buildCancelMatch) {
    const buildId = buildCancelMatch[1];
    const snapshot = cancelAgentBuild(buildId);
    if (!snapshot) {
      sendJson(res, 404, { error: "Build job not found in local agent." });
      return;
    }
    sendJson(res, 200, snapshot);
    return;
  }

  if (method === "POST" && pathname === "/artifacts/inspect") {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: "Invalid JSON body." });
      return;
    }

    const projectDirectory =
      typeof body.projectDirectory === "string" ? body.projectDirectory : "";
    const qnxBasePath =
      typeof body.qnxBasePath === "string" ? body.qnxBasePath : undefined;

    try {
      const inspection = await inspectBuiltQnxArtifacts({
        projectDirectory,
        qnxBasePath,
        defaultQnxBase: config.defaultQnxBase,
      });
      sendJson(res, 200, inspection);
    } catch (err) {
      sendJson(res, 400, {
        error:
          err instanceof Error
            ? err.message
            : "Failed to inspect QNX build artifacts.",
      });
    }
    return;
  }

  if (method === "POST" && pathname === "/filesystem/pick-directory") {
    let body: Record<string, unknown> = {};
    try {
      body = await readJsonBody(req);
    } catch {
      body = {};
    }

    const initialPath =
      typeof body.initialPath === "string" ? body.initialPath : undefined;

    try {
      const picked = await pickWindowsDirectory(initialPath);
      sendJson(res, 200, picked);
    } catch (err) {
      sendJson(res, 500, {
        error:
          err instanceof Error
            ? err.message
            : "Failed to open Windows folder picker.",
      });
    }
    return;
  }

  sendJson(res, 404, { error: `Unknown agent endpoint: ${method} ${pathname}` });
}
