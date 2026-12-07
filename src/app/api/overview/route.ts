import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getWorkspaceOverviewData } from "@/services/project-service";

export async function GET() {
  await connection();
  try {
    const data = await getWorkspaceOverviewData();
    return NextResponse.json(data);
  } catch (err) {
    console.error("Failed to load workspace overview:", err);
    return NextResponse.json(
      { error: "Failed to load workspace overview metrics." },
      { status: 500 }
    );
  }
}
