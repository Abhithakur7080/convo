import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { localDb, toUserProfile } from "@/lib/localdb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim();
    const docs = await localDb.listUsers(query);

    return NextResponse.json(
      { people: docs.map((doc) => toUserProfile(doc)) },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/people failed:", error);
    return NextResponse.json(
      { error: "Failed to load people." },
      { status: 500 }
    );
  }
}
