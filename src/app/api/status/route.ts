import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const statuses = await localDb.listActiveStatuses();
    return NextResponse.json({ statuses }, { status: 200 });
  } catch (error) {
    console.error("GET /api/status failed:", error);
    return NextResponse.json(
      { error: "Failed to load statuses." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      kind?: "text" | "image";
      text?: string;
      bgColor?: string;
      mediaUrl?: string;
    };

    const kind = body.kind === "image" ? "image" : "text";
    const text = body.text?.trim() ?? "";
    const mediaUrl = body.mediaUrl?.trim() ?? "";
    const bgColor = body.bgColor?.trim() || "#00a884";

    if (kind === "text" && !text) {
      return NextResponse.json(
        { error: "Status text is required." },
        { status: 400 }
      );
    }

    if (kind === "image" && !mediaUrl) {
      return NextResponse.json(
        { error: "Image URL is required for photo status." },
        { status: 400 }
      );
    }

    const status = await localDb.createStatus({
      authorId: sessionUser.uid,
      authorName: sessionUser.displayName,
      authorPhoto: sessionUser.photoURL,
      kind,
      text,
      bgColor,
      mediaUrl,
    });

    eventBus.emit("status:created", { status });

    return NextResponse.json({ status }, { status: 201 });
  } catch (error) {
    console.error("POST /api/status failed:", error);
    return NextResponse.json(
      { error: "Failed to post status." },
      { status: 500 }
    );
  }
}
