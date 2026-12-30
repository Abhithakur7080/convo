import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { eventBus } from "@/lib/event-bus";
import { localDb, toForumChannel } from "@/lib/localdb";
import type { ForumChannel } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ICONS = new Set<ForumChannel["icon"]>([
  "hash",
  "code",
  "coffee",
  "megaphone",
  "sparkles",
  "users",
]);

const ALLOWED_COLORS = [
  "#00a884",
  "#0284c7",
  "#d97706",
  "#7c3aed",
  "#e11d48",
  "#0d9488",
];

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const docs = await localDb.listChannels(sessionUser.uid);
    const channels = await Promise.all(
      docs.map(async (doc) => {
        const ch = toForumChannel(doc);
        if (
          ch.messageCount > 0 &&
          (!ch.lastMessageCiphertext || !ch.lastSenderId) &&
          !ch.lastMessage.startsWith("Missed ")
        ) {
          const msgs = await localDb.listMessages(doc.id);
          const latest = msgs[msgs.length - 1];
          if (latest && !latest.deleted) {
            ch.lastSenderId = ch.lastSenderId || latest.senderId;
            if (latest.encrypted) {
              ch.lastMessageEncrypted = true;
              ch.lastMessageCiphertext = latest.ciphertext ?? "";
              ch.lastMessageIv = latest.iv ?? "";
              ch.lastMessageHasImage = Boolean(latest.img);
            }
          }
        }
        return ch;
      })
    );

    return NextResponse.json(
      {
        channels,
        onlineCount: eventBus.getOnlineCount(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/channels failed:", error);
    return NextResponse.json(
      { error: "Failed to load channels." },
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
      name?: string;
      description?: string;
      icon?: ForumChannel["icon"];
      color?: string;
    };

    const name = body.name?.trim() ?? "";
    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Channel name must be at least 2 characters." },
        { status: 400 }
      );
    }

    if (name.length > 40) {
      return NextResponse.json(
        { error: "Channel name must be 40 characters or fewer." },
        { status: 400 }
      );
    }

    const icon =
      body.icon && ALLOWED_ICONS.has(body.icon) ? body.icon : "sparkles";
    const color =
      body.color && ALLOWED_COLORS.includes(body.color)
        ? body.color
        : ALLOWED_COLORS[Math.floor(Math.random() * ALLOWED_COLORS.length)];

    const created = await localDb.createChannel({
      name,
      description: body.description?.trim().slice(0, 140),
      icon,
      color,
    });

    const channel = toForumChannel(created);
    eventBus.emit("forum:channel", { channel });

    return NextResponse.json({ channel }, { status: 201 });
  } catch (error) {
    console.error("POST /api/channels failed:", error);
    return NextResponse.json(
      { error: "Failed to create channel." },
      { status: 500 }
    );
  }
}
