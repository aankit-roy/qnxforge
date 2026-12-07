import { NextResponse, connection } from "next/server";
import { probeAndPersistAgentStatus } from "@/services/agent-service";

export async function GET() {
  await connection();
  const snapshot = await probeAndPersistAgentStatus();
  return NextResponse.json(snapshot);
}
