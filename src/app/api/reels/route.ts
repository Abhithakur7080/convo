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

    const reels = await localDb.listReels();
    return NextResponse.json({ reels }, { status: 200 });
  } catch (error) {
    console.error("GET /api/reels failed:", error);
    return NextResponse.json(
      { error: "Failed to load reels." },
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
      mediaType?: "image" | "video";
      mediaUrl?: string;
      caption?: string;
    };

    const mediaUrl = body.mediaUrl?.trim() ?? "";
    const mediaType = body.mediaType === "video" ? "video" : "image";
    const caption = body.caption?.trim() ?? "";

    if (!mediaUrl) {
      return NextResponse.json(
        { error: "Media file is required for a reel." },
        { status: 400 }
      );
    }

    const reel = await localDb.createReel({
      authorId: sessionUser.uid,
      authorName: sessionUser.displayName,
      authorPhoto: sessionUser.photoURL,
      mediaType,
      mediaUrl,
      caption,
    });

    eventBus.emit("reel:created", { reel });
    return NextResponse.json({ reel }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reels failed:", error);
    return NextResponse.json(
      { error: "Failed to create reel." },
      { status: 500 }
    );
  }
}
