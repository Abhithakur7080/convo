import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      targetType?: "user" | "channel";
      targetId?: string;
      targetName?: string;
      reason?: string;
      details?: string;
    };

    if (!body.targetId || !body.reason?.trim()) {
      return NextResponse.json(
        { error: "Target and reason are required." },
        { status: 400 }
      );
    }

    const report = await localDb.createReport({
      reporterId: sessionUser.uid,
      targetType: body.targetType === "user" ? "user" : "channel",
      targetId: body.targetId,
      targetName: body.targetName || body.targetId,
      reason: body.reason.trim(),
      details: body.details,
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reports failed:", error);
    return NextResponse.json(
      { error: "Failed to submit report." },
      { status: 500 }
    );
  }
}
