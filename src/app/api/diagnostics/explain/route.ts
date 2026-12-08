import { NextResponse, type NextRequest } from "next/server";
import { explainDiagnosticSchema } from "@/lib/validation/intelligence-schema";
import { explainDiagnosticById } from "@/services/ai-service";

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

  const parsed = explainDiagnosticSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 }
    );
  }

  const result = await explainDiagnosticById(parsed.data.diagnosticId);
  if (!result) {
    return NextResponse.json(
      { error: "Diagnostic record not found." },
      { status: 404 }
    );
  }
  return NextResponse.json(result);
}
