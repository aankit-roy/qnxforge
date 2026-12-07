import { NextResponse, type NextRequest } from "next/server";
import { connectAgentSchema } from "@/lib/validation/agent-schema";
import { probeAndPersistAgentStatus } from "@/services/agent-service";

export async function POST(request: NextRequest) {
  let body: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      body = JSON.parse(text);
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = connectAgentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid agent configuration." },
      { status: 400 }
    );
  }

  const snapshot = await probeAndPersistAgentStatus(parsed.data);
  return NextResponse.json(snapshot);
}
