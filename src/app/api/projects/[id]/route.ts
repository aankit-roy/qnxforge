import { NextResponse, connection, type NextRequest } from "next/server";
import {
  deleteProject,
  getProjectDetail,
} from "@/services/project-service";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/projects/[id]">
) {
  await connection();
  const { id } = await context.params;

  try {
    const project = await getProjectDetail(id);
    if (!project) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ project });
  } catch (err) {
    console.error("Failed to fetch project detail:", err);
    return NextResponse.json(
      { error: "Failed to load project details." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext<"/api/projects/[id]">
) {
  const { id } = await context.params;
  try {
    const removed = await deleteProject(id);
    if (!removed) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error("Failed to delete project:", err);
    return NextResponse.json(
      { error: "Failed to remove project registration." },
      { status: 500 }
    );
  }
}
