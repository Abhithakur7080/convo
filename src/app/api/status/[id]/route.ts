import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const updated = await localDb.markStatusViewed(id, sessionUser.uid);
    if (!updated) {
      return NextResponse.json({ error: "Status not found." }, { status: 404 });
    }

    return NextResponse.json({ status: updated }, { status: 200 });
  } catch (error) {
    console.error("POST /api/status/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to mark status viewed." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const deleted = await localDb.deleteStatus(id, sessionUser.uid);
    if (!deleted) {
      return NextResponse.json(
        { error: "Status not found or forbidden." },
        { status: 404 }
      );
    }

    eventBus.emit("status:deleted", { statusId: id });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/status/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete status." },
      { status: 500 }
    );
  }
}
