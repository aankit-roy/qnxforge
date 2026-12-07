import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/database/prisma";

export async function GET() {
  await connection();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Health check failed:", err);
    return NextResponse.json(
      {
        status: "error",
        database: "unavailable",
        error: "Database connectivity check failed.",
      },
      { status: 503 }
    );
  }
}
