import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { localDb, toUserProfile } from "@/lib/localdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    console.error("GET /api/auth/me failed:", error);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      displayName?: string;
      about?: string;
      photoURL?: string;
    };

    const updated = await localDb.updateUser(sessionUser.uid, {
      displayName: body.displayName,
      about: body.about,
      photoURL: body.photoURL,
    });

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user: toUserProfile(updated) }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/auth/me failed:", error);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
