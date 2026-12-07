import { NextResponse, connection, type NextRequest } from "next/server";
import { createProjectSchema } from "@/lib/validation/project-schema";
import {
  createProject,
  listProjects,
  ServiceError,
} from "@/services/project-service";

export async function GET() {
  await connection();
  try {
    const projects = await listProjects();
    return NextResponse.json({ projects });
  } catch (err) {
    console.error("Failed to list projects:", err);
    return NextResponse.json(
      { error: "Failed to load projects from SQLite." },
      { status: 500 }
    );
  }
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

  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Validation failed.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const project = await createProject(parsed.data);
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to create project:", err);
    return NextResponse.json(
      { error: "Unexpected error while registering project." },
      { status: 500 }
    );
  }
}
