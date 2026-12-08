import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { probeAndPersistAgentStatus } from "@/services/agent-service";

export async function POST(
  _request: NextRequest,
  context: RouteContext<"/api/builds/[id]/inspect-artifact">
) {
  const { id } = await context.params;
  const build = await prisma.build.findUnique({
    where: { id },
    include: { project: { select: { directory: true } } },
  });

  if (!build) {
    return NextResponse.json({ error: "Build not found." }, { status: 404 });
  }

  const agentStatus = await probeAndPersistAgentStatus();
  if (agentStatus.state !== "connected_qnx" || !agentStatus.qnxBasePath) {
    return NextResponse.json(
      {
        error:
          "Local QNX agent must be connected to inspect compiled ELF artifacts.",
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
    const res = await fetch(`${agentUrl}/artifacts/inspect`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        projectDirectory: build.project.directory,
        qnxBasePath: agentStatus.qnxBasePath,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data.error ?? "Failed to inspect compiled ELF artifact." },
        { status: res.status }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to communicate with local QNX agent.",
      },
      { status: 503 }
    );
  }
}
