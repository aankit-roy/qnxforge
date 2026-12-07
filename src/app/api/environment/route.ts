import { NextResponse, connection, type NextRequest } from "next/server";
import { environmentActionSchema } from "@/lib/validation/agent-schema";
import {
  detectQnxInstallationsFromAgent,
  probeAndPersistAgentStatus,
} from "@/services/agent-service";

export async function GET() {
  await connection();
  const snapshot = await probeAndPersistAgentStatus();
  return NextResponse.json(snapshot);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = environmentActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 }
    );
  }

  if (parsed.data.action === "detect") {
    try {
      const detected = await detectQnxInstallationsFromAgent();
      const snapshot = await probeAndPersistAgentStatus({
        qnxBasePath: parsed.data.qnxBasePath,
      });
      return NextResponse.json({
        ...snapshot,
        detectedInstallations: detected.detectedInstallations,
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Failed to detect QNX installations via local agent.",
        },
        { status: 503 }
      );
    }
  }

  const snapshot = await probeAndPersistAgentStatus({
    qnxBasePath: parsed.data.qnxBasePath,
  });
  return NextResponse.json(snapshot);
}
