import { NextResponse } from "next/server";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let dbStatus: "connected" | "local-json" | "error" = isMongoConfigured()
    ? "error"
    : "local-json";

  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      await db.command({ ping: 1 });
      dbStatus = "connected";
    } catch (error) {
      console.error("MongoDB health ping failed:", error);
      dbStatus = "error";
    }
  }

  return NextResponse.json(
    {
      ok: dbStatus !== "error",
      status: dbStatus !== "error" ? "healthy" : "degraded",
      database: isMongoConfigured() ? "mongodb" : "local-json",
      dbStatus,
      env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development",
      timestamp: new Date().toISOString(),
    },
    { status: dbStatus !== "error" ? 200 : 503 }
  );
}
