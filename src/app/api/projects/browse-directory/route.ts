import { NextResponse, type NextRequest } from "next/server";
import {
  inspectQnxProjectDirectory,
  normalizeAndValidateProjectPath,
} from "@/lib/utils/path-safety";
import { probeAndPersistAgentStatus } from "@/services/agent-service";

export async function POST(request: NextRequest) {
  let initialPath: string | undefined;
  try {
    const body = (await request.json().catch(() => ({}))) as {
      initialPath?: unknown;
    };
    if (typeof body.initialPath === "string" && body.initialPath.trim()) {
      initialPath = body.initialPath.trim();
    }
  } catch {
    // Ignore empty body
  }

  const agentStatus = await probeAndPersistAgentStatus();
  if (!agentStatus.agentOnline) {
    return NextResponse.json(
      {
        error:
          'Local Windows agent is offline. Start it with "npm run agent:dev" to open the native folder picker, or paste the folder path manually.',
      },
      { status: 503 }
    );
  }

  const agentUrl = (process.env.QNX_AGENT_URL ?? "http://127.0.0.1:4780").replace(
    /\/+$/,
    ""
  );
  const token = process.env.QNX_AGENT_TOKEN ?? "";

  try {
    const res = await fetch(`${agentUrl}/filesystem/pick-directory`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ initialPath }),
      cache: "no-store",
      signal: AbortSignal.timeout(125_000),
    });

    const picked = (await res.json()) as {
      cancelled?: boolean;
      path?: string | null;
      error?: string;
    };

    if (!res.ok) {
      return NextResponse.json(
        { error: picked.error ?? "Failed to open Windows folder picker." },
        { status: res.status }
      );
    }

    if (picked.cancelled || !picked.path) {
      return NextResponse.json({ cancelled: true, directory: null });
    }

    const pathResult = normalizeAndValidateProjectPath(picked.path);
    if (!pathResult.ok) {
      return NextResponse.json({
        cancelled: false,
        directory: picked.path,
        validPath: false,
        error: pathResult.error,
      });
    }

    const inspection = await inspectQnxProjectDirectory(pathResult.normalized);
    return NextResponse.json({
      cancelled: false,
      directory: pathResult.normalized,
      validPath: true,
      inspection,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to communicate with local agent.",
      },
      { status: 503 }
    );
  }
}
