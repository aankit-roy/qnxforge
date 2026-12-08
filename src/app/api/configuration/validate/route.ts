import { NextResponse, type NextRequest } from "next/server";
import { validateConfigSchema } from "@/lib/validation/intelligence-schema";
import { validateQnxProjectConfiguration } from "@/services/configuration-service";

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

  const parsed = validateConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid projectId." },
      { status: 400 }
    );
  }

  const report = await validateQnxProjectConfiguration(parsed.data.projectId);
  if (!report) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  return NextResponse.json(report);
}
