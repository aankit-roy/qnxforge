import type { IncomingMessage, ServerResponse } from "node:http";
import type { AgentConfig } from "../env.js";
import {
  discoverQnxInstallations,
  verifyQnxEnvironment,
} from "../qnx/detect.js";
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

  sendJson(res, 404, { error: `Unknown agent endpoint: ${method} ${pathname}` });
}
