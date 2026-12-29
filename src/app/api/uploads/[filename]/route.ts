import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".bin": "application/octet-stream",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const safeName = path.basename(filename);
  if (!safeName || safeName !== filename) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }

  const uploadsDir =
    process.env.UPLOAD_DIR?.trim() ||
    (process.env.VERCEL
      ? "/tmp/convo-uploads"
      : path.join(process.cwd(), "public", "uploads"));

  const filePath = path.join(/*turbopackIgnore: true*/ uploadsDir, safeName);
  if (!existsSync(filePath)) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  try {
    const buffer = await readFile(filePath);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] ?? "application/octet-stream";

    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("GET /api/uploads/[filename] failed:", error);
    return NextResponse.json(
      { error: "Failed to read file." },
      { status: 500 }
    );
  }
}
