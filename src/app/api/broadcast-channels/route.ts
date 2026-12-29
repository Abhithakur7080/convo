import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb } from "@/lib/localdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const channels = await localDb.listBroadcastChannels();
  return NextResponse.json({ channels }, { status: 200 });
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      name?: string;
      description?: string;
      color?: string;
    };

    const name = body.name?.trim() ?? "";
    if (name.length < 2) {
      return NextResponse.json(
        { error: "Channel name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const channel = await localDb.createBroadcastChannel({
      name,
      description: body.description,
      color: body.color,
      ownerId: sessionUser.uid,
      ownerName: sessionUser.displayName,
    });

    eventBus.emit("broadcast:created", { channel });
    return NextResponse.json({ channel }, { status: 201 });
  } catch (error) {
    console.error("POST /api/broadcast-channels failed:", error);
    return NextResponse.json(
      { error: "Failed to create channel." },
      { status: 500 }
    );
  }
}
