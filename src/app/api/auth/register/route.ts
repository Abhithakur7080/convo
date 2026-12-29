import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  hashPassword,
} from "@/lib/auth";
import { localDb, toUserProfile } from "@/lib/localdb";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      displayName?: string;
      email?: string;
      password?: string;
      photoURL?: string;
    };

    const displayName = body.displayName?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const photoURL = body.photoURL?.trim() || "/user.png";

    if (!displayName || !email || !password) {
      return NextResponse.json(
        { error: "Full name, email, and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const existing = await localDb.findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "Email already exists!" },
        { status: 409 }
      );
    }

    const created = await localDb.createUser({
      displayName,
      email,
      passwordHash: hashPassword(password),
      photoURL,
    });

    const user = toUserProfile(created);
    const token = await createSessionToken({ sub: user.uid, email: user.email });

    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set({ ...getSessionCookieOptions(request), value: token });
    return response;
  } catch (error) {
    console.error("POST /api/auth/register failed:", error);
    return NextResponse.json(
      { error: "Failed to register account." },
      { status: 500 }
    );
  }
}
